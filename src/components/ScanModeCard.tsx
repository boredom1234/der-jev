import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { getAutoMode, saveAutoMode } from '@/lib/auto-mode';
import { colors, radii } from '@/theme';

export function ScanModeCard() {
  const [autoMode, setAutoMode] = useState(false);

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

  const handleToggle = (enabled: boolean) => {
    setAutoMode(enabled);
    saveAutoMode(enabled).catch((caught) => {
      console.warn('Could not save auto mode', caught);
    });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Scanning</Text>

      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.label}>Auto mode</Text>
          <Text style={styles.description}>
            Taking a photo answers automatically: the crop screen is skipped and you do not tap
            Answer. The Camera app still asks you to confirm the shot. Needs an OpenRouter key.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Auto mode"
          value={autoMode}
          onValueChange={handleToggle}
          trackColor={{ false: colors.lineStrong, true: colors.accent }}
          thumbColor={colors.ink}
        />
      </View>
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
  row: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  label: {
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  description: {
    color: colors.faint,
    fontSize: 11.5,
    lineHeight: 17,
  },
});
