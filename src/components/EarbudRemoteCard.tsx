import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  DEFAULT_EARBUD_REMOTE_ACTION,
  getEarbudRemoteActionLabel,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';
import { getEarbudRemoteSettings } from '@/lib/earbud-remote-settings';
import { colors, radii } from '@/theme';

export function EarbudRemoteCard() {
  const [enabled, setEnabled] = useState(false);
  const [action, setAction] = useState<EarbudRemoteAction>(DEFAULT_EARBUD_REMOTE_ACTION);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      getEarbudRemoteSettings().then((settings) => {
        if (active) {
          setEnabled(settings.enabled);
          setAction(settings.action);
        }
      });

      return () => {
        active = false;
      };
    }, [])
  );

  const status = enabled ? `On · ${getEarbudRemoteActionLabel(action)}` : 'Off';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Earbud remote: ${status}. Open earbud remote settings`}
      onPress={() => router.push('/earbud-remote')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>Earbud remote</Text>
        <Text style={styles.description}>
          Use your earbuds’ media buttons to take a photo while armed on Home.
        </Text>
        <Text style={styles.status}>{status}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  text: {
    flex: 1,
    gap: 5,
  },
  title: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  description: {
    color: colors.body,
    fontSize: 13,
    lineHeight: 19,
  },
  status: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
