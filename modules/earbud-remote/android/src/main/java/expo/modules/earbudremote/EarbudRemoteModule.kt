package expo.modules.earbudremote

import android.content.Intent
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

  private fun startListening(requestedActions: List<String>) {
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
          .setState(PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
          .build()
      )
    }

    session = activeSession
    activeActions = actions
    lastAcceptedAt = 0L
    activeSession.isActive = true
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

  private fun stopListening() {
    stopSession(notifyJavascript = false)
  }

  private fun stopSession(notifyJavascript: Boolean) {
    val activeSession = session ?: return

    session = null
    activeActions = emptySet()
    activeSession.isActive = false
    activeSession.release()

    if (notifyJavascript) {
      sendEvent(STOPPED_EVENT, emptyMap<String, Any>())
    }
  }
}
