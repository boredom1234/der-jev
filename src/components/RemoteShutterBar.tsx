import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  getEarbudRemoteActionLabel,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';
import { colors, radii } from '@/theme';

type Props = {
  action: EarbudRemoteAction;
  armed: boolean;
  busy: boolean;
  error: string | null;
  onArm: () => void;
  onDisarm: () => void;
};

type Description = {
  actionLabel: string;
  armed: boolean;
  busy: boolean;
  error: string | null;
};

function describeShutter({ actionLabel, armed, busy, error }: Description): string {
  if (error) {
    return error;
  }

  if (!armed) {
    return `Arm, then press ${actionLabel}.`;
  }

  if (busy) {
    return 'Finish the current photo before using the remote.';
  }

  return 'Press on your earbuds to take a photo.';
}

export function RemoteShutterBar({
  action,
  armed,
  busy,
  error,
  onArm,
  onDisarm,
}: Props) {
  const actionLabel = getEarbudRemoteActionLabel(action);
  const description = describeShutter({ actionLabel, armed, busy, error });

  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, armed && styles.barArmed]}>
        <Ionicons
          name="headset-outline"
          size={19}
          color={armed ? colors.accent : colors.muted}
        />
        <View style={styles.text}>
          <Text style={[styles.title, armed && styles.titleArmed]}>
            {armed ? `Armed · ${actionLabel}` : 'Earbud remote'}
          </Text>
          <Text style={[styles.description, error && styles.error]}>{description}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={armed ? 'Disarm earbud remote' : 'Arm earbud remote'}
          accessibilityState={{ selected: armed }}
          onPress={armed ? onDisarm : onArm}
          style={({ pressed }) => [
            styles.button,
            armed ? styles.buttonArmed : styles.buttonIdle,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.buttonText, armed && styles.buttonTextArmed]}>
            {armed ? 'Disarm' : 'Arm'}
          </Text>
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
    paddingTop: 4,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 7,
    paddingVertical: 7,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  barArmed: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  text: {
    flex: 1,
    gap: 1,
  },
  title: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: '700',
  },
  titleArmed: {
    color: colors.accentInk,
  },
  description: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  error: {
    color: colors.danger,
  },
  button: {
    minHeight: 38,
    minWidth: 58,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIdle: {
    backgroundColor: colors.accent,
  },
  buttonArmed: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sheet,
  },
  buttonText: {
    color: colors.canvas,
    fontSize: 12.5,
    fontWeight: '700',
  },
  buttonTextArmed: {
    color: colors.ink,
  },
  pressed: {
    opacity: 0.8,
  },
});
