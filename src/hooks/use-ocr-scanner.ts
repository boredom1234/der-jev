import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { recognizeText } from 'rn-mlkit-ocr';
import {
  clearCameraMarker,
  findInterruptedCameraPhoto,
  markCameraStarted,
} from '@/lib/camera-recovery';

export type ScanStatus = 'idle' | 'scanning' | 'ready' | 'empty' | 'error';

const NATIVE_MODULE_HINT =
  "This build can't load the OCR engine. rn-mlkit-ocr is a native module, so it needs a development build — run `npx expo run:android` instead of using Expo Go.";

const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  exif: false,
  allowsEditing: true,
};

function describeOcrError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (/not linked|expo go|native module/i.test(message)) {
    return NATIVE_MODULE_HINT;
  }

  console.warn('OCR failed', error);
  return 'The image could not be read. Try again with more light and the text large in the frame.';
}

export function useOcrScanner() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [ocrUri, setOcrUri] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<ScanStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const requestId = useRef(0);
  const presentedUri = useRef<string | null>(null);
  const pickerInFlight = useRef(false);
  const recovering = useRef(false);

  const read = useCallback(async (uri: string) => {
    const id = ++requestId.current;

    setStatus('scanning');
    setError(null);

    try {
      const result = await recognizeText(uri, 'latin');

      if (requestId.current !== id) {
        return;
      }

      const nextText = result?.text?.trim() ?? '';
      setText(nextText);
      setStatus(nextText ? 'ready' : 'empty');
    } catch (caught) {
      if (requestId.current !== id) {
        return;
      }

      setText('');
      setError(describeOcrError(caught));
      setStatus('error');
    }
  }, []);

  const prepareImage = useCallback(async (uri: string, width?: number) => {
    try {
      const context = ImageManipulator.manipulate(uri);

      // Normalize to a reasonably sized JPEG. This also converts HEIC/HEIF
      // photos into a format ML Kit can decode reliably.
      if (!width || width > 2560) {
        context.resize({ width: 2560, height: null });
      }

      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.92,
      });

      return saved.uri;
    } catch (caught) {
      console.warn('Image preparation failed; falling back to the original file', caught);
      return uri;
    }
  }, []);

  const applyAsset = useCallback(
    async (uri: string, width?: number) => {
      const id = ++requestId.current;

      presentedUri.current = uri;
      setImageUri(uri);
      setOcrUri(null);
      setText('');
      setError(null);
      setStatus('scanning');

      const preparedUri = await prepareImage(uri, width);

      if (requestId.current !== id) {
        return;
      }

      setOcrUri(preparedUri);
      void read(preparedUri);
    },
    [prepareImage, read]
  );

  const applyPickerResult = useCallback(
    (result: ImagePicker.ImagePickerResult) => {
      const asset = result.canceled ? null : result.assets[0];

      if (asset) {
        void applyAsset(asset.uri, asset.width);
      }
    },
    [applyAsset]
  );

  const recoverPendingPhoto = useCallback(async () => {
    if (pickerInFlight.current || recovering.current) {
      return;
    }

    // Android may restart the app behind the Camera app; wait until it is visible again.
    if (AppState.currentState !== 'active') {
      return;
    }

    recovering.current = true;

    try {
      const result = await ImagePicker.getPendingResultAsync();
      let applied = false;

      if (result && !('code' in result)) {
        const asset = result.canceled ? null : result.assets[0];

        // Expo keeps the last successful pick cached, so skip a photo already on screen.
        if (asset && asset.uri !== presentedUri.current) {
          await applyAsset(asset.uri, asset.width);
          applied = true;
        }
      }

      if (applied) {
        return;
      }

      const recovery = findInterruptedCameraPhoto();

      if (recovery === 'empty') {
        if (!presentedUri.current) {
          setError('Android closed the app before the photo was saved. Take it again.');
          setStatus('error');
        }

        return;
      }

      if (recovery) {
        setNotice('Recovered the photo from before Android closed the app.');
        await applyAsset(recovery.uri);
        return;
      }

      if (result && 'code' in result) {
        console.warn('Could not recover the last photo', result.message);

        if (!presentedUri.current) {
          setError("The last photo couldn't be recovered. Take it again.");
          setStatus('error');
        }
      }
    } catch (caught) {
      console.warn('Could not read the pending photo result', caught);
    } finally {
      recovering.current = false;
    }
  }, [applyAsset]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void recoverPendingPhoto();
    }, 1500);

    return () => clearTimeout(timer);
  }, [recoverPendingPhoto]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void recoverPendingPhoto();
      }
    });

    return () => subscription.remove();
  }, [recoverPendingPhoto]);

  const scanWithCamera = useCallback(async () => {
    setError(null);
    setNotice(null);

    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Camera access needed',
          'Allow camera access so Der Jev can scan questions and text from your photos.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open settings', onPress: () => void Linking.openSettings() },
          ]
        );
        return;
      }

      pickerInFlight.current = true;
      markCameraStarted();

      try {
        applyPickerResult(await ImagePicker.launchCameraAsync(pickerOptions));
      } finally {
        clearCameraMarker();
        pickerInFlight.current = false;
      }
    } catch (caught) {
      console.warn('Camera failed', caught);
      Alert.alert('Camera unavailable', 'The camera could not be opened. Please try again.');
    }
  }, [applyPickerResult]);

  const pickFromLibrary = useCallback(async () => {
    setError(null);
    setNotice(null);

    try {
      pickerInFlight.current = true;

      try {
        applyPickerResult(await ImagePicker.launchImageLibraryAsync(pickerOptions));
      } finally {
        pickerInFlight.current = false;
      }
    } catch (caught) {
      console.warn('Image picker failed', caught);
      Alert.alert('Photos unavailable', 'Your photo library could not be opened. Please try again.');
    }
  }, [applyPickerResult]);

  const retry = useCallback(() => {
    if (ocrUri) {
      void read(ocrUri);
    }
  }, [ocrUri, read]);

  const clear = useCallback(() => {
    requestId.current += 1;
    presentedUri.current = null;
    setImageUri(null);
    setOcrUri(null);
    setText('');
    setError(null);
    setNotice(null);
    setStatus('idle');
  }, []);

  return {
    imageUri,
    text,
    status,
    error,
    notice,
    isBusy: status === 'scanning',
    scanWithCamera,
    pickFromLibrary,
    retry,
    clear,
  };
}

export type OcrScanner = ReturnType<typeof useOcrScanner>;
