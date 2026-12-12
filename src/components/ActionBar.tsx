import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, floatShadow, radii } from '@/theme';

type Props = {
  isBusy: boolean;
  hasImage: boolean;
  onCamera: () => void;
  onGallery: () => void;
};

export function ActionBar({ isBusy, hasImage, onCamera, onGallery }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take a photo with the camera"
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
          disabled={isBusy}
          onPress={onCamera}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.primaryPressed,
            isBusy && styles.buttonDisabled,
          ]}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.canvas} />
          ) : (
            <Ionicons name="camera-outline" size={20} color={colors.canvas} />
          )}
          <Text style={styles.primaryText}>
            {isBusy ? 'Reading…' : hasImage ? 'Take another photo' : 'Take a photo'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose a photo or screenshot from the gallery"
          accessibilityState={{ disabled: isBusy }}
          disabled={isBusy}
          onPress={onGallery}
          style={({ pressed }) => [
            styles.secondary,
            pressed && styles.secondaryPressed,
            isBusy && styles.buttonDisabled,
          ]}
        >
          <Ionicons name="images-outline" size={21} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 7,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sheet,
    ...floatShadow,
  },
  primary: {
    flex: 1,
    minHeight: 50,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryPressed: {
    opacity: 0.86,
  },
  primaryText: {
    color: colors.canvas,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  secondary: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  secondaryPressed: {
    backgroundColor: colors.line,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
