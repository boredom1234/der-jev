import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FULL_CROP,
  containImageRect,
  moveCrop,
  resizeCrop,
  toImageCrop,
  type CropCorner,
  type CropSource,
  type NormalizedCropRect,
} from '@/lib/crop';
import { cropAndPrepareImage } from '@/lib/image';
import { colors, radii } from '@/theme';

const MIN_CROP_PX = 56;
const HANDLE_SIZE = 44;

type Props = {
  source: CropSource | null;
  onCancel: () => void;
  onConfirm: (preparedUri: string) => void;
};

type DragState = {
  startRect: NormalizedCropRect;
  startX: number;
  startY: number;
  corner: CropCorner | null;
};

export function CropModal({ source, onCancel, onConfirm }: Props) {
  if (!source) {
    return null;
  }

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <CropContent source={source} onCancel={onCancel} onConfirm={onConfirm} />
    </Modal>
  );
}

function CropContent({ source, onCancel, onConfirm }: Omit<Props, 'source'> & { source: CropSource }) {
  const [container, setContainer] = useState({ width: 0, height: 0 });
  const [resolvedSize, setResolvedSize] = useState<{ width: number; height: number } | null>(() =>
    source.width > 0 && source.height > 0
      ? { width: source.width, height: source.height }
      : null
  );
  const [rect, setRect] = useState<NormalizedCropRect>(FULL_CROP);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  useEffect(() => {
    if (resolvedSize) {
      return;
    }

    let active = true;

    Image.getSize(
      source.uri,
      (width, height) => {
        if (active) {
          setResolvedSize({ width, height });
        }
      },
      () => {
        if (active) {
          setError('The photo could not be opened. Try again.');
        }
      }
    );

    return () => {
      active = false;
    };
  }, [resolvedSize, source.uri]);

  const imageRect =
    resolvedSize && container.width > 0 && container.height > 0
      ? containImageRect(
          container.width,
          container.height,
          resolvedSize.width,
          resolvedSize.height
        )
      : null;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainer({ width, height });
  };

  const handleGrant = (event: GestureResponderEvent, corner: CropCorner | null) => {
    setDrag({
      startRect: rect,
      startX: event.nativeEvent.pageX,
      startY: event.nativeEvent.pageY,
      corner,
    });
  };

  const handleMove = (event: GestureResponderEvent) => {
    if (!drag || !imageRect) {
      return;
    }

    const dx = (event.nativeEvent.pageX - drag.startX) / imageRect.width;
    const dy = (event.nativeEvent.pageY - drag.startY) / imageRect.height;
    const minWidth = Math.min(1, MIN_CROP_PX / imageRect.width);
    const minHeight = Math.min(1, MIN_CROP_PX / imageRect.height);

    setRect(
      drag.corner
        ? resizeCrop(drag.startRect, drag.corner, dx, dy, minWidth, minHeight)
        : moveCrop(drag.startRect, dx, dy)
    );
  };

  const handleRelease = () => {
    setDrag(null);
  };

  const dragHandlers = (corner: CropCorner | null) => ({
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (event: GestureResponderEvent) => handleGrant(event, corner),
    onResponderMove: handleMove,
    onResponderRelease: handleRelease,
    onResponderTerminate: handleRelease,
  });

  const handleClose = () => {
    if (!processing) {
      onCancel();
    }
  };

  const handleConfirm = async () => {
    if (!resolvedSize || processing) {
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      const crop = toImageCrop(rect, resolvedSize.width, resolvedSize.height);
      const preparedUri = await cropAndPrepareImage(source.uri, crop);
      onConfirm(preparedUri);
    } catch (caught) {
      console.warn('Image crop failed', caught);
      setError('The photo could not be cropped. Try again.');
    } finally {
      setProcessing(false);
    }
  };

  const boxLeft = imageRect ? imageRect.x + rect.x * imageRect.width : 0;
  const boxTop = imageRect ? imageRect.y + rect.y * imageRect.height : 0;
  const boxWidth = imageRect ? rect.width * imageRect.width : 0;
  const boxHeight = imageRect ? rect.height * imageRect.height : 0;
  const boxRight = boxLeft + boxWidth;
  const boxBottom = boxTop + boxHeight;

  const handles: { key: CropCorner; left: number; top: number }[] = [
    { key: 'topLeft', left: boxLeft, top: boxTop },
    { key: 'topRight', left: boxRight, top: boxTop },
    { key: 'bottomLeft', left: boxLeft, top: boxBottom },
    { key: 'bottomRight', left: boxRight, top: boxBottom },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel crop"
          disabled={processing}
          hitSlop={8}
          onPress={handleClose}
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.title}>Crop</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.stage} onLayout={handleLayout}>
        {imageRect && resolvedSize ? (
          <>
            <Image
              source={{ uri: source.uri }}
              style={{
                position: 'absolute',
                left: imageRect.x,
                top: imageRect.y,
                width: imageRect.width,
                height: imageRect.height,
              }}
              resizeMode="contain"
            />

            <View
              pointerEvents="none"
              style={[styles.dim, { left: 0, top: 0, right: 0, height: boxTop }]}
            />
            <View
              pointerEvents="none"
              style={[styles.dim, { left: 0, top: boxBottom, right: 0, bottom: 0 }]}
            />
            <View
              pointerEvents="none"
              style={[styles.dim, { left: 0, top: boxTop, width: boxLeft, height: boxHeight }]}
            />
            <View
              pointerEvents="none"
              style={[styles.dim, { left: boxRight, top: boxTop, right: 0, height: boxHeight }]}
            />

            <View
              {...dragHandlers(null)}
              style={[
                styles.cropBox,
                { left: boxLeft, top: boxTop, width: boxWidth, height: boxHeight },
              ]}
            />

            {handles.map((handle) => (
              <View
                key={handle.key}
                {...dragHandlers(handle.key)}
                style={[
                  styles.handleTouch,
                  { left: handle.left - HANDLE_SIZE / 2, top: handle.top - HANDLE_SIZE / 2 },
                ]}
              >
                <View style={styles.handleDot} />
              </View>
            ))}
          </>
        ) : (
          <ActivityIndicator size="small" color={colors.accent} />
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.helper}>Crop the question you want to scan.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use photo"
          accessibilityState={{ disabled: processing || !imageRect, busy: processing }}
          disabled={processing || !imageRect}
          onPress={() => void handleConfirm()}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            (processing || !imageRect) && styles.disabled,
          ]}
        >
          {processing ? (
            <ActivityIndicator size="small" color={colors.canvas} />
          ) : (
            <Text style={styles.primaryText}>Use photo</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  stage: {
    flex: 1,
    marginHorizontal: 26,
    marginVertical: 14,
  },
  dim: {
    position: 'absolute',
    backgroundColor: 'rgba(10, 10, 9, 0.62)',
  },
  cropBox: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: colors.accent,
  },
  handleTouch: {
    position: 'absolute',
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3,
    borderColor: colors.ink,
    backgroundColor: colors.accent,
  },
  footer: {
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 10,
  },
  helper: {
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  primary: {
    minHeight: 50,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  primaryText: {
    color: colors.canvas,
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.45,
  },
});
