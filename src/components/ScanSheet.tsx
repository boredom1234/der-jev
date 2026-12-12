import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ResultSection } from '@/components/ResultSection';
import type { ScanStatus } from '@/hooks/use-ocr-scanner';
import { colors, radii } from '@/theme';

type Props = {
  imageUri: string | null;
  text: string;
  status: ScanStatus;
  error: string | null;
  notice?: string | null;
  onClear: () => void;
  onRetry: () => void;
  children?: ReactNode;
};

export function ScanSheet({
  imageUri,
  text,
  status,
  error,
  notice,
  onClear,
  onRetry,
  children,
}: Props) {
  return (
    <View style={styles.sheet}>
      <View style={styles.stage}>
        {imageUri ? (
          <>
            <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove selected image"
              hitSlop={8}
              onPress={onClear}
              style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
            >
              <Ionicons name="close" size={17} color={colors.ink} />
            </Pressable>
          </>
        ) : (
          <View style={styles.placeholder}>
            <View style={styles.placeholderIcon}>
              <Ionicons name="image-outline" size={26} color={colors.accent} />
            </View>
            <Text style={styles.placeholderTitle}>Add a photo or screenshot</Text>
            <Text style={styles.placeholderBody}>
              Crop the question you want to answer, or scan any text.
            </Text>
          </View>
        )}
      </View>

      {!imageUri && error ? <Text style={styles.stageError}>{error}</Text> : null}

      {imageUri && notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {children}

      {imageUri ? (
        <ResultSection text={text} status={status} error={error} onRetry={onRetry} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.sheet,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  stage: {
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.raised,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  clear: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPressed: {
    opacity: 0.7,
  },
  notice: {
    marginTop: 10,
    color: colors.accentInk,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
  },
  stageError: {
    marginTop: 10,
    color: colors.danger,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
  },
  placeholder: {
    flex: 1,
    margin: 6,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  placeholderIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  placeholderTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  placeholderBody: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
});
