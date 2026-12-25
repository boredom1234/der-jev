import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { recognizeText } from 'rn-mlkit-ocr';
import { getAutoMode } from '@/lib/auto-mode';
import type { CropSource } from '@/lib/crop';
import { prepareImage } from '@/lib/image';

export type ScanStatus = 'idle' | 'scanning' | 'ready' | 'empty' | 'error';

export type CapturedPhoto = {
  uri: string;
  width: number;
  height: number;
};

const NATIVE_MODULE_HINT =
  "This build can't load the OCR engine. rn-mlkit-ocr is a native module, so it needs a development build — run `npx expo run:android` instead of using Expo Go.";

const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  exif: false,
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
  const [autoAnswerPending, setAutoAnswerPending] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cropSource, setCropSource] = useState<CropSource | null>(null);
  const [captureRequestId, setCaptureRequestId] = useState<number | null>(null);

  const requestId = useRef(0);
  const presentedUri = useRef<string | null>(null);
  const pickerInFlight = useRef(false);
  const recovering = useRef(false);
  const autoAnswer = useRef(false);
  const captureRequestSequence = useRef(0);
  const pendingCaptureRequest = useRef<number | null>(null);
  const captureInProgress = useRef(false);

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

      if (nextText && autoAnswer.current) {
        autoAnswer.current = false;
        setAutoAnswerPending(true);
      }
    } catch (caught) {
      if (requestId.current !== id) {
        return;
      }

      setText('');
      setError(describeOcrError(caught));
      setStatus('error');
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
    [read]
  );

  const applyPreparedImage = useCallback(
    (uri: string) => {
      presentedUri.current = uri;
      setImageUri(uri);
      setOcrUri(uri);
      setText('');
      setError(null);
      setStatus('scanning');
      void read(uri);
    },
    [read]
  );

  const recoverPendingPhoto = useCallback(async () => {
    if (pickerInFlight.current || recovering.current) {
      return;
    }

    if (AppState.currentState !== 'active') {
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

      if (asset && asset.uri !== presentedUri.current) {
        autoAnswer.current = false;
        setNotice('Recovered the photo from before Android closed the app.');
        setCropSource({
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          origin: 'gallery',
        });
      }
    } catch (caught) {
      console.warn('Could not read the pending photo result', caught);
    } finally {
      recovering.current = false;
    }
  }, []);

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

  const cancelCaptureRequest = useCallback(() => {
    pendingCaptureRequest.current = null;
    setCaptureRequestId(null);
  }, []);

  const requestRemoteCapture = useCallback(() => {
    if (
      pendingCaptureRequest.current !== null ||
      captureInProgress.current ||
      status === 'scanning' ||
      cropSource !== null
    ) {
      return false;
    }

    const nextId = captureRequestSequence.current + 1;

    captureRequestSequence.current = nextId;
    pendingCaptureRequest.current = nextId;
    setCaptureRequestId(nextId);
    setCameraOpen(true);
    return true;
  }, [cropSource, status]);

  const beginCapture = useCallback(() => {
    pendingCaptureRequest.current = null;
    setCaptureRequestId(null);
    captureInProgress.current = true;
  }, []);

  const endCapture = useCallback(() => {
    captureInProgress.current = false;
  }, []);

  const openCamera = useCallback(() => {
    autoAnswer.current = false;
    cancelCaptureRequest();
    setError(null);
    setNotice(null);
    setCameraOpen(true);
  }, [cancelCaptureRequest]);

  const closeCamera = useCallback(() => {
    cancelCaptureRequest();
    setCameraOpen(false);
  }, [cancelCaptureRequest]);

  const capturePhoto = useCallback(
    async (photo: CapturedPhoto) => {
      const autoMode = await getAutoMode();

      setCameraOpen(false);

      if (autoMode) {
        autoAnswer.current = true;
        await applyAsset(photo.uri, photo.width);
        return;
      }

      autoAnswer.current = false;
      setCropSource({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        origin: 'camera',
      });
    },
    [applyAsset]
  );

  const confirmCrop = useCallback(
    (uri: string) => {
      setCropSource(null);
      autoAnswer.current = false;
      applyPreparedImage(uri);
    },
    [applyPreparedImage]
  );

  const cancelCrop = useCallback(() => {
    const origin = cropSource?.origin;

    setCropSource(null);

    if (origin === 'camera') {
      setCameraOpen(true);
    } else if (origin === 'gallery') {
      setNotice(null);
    }
  }, [cropSource]);

  const pickFromLibrary = useCallback(async () => {
    autoAnswer.current = false;
    setError(null);
    setNotice(null);

    try {
      pickerInFlight.current = true;

      try {
        const result = await ImagePicker.launchImageLibraryAsync(pickerOptions);
        const asset = result.canceled ? null : result.assets[0];

        if (asset) {
          setCropSource({
            uri: asset.uri,
            width: asset.width,
            height: asset.height,
            origin: 'gallery',
          });
        }
      } finally {
        pickerInFlight.current = false;
      }
    } catch (caught) {
      console.warn('Image picker failed', caught);
      Alert.alert('Photos unavailable', 'Your photo library could not be opened. Please try again.');
    }
  }, []);

  const retry = useCallback(() => {
    if (ocrUri) {
      void read(ocrUri);
    }
  }, [ocrUri, read]);

  const clear = useCallback(() => {
    requestId.current += 1;
    autoAnswer.current = false;
    presentedUri.current = null;
    pendingCaptureRequest.current = null;
    setImageUri(null);
    setOcrUri(null);
    setCaptureRequestId(null);
    setText('');
    setError(null);
    setNotice(null);
    setAutoAnswerPending(false);
    setCameraOpen(false);
    setCropSource(null);
    setStatus('idle');
  }, []);

  const consumeAutoAnswer = useCallback(() => setAutoAnswerPending(false), []);

  return {
    imageUri,
    text,
    status,
    error,
    notice,
    autoAnswerPending,
    cameraOpen,
    cropSource,
    captureRequestId,
    consumeAutoAnswer,
    isBusy: status === 'scanning',
    openCamera,
    closeCamera,
    requestRemoteCapture,
    cancelCaptureRequest,
    beginCapture,
    endCapture,
    capturePhoto,
    confirmCrop,
    cancelCrop,
    pickFromLibrary,
    retry,
    clear,
  };
}

export type OcrScanner = ReturnType<typeof useOcrScanner>;
