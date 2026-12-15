import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEFAULT_WLED_BRIGHTNESS,
  DEFAULT_WLED_HOST,
  WLED_BRIGHTNESS_OPTIONS,
  getWledSettings,
  normalizeWledHost,
  saveWledBrightness,
  saveWledEnabled,
  saveWledHost,
} from '@/lib/wled';
import { colors, radii } from '@/theme';

export function WledCard() {
  const [enabled, setEnabled] = useState(false);
  const [host, setHost] = useState(DEFAULT_WLED_HOST);
  const [brightness, setBrightness] = useState(DEFAULT_WLED_BRIGHTNESS);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    getWledSettings().then((settings) => {
      if (active) {
        setEnabled(settings.enabled);
        setHost(settings.host);
        setBrightness(settings.brightness);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleToggle = (nextEnabled: boolean) => {
    setEnabled(nextEnabled);
    setError(null);
    saveWledEnabled(nextEnabled).catch((caught) => {
      console.warn('Could not save WLED setting', caught);
    });
  };

  const handleBrightness = (nextBrightness: number) => {
    setBrightness(nextBrightness);
    saveWledBrightness(nextBrightness).catch((caught) => {
      console.warn('Could not save WLED brightness', caught);
    });
  };

  const handleSave = async () => {
    const normalized = normalizeWledHost(host);

    if (!normalized) {
      setError('Enter an IP or hostname, like 192.168.1.3 or wled.local.');
      return;
    }

    setSaving(true);

    try {
      await saveWledHost(normalized);
      setHost(normalized);
      setError(null);
    } catch {
      setError('Could not save the WLED address on this device.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>WLED</Text>
      <Text style={styles.description}>
        Glow your WLED matrix in the colors of the displayed answers for 3.5 seconds. Only answer
        colors are sent to your WLED device on your local network.
      </Text>

      <View style={styles.toggleRow}>
        <Text style={styles.label}>Answer colors</Text>
        <Switch
          accessibilityLabel="WLED answer colors"
          value={enabled}
          onValueChange={handleToggle}
          trackColor={{ false: colors.lineStrong, true: colors.accent }}
          thumbColor={colors.ink}
        />
      </View>

      {enabled ? (
        <View>
          <Text style={styles.inputLabel}>WLED address</Text>
          <TextInput
            value={host}
            onChangeText={(value) => {
              setHost(value);
              setError(null);
            }}
            placeholder={DEFAULT_WLED_HOST}
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            keyboardType="url"
            returnKeyType="done"
            onSubmitEditing={() => void handleSave()}
            selectionColor={colors.accent}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save WLED address"
            disabled={!host.trim() || saving}
            onPress={() => void handleSave()}
            style={({ pressed }) => [
              styles.save,
              pressed && styles.savePressed,
              (!host.trim() || saving) && styles.saveDisabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.canvas} />
            ) : (
              <Text style={styles.saveText}>Save</Text>
            )}
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.brightnessHeader}>
            <Text style={styles.brightnessLabel}>Brightness</Text>
            <Text style={styles.brightnessValue}>{brightness}%</Text>
          </View>
          <View style={styles.brightnessOptions}>
            {WLED_BRIGHTNESS_OPTIONS.map((option) => {
              const selected = option === brightness;

              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={`Brightness ${option} percent`}
                  accessibilityState={{ selected }}
                  onPress={() => handleBrightness(option)}
                  style={({ pressed }) => [
                    styles.brightnessChip,
                    selected && styles.brightnessChipSelected,
                    pressed && styles.brightnessChipPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.brightnessChipText,
                      selected && styles.brightnessChipTextSelected,
                    ]}
                  >
                    {option}%
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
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
  description: {
    marginTop: 8,
    color: colors.body,
    fontSize: 13,
    lineHeight: 19,
  },
  toggleRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    flex: 1,
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  inputLabel: {
    marginTop: 14,
    marginBottom: 6,
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontSize: 14,
  },
  save: {
    minHeight: 44,
    marginTop: 12,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  savePressed: {
    opacity: 0.86,
  },
  saveDisabled: {
    opacity: 0.45,
  },
  saveText: {
    color: colors.canvas,
    fontSize: 14,
    fontWeight: '600',
  },
  error: {
    marginTop: 10,
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  brightnessHeader: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brightnessLabel: {
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  brightnessValue: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: '600',
  },
  brightnessOptions: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  brightnessChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brightnessChipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  brightnessChipPressed: {
    opacity: 0.75,
  },
  brightnessChipText: {
    color: colors.muted,
    fontSize: 12.5,
    fontWeight: '600',
  },
  brightnessChipTextSelected: {
    color: colors.ink,
  },
});
