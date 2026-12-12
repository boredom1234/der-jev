import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Script } from '@/hooks/use-ocr-scanner';
import { colors, radii } from '@/theme';

type Props = {
  availableScripts: Script[];
  selected: Script;
  onSelect: (script: Script) => void;
  disabled?: boolean;
};

const LABELS: Record<Script, string> = {
  latin: 'English',
  devanagari: 'हिन्दी',
};

export function ScriptSelector({ availableScripts, selected, onSelect, disabled }: Props) {
  if (availableScripts.length < 2) {
    return null;
  }

  return (
    <View style={styles.row}>
      <View style={styles.label}>
        <Ionicons name="language-outline" size={14} color={colors.muted} />
        <Text style={styles.labelText}>Language</Text>
      </View>

      <View style={styles.chips}>
        {availableScripts.map((script) => {
          const active = script === selected;

          return (
            <Pressable
              key={script}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              hitSlop={4}
              onPress={() => onSelect(script)}
              style={({ pressed }) => [
                styles.chip,
                active ? styles.chipActive : styles.chipIdle,
                pressed && styles.chipPressed,
                disabled && !active && styles.chipDisabled,
              ]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {LABELS[script]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 12,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  labelText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipIdle: {
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipDisabled: {
    opacity: 0.45,
  },
  chipText: {
    color: colors.body,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.canvas,
  },
});
