package expo.modules.earbudremote

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.KeyEvent
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ACTION_EVENT = "onAction"
private const val STOPPED_EVENT = "onStopped"
private const val DEBOUNCE_MS = 600L

private enum class RemoteAction(val wireName: String) {
  PLAY_PAUSE("play-pause"),
  NEXT("next"),
  PREVIOUS("previous");

  fun matches(keyCode: Int): Boolean = when (this) {
    PLAY_PAUSE -> keyCode in setOf(
      KeyEvent.KEYCODE_HEADSETHOOK,
      KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
      KeyEvent.KEYCODE_MEDIA_PLAY,
      KeyEvent.KEYCODE_MEDIA_PAUSE
    )
    NEXT -> keyCode == KeyEvent.KEYCODE_MEDIA_NEXT
    PREVIOUS -> keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS
  }

  fun playbackAction(): Long = when (this) {
    PLAY_PAUSE -> PlaybackState.ACTION_PLAY_PAUSE or
      PlaybackState.ACTION_PLAY or
      PlaybackState.ACTION_PAUSE
    NEXT -> PlaybackState.ACTION_SKIP_TO_NEXT
    PREVIOUS -> PlaybackState.ACTION_SKIP_TO_PREVIOUS
  }

  companion object {
    fun fromWireName(value: String): RemoteAction? = entries.firstOrNull { it.wireName == value }
    fun fromKeyCode(keyCode: Int): RemoteAction? = entries.firstOrNull { it.matches(keyCode) }
  }
}

class EarbudRemoteModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var session: MediaSession? = null
  private var activeActions: Set<RemoteAction> = emptySet()
  private var lastAcceptedAt = 0L
  private var audioManager: AudioManager? = null
  private var audioFocusRequest: AudioFocusRequest? = null
  private var silentTrack: AudioTrack? = null

  private val audioFocusListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
    if (
      focusChange == AudioManager.AUDIOFOCUS_LOSS ||
      focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
    ) {
      mainHandler.post {
        if (session != null) {
          stopSession(notifyJavascript = true)
        }
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("EarbudRemote")
    Events(ACTION_EVENT, STOPPED_EVENT)

    AsyncFunction("startListening") { actions: List<String> ->
      startListening(actions)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stopListening") {
      stopListening()
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground {
      mainHandler.post {
        if (session != null) {
          stopSession(notifyJavascript = true)
        }
      }
    }

    OnDestroy {
      mainHandler.removeCallbacksAndMessages(null)
      stopSession(notifyJavascript = false)
    }
  }

  private fun startListening(requestedActions: List<String>): Boolean {
    val actions = requestedActions.map { value ->
      RemoteAction.fromWireName(value)
        ?: throw IllegalArgumentException("Unsupported remote action: $value")
    }.toSet()

    require(actions.isNotEmpty()) { "At least one remote action is required." }
    stopSession(notifyJavascript = false)

    val context = requireNotNull(appContext.reactContext) {
      "React context is unavailable."
    }
    val activeSession = MediaSession(context, "DerJevEarbudRemote").apply {
      setCallback(object : MediaSession.Callback() {
        override fun onMediaButtonEvent(mediaButtonIntent: Intent): Boolean {
          return handleMediaButtonEvent(mediaButtonIntent)
        }
      }, mainHandler)
      setPlaybackState(
        PlaybackState.Builder()
          .setActions(actions.fold(0L) { bits, action -> bits or action.playbackAction() })
          .setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
          .build()
      )
    }

    session = activeSession
    activeActions = actions
    lastAcceptedAt = 0L
    activeSession.isActive = true

    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    if (
      manager == null ||
      !requestAudioFocus(manager) ||
      !startSilentPlayback()
    ) {
      stopSession(notifyJavascript = false)
      return false
    }

    return true
  }

  private fun handleMediaButtonEvent(intent: Intent): Boolean {
    val event = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT, KeyEvent::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT)
    } ?: return false
    val action = RemoteAction.fromKeyCode(event.keyCode) ?: return false

    if (action !in activeActions) {
      return false
    }

    if (event.action == KeyEvent.ACTION_UP || event.repeatCount > 0) {
      return true
    }

    if (event.action != KeyEvent.ACTION_DOWN) {
      return false
    }

    val now = SystemClock.uptimeMillis()

    if (now - lastAcceptedAt < DEBOUNCE_MS) {
      return true
    }

    lastAcceptedAt = now
    sendEvent(ACTION_EVENT, mapOf("action" to action.wireName))
    return true
  }

  private fun mediaAttributes(): AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_MEDIA)
    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
    .build()

  // Android routes media buttons to the last app with active playback, so keep a silent track running while armed.
  private fun startSilentPlayback(): Boolean {
    val sampleRate = 8000
    val minimumBuffer = AudioTrack.getMinBufferSize(
      sampleRate,
      AudioFormat.CHANNEL_OUT_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    val bufferBytes = maxOf(minimumBuffer, sampleRate * 2)
    val frameCount = bufferBytes / 2
    val track = try {
      AudioTrack.Builder()
        .setAudioAttributes(mediaAttributes())
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setTransferMode(AudioTrack.MODE_STATIC)
        .setBufferSizeInBytes(bufferBytes)
        .build()
    } catch (caught: IllegalArgumentException) {
      return false
    }

    if (
      frameCount <= 0 ||
      track.write(ShortArray(frameCount), 0, frameCount) < 0 ||
      track.setLoopPoints(0, frameCount, -1) != AudioTrack.SUCCESS
    ) {
      track.release()
      return false
    }

    try {
      track.play()
    } catch (caught: IllegalStateException) {
      track.release()
      return false
    }

    silentTrack = track
    return true
  }

  private fun stopSilentPlayback() {
    val track = silentTrack ?: return

    silentTrack = null

    try {
      track.stop()
    } catch (_: IllegalStateException) {
    }

    track.release()
  }

  private fun requestAudioFocus(manager: AudioManager): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(mediaAttributes())
        .setOnAudioFocusChangeListener(audioFocusListener, mainHandler)
        .build()
      val granted = manager.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED

      if (granted) {
        audioManager = manager
        audioFocusRequest = request
      }

      return granted
    }

    @Suppress("DEPRECATION")
    val granted = manager.requestAudioFocus(
      audioFocusListener,
      AudioManager.STREAM_MUSIC,
      AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
    ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED

    if (granted) {
      audioManager = manager
    }

    return granted
  }

  private fun abandonAudioFocus() {
    val manager = audioManager ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      audioFocusRequest?.let { manager.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      manager.abandonAudioFocus(audioFocusListener)
    }

    audioManager = null
    audioFocusRequest = null
  }

  private fun stopListening() {
    stopSession(notifyJavascript = false)
  }

  private fun stopSession(notifyJavascript: Boolean) {
    val activeSession = session ?: return

    session = null
    activeActions = emptySet()
    activeSession.isActive = false
    activeSession.release()
    stopSilentPlayback()
    abandonAudioFocus()

    if (notifyJavascript) {
      sendEvent(STOPPED_EVENT, emptyMap<String, Any>())
    }
  }
}
