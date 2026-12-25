import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAutoMode } from '@/lib/auto-mode';
import { colors, radii } from '@/theme';

const FOCUS_WARMUP_MS = 700;

function describeCameraHint(focusWarmingUp: boolean, autoMode: boolean): string {
  if (focusWarmingUp) {
    return 'Focusing camera…';
  }

  return autoMode ? 'Auto mode: answers after capture' : 'Fit the question in frame';
}

type Props = {
  visible: boolean;
  captureRequestId: number | null;
  onCaptureBegin: () => void;
  onCaptureEnd: () => void;
  onCaptureRequestCancel: () => void;
  onClose: () => void;
  onCaptured: (photo: {
    uri: string;
    width: number;
    height: number;
  }) => void | Promise<void>;
};

export function CameraModal(props: Props) {
  const { visible } = props;

  if (!visible) {
    return null;
  }

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={props.onClose}>
      <CameraContent {...props} />
    </Modal>
  );
}

function CameraContent({
  captureRequestId,
  onCaptureBegin,
  onCaptureEnd,
  onCaptureRequestCancel,
  onClose,
  onCaptured,
}: Omit<Props, 'visible'>) {
  const cameraRef = useRef<ComponentRef<typeof CameraView>>(null);
  const requestedPermission = useRef(false);
  const captureLock = useRef(false);
  const handledRequest = useRef<number | null>(null);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [focusReady, setFocusReady] = useState(false);
  const [focusSession, setFocusSession] = useState(0);
  const [autoMode, setAutoMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getAutoMode().then((enabled) => {
      if (active) {
        setAutoMode(enabled);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain) {
      return;
    }

    if (!requestedPermission.current) {
      requestedPermission.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void getPermission();
      }
    });

    return () => subscription.remove();
  }, [getPermission]);

  useEffect(() => {
    if (permission && !permission.granted) {
      onCaptureRequestCancel();
    }
  }, [onCaptureRequestCancel, permission]);

  useEffect(() => {
    if (!cameraReady) {
      return;
    }

    const timer = setTimeout(() => setFocusReady(true), FOCUS_WARMUP_MS);

    return () => clearTimeout(timer);
  }, [cameraReady, focusSession]);

  const handleClose = useCallback(() => {
    if (!captureLock.current) {
      onClose();
    }
  }, [onClose]);

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current || !cameraReady || !focusReady || captureLock.current) {
      return;
    }

    captureLock.current = true;
    setCapturing(true);
    setError(null);
    onCaptureBegin();

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        exif: false,
        shutterSound: false,
      });

      if (!photo?.uri) {
        throw new Error('The camera did not return a photo.');
      }

      await onCaptured({ uri: photo.uri, width: photo.width, height: photo.height });
    } catch (caught) {
      console.warn('Camera capture failed', caught);
      setError('The photo could not be taken. Try again.');
    } finally {
      captureLock.current = false;
      setCapturing(false);
      onCaptureEnd();
    }
  }, [cameraReady, focusReady, onCaptureBegin, onCaptureEnd, onCaptured]);

  useEffect(() => {
    if (
      captureRequestId === null ||
      !cameraReady ||
      !focusReady ||
      captureLock.current ||
      handledRequest.current === captureRequestId
    ) {
      return;
    }

    handledRequest.current = captureRequestId;
    void handleCapture();
  }, [cameraReady, captureRequestId, focusReady, handleCapture]);

  const handleRequestPermission = () => {
    void requestPermission();
  };

  const handleOpenSettings = () => {
    void Linking.openSettings();
  };

  const focusWarmingUp = cameraReady && !focusReady;
  const shutterDisabled = capturing || !focusReady;
  const shutterBusy = capturing || focusWarmingUp;

  const handleCameraReady = useCallback(() => {
    setFocusReady(false);
    setCameraReady(true);
    setFocusSession((current) => current + 1);
  }, []);

  return (
    <View style={styles.container}>
      {permission?.granted ? (
        <>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            mode="picture"
            animateShutter={false}
            enableTorch={torchOn}
            onCameraReady={handleCameraReady}
            onMountError={() => {
              setCameraReady(false);
              setFocusReady(false);
              setError('The camera could not be started. Try again.');
              onCaptureRequestCancel();
            }}
          />

          <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
            <View style={styles.topBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close camera"
                disabled={capturing}
                hitSlop={8}
                onPress={handleClose}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={22} color={colors.ink} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={torchOn ? 'Turn torch off' : 'Turn torch on'}
                accessibilityState={{ selected: torchOn }}
                hitSlop={8}
                onPress={() => setTorchOn((current) => !current)}
                style={({ pressed }) => [
                  styles.iconButton,
                  torchOn && styles.iconButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={torchOn ? 'flashlight' : 'flashlight-outline'}
                  size={20}
                  color={torchOn ? colors.accent : colors.ink}
                />
              </Pressable>
            </View>

            <View style={styles.bottom}>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Text style={styles.hint}>{describeCameraHint(focusWarmingUp, autoMode)}</Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={focusWarmingUp ? 'Focusing camera' : 'Take photo'}
                accessibilityState={{ disabled: shutterDisabled, busy: shutterBusy }}
                disabled={shutterDisabled}
                onPress={() => void handleCapture()}
                style={({ pressed }) => [
                  styles.shutter,
                  pressed && styles.pressed,
                  shutterDisabled && styles.disabled,
                ]}
              >
                {shutterBusy ? (
                  <ActivityIndicator size="small" color={colors.canvas} />
                ) : (
                  <View style={styles.shutterInner} />
                )}
              </Pressable>
            </View>
          </SafeAreaView>
        </>
      ) : (
        <SafeAreaView style={styles.permissionScreen} edges={['top', 'bottom']}>
          <View style={styles.permissionTop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close camera"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          {!permission ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <View style={styles.permissionBody}>
              <View style={styles.permissionIcon}>
                <Ionicons name="camera-outline" size={26} color={colors.accent} />
              </View>
              <Text style={styles.permissionTitle}>Camera access needed</Text>
              <Text style={styles.permissionText}>
                Allow camera access so Der Jev can scan questions and text from your photos.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={permission.canAskAgain ? handleRequestPermission : handleOpenSettings}
                style={({ pressed }) => [styles.permissionButton, pressed && styles.pressed]}
              >
                <Text style={styles.permissionButtonText}>
                  {permission.canAskAgain ? 'Allow camera' : 'Open settings'}
                </Text>
              </Pressable>
            </View>
          )}
        </SafeAreaView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sheet,
  },
  iconButtonActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
  bottom: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 18,
    gap: 12,
  },
  hint: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  shutter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
  },
  shutterInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accent,
  },
  permissionScreen: {
    flex: 1,
    paddingHorizontal: 18,
    backgroundColor: colors.canvas,
  },
  permissionTop: {
    flexDirection: 'row',
    paddingTop: 8,
  },
  permissionBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  permissionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    marginBottom: 14,
  },
  permissionTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  permissionText: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  permissionButton: {
    minHeight: 46,
    marginTop: 18,
    paddingHorizontal: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  permissionButtonText: {
    color: colors.canvas,
    fontSize: 14,
    fontWeight: '600',
  },
});
