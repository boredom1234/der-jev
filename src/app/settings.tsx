import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AboutCard } from '@/components/AboutCard';
import { EarbudRemoteCard } from '@/components/EarbudRemoteCard';
import { LimitsCard } from '@/components/LimitsCard';
import { ModelsCard } from '@/components/ModelsCard';
import { ScanModeCard } from '@/components/ScanModeCard';
import { SaveFeedback } from '@/components/SaveFeedback';
import { WledCard } from '@/components/WledCard';
import { useSaveFeedback } from '@/hooks/use-save-feedback';
import { getApiKey, removeApiKey, saveApiKey } from '@/lib/api-key';
import { colors, radii } from '@/theme';

export default function SettingsScreen() {
  const [input, setInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyVersion, setKeyVersion] = useState(0);
  const feedback = useSaveFeedback();

  useEffect(() => {
    let active = true;

    getApiKey()
      .then((key) => {
        if (active) {
          setHasSavedKey(Boolean(key));
        }
      })
      .catch(() => {
        if (active) {
          setError('Could not read the saved key on this device.');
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
  }, []);

  const handleSave = async () => {
    const key = input.trim();

    if (!key || saving) {
      return;
    }

    setSaving(true);
    setError(null);
    feedback.clearSaved();

    try {
      await saveApiKey(key);
      setHasSavedKey(true);
      setKeyVersion((current) => current + 1);
      setInput('');
      setVisible(false);
      feedback.showSaved('API key saved');
    } catch {
      const message = 'Could not save the key on this device.';
      setError(message);
      feedback.showError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    try {
      await removeApiKey();
      setHasSavedKey(false);
      setKeyVersion((current) => current + 1);
      setError(null);
    } catch {
      setError('Could not remove the key on this device.');
    }
  };

  const confirmRemove = () => {
    Alert.alert('Remove API key?', 'Answers will stop until you add a key again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void handleRemove() },
    ]);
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
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>OpenRouter</Text>
          <Text style={styles.cardBody}>
            Scan text and answer the first multiple-choice question with a reader and decider
            through OpenRouter. Create a key at openrouter.ai/settings/keys.
          </Text>

          {loading ? (
            <ActivityIndicator size="small" color={colors.accent} style={styles.loading} />
          ) : hasSavedKey ? (
            <View style={styles.savedRow}>
              <View style={styles.savedText}>
                <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
                <Text style={styles.savedLabel}>Key saved on this device</Text>
              </View>
              <Pressable accessibilityRole="button" hitSlop={6} onPress={confirmRemove}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.notSaved}>No key saved yet.</Text>
          )}

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={(value) => {
                setInput(value);
                feedback.clearSaved();
              }}
              placeholder="sk-or-v1-..."
              placeholderTextColor={colors.faint}
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              returnKeyType="done"
              onSubmitEditing={() => void handleSave()}
              selectionColor={colors.accent}
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={visible ? 'Hide API key' : 'Show API key'}
              hitSlop={6}
              onPress={() => setVisible((current) => !current)}
              style={styles.eye}
            >
              <Ionicons
                name={visible ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={colors.muted}
              />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save API key"
            disabled={!input.trim() || saving}
            onPress={() => void handleSave()}
            style={({ pressed }) => [
              styles.save,
              pressed && styles.savePressed,
              (!input.trim() || saving) && styles.saveDisabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.canvas} />
            ) : (
              <Text style={styles.saveText}>Save key</Text>
            )}
          </Pressable>

          {feedback.saved ? <SaveFeedback message="API key saved" /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityRole="link"
            hitSlop={6}
            onPress={() => void Linking.openURL('https://openrouter.ai/settings/keys')}
            style={styles.link}
          >
            <Ionicons name="open-outline" size={14} color={colors.accentInk} />
            <Text style={styles.linkText}>Get an OpenRouter key</Text>
          </Pressable>
        </View>

        <ModelsCard />

        <ScanModeCard />

        <EarbudRemoteCard />

        <WledCard />

        <View style={styles.card}>
          <LimitsCard key={keyVersion} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Privacy</Text>
          <Text style={styles.cardBody}>
            Text recognition runs on your phone with Google ML Kit. When you tap Answer, the scanned
            text is sent to OpenRouter. A reader model extracts the first question, then the
            selected decider model chooses its answer or top picks. The image is not uploaded.
            Providers may retain prompts. Your key is encrypted on this device and is not sent
            anywhere else.
          </Text>
        </View>

        <AboutCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 28,
  },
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
  cardBody: {
    marginTop: 8,
    color: colors.body,
    fontSize: 13,
    lineHeight: 19,
  },
  loading: {
    marginTop: 14,
  },
  savedRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.raised,
  },
  savedText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  savedLabel: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: '600',
  },
  removeText: {
    color: colors.danger,
    fontSize: 12.5,
    fontWeight: '600',
  },
  notSaved: {
    marginTop: 14,
    color: colors.muted,
    fontSize: 12.5,
  },
  inputRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    height: 48,
    paddingHorizontal: 12,
    color: colors.ink,
    fontSize: 14,
  },
  eye: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: {
    minHeight: 46,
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
  link: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  linkText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
});
