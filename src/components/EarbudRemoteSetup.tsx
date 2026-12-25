import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EarbudRemoteCheckCard } from '@/components/EarbudRemoteCheckCard';
import { styles } from '@/components/earbud-remote-styles';
import {
  DEFAULT_EARBUD_REMOTE_ACTION,
  EARBUD_REMOTE_ACTIONS,
  getEarbudRemoteActionLabel,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';
import {
  getEarbudRemoteSettings,
  saveEarbudRemoteAction,
  saveEarbudRemoteEnabled,
} from '@/lib/earbud-remote-settings';
import { colors } from '@/theme';

export function EarbudRemoteSetup() {
  const [enabled, setEnabled] = useState(false);
  const [action, setAction] = useState<EarbudRemoteAction>(DEFAULT_EARBUD_REMOTE_ACTION);
  const [loading, setLoading] = useState(true);
  const [savingEnabled, setSavingEnabled] = useState(false);
  const [savingAction, setSavingAction] = useState<EarbudRemoteAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      getEarbudRemoteSettings()
        .then((settings) => {
          if (active) {
            setEnabled(settings.enabled);
            setAction(settings.action);
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });

      return () => {
        active = false;
      };
    }, [])
  );

  const handleToggle = async (nextEnabled: boolean) => {
    if (savingEnabled) {
      return;
    }

    setSavingEnabled(true);
    setError(null);

    try {
      await saveEarbudRemoteEnabled(nextEnabled);
      setEnabled(nextEnabled);
    } catch {
      const message = 'Could not save the earbud remote setting on this device.';
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setSavingEnabled(false);
    }
  };

  const handleSelectAction = async (nextAction: EarbudRemoteAction) => {
    if (savingAction !== null || nextAction === action) {
      return;
    }

    setSavingAction(nextAction);
    setError(null);

    try {
      await saveEarbudRemoteAction(nextAction);
      setAction(nextAction);
      AccessibilityInfo.announceForAccessibility(
        `Trigger set to ${getEarbudRemoteActionLabel(nextAction)}.`
      );
    } catch {
      const message = 'Could not save the trigger action on this device.';
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setSavingAction(null);
    }
  };

  const handleOpenBluetoothSettings = async () => {
    setError(null);

    try {
      await Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS');
    } catch {
      setError('Could not open Android Bluetooth settings.');
    }
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={goBack}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Earbud remote</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.accent} style={styles.loading} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Earbud remote</Text>
              <Text style={styles.cardBody}>
                Take a photo from your Bluetooth earbuds while Der Jev is open. Pair and connect
                them in Android Bluetooth settings first. Only buttons that send Play/Pause, Next
                track, or Previous track work.
              </Text>

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={styles.label}>Enable earbud remote</Text>
                  <Text style={styles.description}>
                    Adds an arm control on Home. Nothing is captured from this screen or while Der
                    Jev is in the background.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Enable earbud remote"
                  value={enabled}
                  disabled={savingEnabled}
                  onValueChange={(value) => void handleToggle(value)}
                  trackColor={{ false: colors.lineStrong, true: colors.accent }}
                  thumbColor={colors.ink}
                />
              </View>

              <Pressable
                accessibilityRole="link"
                onPress={() => void handleOpenBluetoothSettings()}
                style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}
              >
                <Ionicons name="bluetooth-outline" size={16} color={colors.accentInk} />
                <Text style={styles.linkText}>Open Android Bluetooth settings</Text>
              </Pressable>
            </View>

            {enabled ? (
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Trigger action</Text>
                  <Text style={styles.cardBody}>
                    Choose the control that arms the shutter. Other media controls stay with
                    Android.
                  </Text>

                  <View accessibilityRole="radiogroup" style={styles.actionList}>
                    {EARBUD_REMOTE_ACTIONS.map((option) => {
                      const selected = option === action;
                      const saving = savingAction !== null;

                      return (
                        <Pressable
                          key={option}
                          accessibilityRole="radio"
                          accessibilityLabel={getEarbudRemoteActionLabel(option)}
                          accessibilityState={{ checked: selected, disabled: saving }}
                          disabled={saving}
                          onPress={() => void handleSelectAction(option)}
                          style={({ pressed }) => [
                            styles.actionRow,
                            selected && styles.actionRowSelected,
                            pressed && styles.pressed,
                            saving && !selected && styles.disabled,
                          ]}
                        >
                          <View style={[styles.radio, selected && styles.radioSelected]}>
                            {selected ? <View style={styles.radioDot} /> : null}
                          </View>
                          <Text
                            style={[styles.actionLabel, selected && styles.actionLabelSelected]}
                          >
                            {getEarbudRemoteActionLabel(option)}
                          </Text>
                          {savingAction === option ? (
                            <ActivityIndicator size="small" color={colors.accent} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <EarbudRemoteCheckCard trigger={action} />
              </>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Good to know</Text>
              <Text style={styles.note}>
                Arming temporarily pauses other media, plays no audible sound, and gives the chosen
                control to Der Jev. Disarming or leaving Home releases it so your music app can
                take over again.
              </Text>
              <Text style={styles.note}>
                Der Jev cannot tell which Bluetooth device sent a button, so the selected action
                works from any media control while armed.
              </Text>
              <Text style={styles.note}>
                Volume buttons, calls, and assistant controls are not supported. Earbud gestures
                vary by model, so check yours above before relying on it.
              </Text>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
