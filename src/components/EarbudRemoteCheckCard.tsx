import { useCallback, useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useIsFocused } from 'expo-router';
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Pressable,
  Text,
  View,
} from 'react-native';
import { styles } from '@/components/earbud-remote-styles';
import { useEarbudRemoteSession } from '@/hooks/use-earbud-remote-session';
import {
  EARBUD_REMOTE_ACTIONS,
  getEarbudRemoteActionLabel,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';
import { colors } from '@/theme';

const TEST_TIMEOUT_MS = 15_000;
const LISTENING_MESSAGE =
  'Listening once. Press Play/Pause, Next, or Previous on your earbuds now. ' +
  'No photo is taken.';
const MISSED_MESSAGE =
  'No media button arrived within 15 seconds. Check the earbud connection in Android ' +
  'Bluetooth settings and try again.';

type TestState =
  | { status: 'idle' }
  | { status: 'listening' }
  | { status: 'received'; action: EarbudRemoteAction }
  | { status: 'missed' }
  | { status: 'stopped' }
  | { status: 'error'; message: string };

type TestMessage = {
  text: string;
  tone: 'neutral' | 'match' | 'mismatch';
};

function describeTest(state: TestState, trigger: EarbudRemoteAction): TestMessage | null {
  switch (state.status) {
    case 'idle':
      return null;
    case 'listening':
      return { text: LISTENING_MESSAGE, tone: 'neutral' };
    case 'received': {
      const received = getEarbudRemoteActionLabel(state.action);

      if (state.action === trigger) {
        return { text: `Received ${received}. It matches your trigger.`, tone: 'match' };
      }

      return {
        text: `Received ${received}. Choose it above to use it as your trigger.`,
        tone: 'mismatch',
      };
    }
    case 'missed':
      return { text: MISSED_MESSAGE, tone: 'mismatch' };
    case 'stopped':
      return { text: 'The check stopped when Der Jev left the foreground.', tone: 'neutral' };
    case 'error':
      return { text: state.message, tone: 'mismatch' };
  }
}

type Props = {
  trigger: EarbudRemoteAction;
};

export function EarbudRemoteCheckCard({ trigger }: Props) {
  const focused = useIsFocused();
  const [testState, setTestState] = useState<TestState>({ status: 'idle' });
  const testListening = testState.status === 'listening';

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        setTestState((current) =>
          current.status === 'listening' ? { status: 'stopped' } : current
        );
      }
    });

    return () => subscription.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        setTestState((current) =>
          current.status === 'listening' ? { status: 'stopped' } : current
        );
      };
    }, [])
  );

  useEffect(() => {
    if (!testListening) {
      return;
    }

    const timer = setTimeout(() => {
      setTestState((current) =>
        current.status === 'listening' ? { status: 'missed' } : current
      );
      AccessibilityInfo.announceForAccessibility(
        'No media button arrived within 15 seconds.'
      );
    }, TEST_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [testListening]);

  const handleTestAction = useCallback((received: EarbudRemoteAction) => {
    setTestState({ status: 'received', action: received });
    AccessibilityInfo.announceForAccessibility(
      `Received ${getEarbudRemoteActionLabel(received)}.`
    );
  }, []);

  const handleTestStopped = useCallback(() => {
    setTestState((current) =>
      current.status === 'listening' ? { status: 'stopped' } : current
    );
  }, []);

  const handleTestStartError = useCallback((message: string) => {
    setTestState({ status: 'error', message });
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  useEarbudRemoteSession({
    active: focused && testListening,
    actions: EARBUD_REMOTE_ACTIONS,
    onAction: handleTestAction,
    onStopped: handleTestStopped,
    onStartError: handleTestStartError,
  });

  const handleTestPress = () => {
    if (testListening) {
      setTestState({ status: 'idle' });
      return;
    }

    setTestState({ status: 'listening' });
    AccessibilityInfo.announceForAccessibility(
      'Listening for one earbud button press. No photo will be taken.'
    );
  };

  const testMessage = describeTest(testState, trigger);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Check earbud button</Text>
      <Text style={styles.cardBody}>
        See which media command your earbuds send. This briefly pauses other media, listens for
        one press, and never takes a photo.
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={testListening ? 'Stop checking earbud button' : 'Check earbud button'}
        onPress={handleTestPress}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
      >
        <Ionicons
          name={testListening ? 'stop-circle-outline' : 'headset-outline'}
          size={18}
          color={colors.ink}
        />
        <Text style={styles.secondaryButtonText}>
          {testListening ? 'Stop check' : 'Check earbud button'}
        </Text>
      </Pressable>

      {testListening ? (
        <ActivityIndicator size="small" color={colors.accent} style={styles.testSpinner} />
      ) : null}

      {testMessage ? (
        <Text
          style={[
            styles.testMessage,
            testMessage.tone === 'match' && styles.testMessageMatch,
            testMessage.tone === 'mismatch' && styles.testMessageMismatch,
          ]}
        >
          {testMessage.text}
        </Text>
      ) : null}
    </View>
  );
}
