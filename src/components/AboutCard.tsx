import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@/theme';

export function AboutCard() {
  const version = Constants.expoConfig?.version;
  const build = Constants.expoConfig?.android?.versionCode;
  const versionLabel = version ? `Version ${version}` : 'Version unavailable';
  const buildLabel = typeof build === 'number' ? ` · build ${build}` : '';

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>About</Text>
      <Text style={styles.name}>Der Jev</Text>
      <Text style={styles.meta}>
        {versionLabel}
        {buildLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    padding: 16,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  cardTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  name: {
    marginTop: 8,
    color: colors.ink,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  meta: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 12.5,
  },
});
