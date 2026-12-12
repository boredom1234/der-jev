import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@/theme';

export function BrandBar() {
  return (
    <View style={styles.row}>
      <View style={styles.names}>
        <Text style={styles.name}>Der Jev</Text>
        <Text style={styles.tagline}>Text scanner</Text>
      </View>

      <View style={styles.badge}>
        <View style={styles.dot} />
        <Text style={styles.badgeText}>On-device</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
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
});
