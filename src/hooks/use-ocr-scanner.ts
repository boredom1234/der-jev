import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getAvailableLanguages, recognizeText, type DetectorType } from 'rn-mlkit-ocr';

export type Script = Extract<DetectorType, 'latin' | 'devanagari'>;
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
  const [script, setScript] = useState<Script>('latin');
  const [availableScripts, setAvailableScripts] = useState<Script[]>(['latin', 'devanagari']);

  const requestId = useRef(0);
  const presentedUri = useRef<string | null>(null);
  const pickerInFlight = useRef(false);
  const recovering = useRef(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const languages = await getAvailableLanguages();
        const supported = languages.filter(
          (language): language is Script => language === 'latin' || language === 'devanagari'
        );

        if (active && supported.length > 0) {
          setAvailableScripts(supported);
        }
      } catch {
        // The native module only exists in a development build. Keep the
        // default options so the UI still renders in other environments.
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const read = useCallback(async (uri: string, language: Script) => {
    const id = ++requestId.current;

    setStatus('scanning');
    setError(null);

    try {
      const result = await recognizeText(uri, language);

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
      void read(preparedUri, script);
    },
    [prepareImage, read, script]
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

    recovering.current = true;

    try {
      const result = await ImagePicker.getPendingResultAsync();

      if (!result) {
        return;
      }

      if ('code' in result) {
        console.warn('Could not recover the last photo', result.message);

        if (!presentedUri.current) {
          setError("The last photo couldn't be recovered. Take it again.");
          setStatus('error');
        }

        return;
      }

      const asset = result.canceled ? null : result.assets[0];

      // Expo keeps the last successful pick cached, so skip a photo already on screen.
      if (!asset || asset.uri === presentedUri.current) {
        return;
      }

      await applyAsset(asset.uri, asset.width);
    } catch (caught) {
      console.warn('Could not read the pending photo result', caught);
    } finally {
      recovering.current = false;
    }
  }, [applyAsset]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void recoverPendingPhoto();
    }, 0);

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

      try {
        applyPickerResult(await ImagePicker.launchCameraAsync(pickerOptions));
      } finally {
        pickerInFlight.current = false;
      }
    } catch (caught) {
      console.warn('Camera failed', caught);
      Alert.alert('Camera unavailable', 'The camera could not be opened. Please try again.');
    }
  }, [applyPickerResult]);

  const pickFromLibrary = useCallback(async () => {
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

  const selectScript = useCallback(
    (next: Script) => {
      if (next === script) {
        return;
      }

      setScript(next);

      if (ocrUri) {
        void read(ocrUri, next);
      }
    },
    [ocrUri, read, script]
  );

  const retry = useCallback(() => {
    if (ocrUri) {
      void read(ocrUri, script);
    }
  }, [ocrUri, read, script]);

  const clear = useCallback(() => {
    requestId.current += 1;
    presentedUri.current = null;
    setImageUri(null);
    setOcrUri(null);
    setText('');
    setError(null);
    setStatus('idle');
  }, []);

  return {
    imageUri,
    text,
    status,
    error,
    script,
    availableScripts,
    isBusy: status === 'scanning',
    scanWithCamera,
    pickFromLibrary,
    selectScript,
    retry,
    clear,
  };
}

export type OcrScanner = ReturnType<typeof useOcrScanner>;
