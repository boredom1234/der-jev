import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@/theme';

type Props = {
  onOpenSettings: () => void;
};

export function BrandBar({ onOpenSettings }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.names}>
        <Text style={styles.name}>Der Jev</Text>
        <Text style={styles.tagline}>Scan & answer</Text>
      </View>

      <View style={styles.actions}>
        <View style={styles.badge}>
          <View style={styles.dot} />
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.3}>
            OCR on-device
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          hitSlop={6}
          onPress={onOpenSettings}
          style={({ pressed }) => [styles.settings, pressed && styles.settingsPressed]}
        >
          <Ionicons name="settings-outline" size={18} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  names: {
    flex: 1,
  },
  name: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  tagline: {
    marginTop: 1,
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  badgeText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  settings: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  settingsPressed: {
    opacity: 0.7,
  },
});
