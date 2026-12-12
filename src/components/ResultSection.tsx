import { useEffect, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  Animated,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useAnimatedValue,
  View,
} from 'react-native';
import type { ScanStatus } from '@/hooks/use-ocr-scanner';
import { colors, plurals, radii } from '@/theme';

type Props = {
  text: string;
  status: ScanStatus;
  error: string | null;
  onRetry: () => void;
};

function describeStatus(status: ScanStatus, wordCount: number, characterCount: number) {
  switch (status) {
    case 'scanning':
      return 'Reading the image…';
    case 'ready':
      return `${plurals(wordCount, 'word')} · ${plurals(characterCount, 'character')}`;
    case 'empty':
      return 'No text found';
    case 'error':
      return 'Something went wrong';
    default:
      return '';
  }
}

export function ResultSection({ text, status, error, onRetry }: Props) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentOpacity = useAnimatedValue(1);

  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const hasText = status === 'ready' && text.length > 0;

  useEffect(() => {
    contentOpacity.setValue(0);
    Animated.timing(contentOpacity, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [contentOpacity, status, text]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) {
        clearTimeout(copyTimer.current);
      }
    };
  }, []);

  const copyText = async () => {
    if (!text) {
      return;
    }

    await Clipboard.setStringAsync(text);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);

    if (copyTimer.current) {
      clearTimeout(copyTimer.current);
    }

    copyTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  if (status === 'idle') {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Recognized text</Text>
          <Text style={styles.meta}>{describeStatus(status, wordCount, text.length)}</Text>
        </View>

        {hasText ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy recognized text"
            hitSlop={6}
            onPress={copyText}
            style={({ pressed }) => [styles.copy, pressed && styles.copyPressed]}
          >
            <Ionicons
              name={copied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={copied ? colors.accent : colors.ink}
            />
            <Text style={[styles.copyText, copied && styles.copyTextDone]}>
              {copied ? 'Copied' : 'Copy'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.View style={[styles.body, { opacity: contentOpacity }]}>
        <ResultBody
          text={text}
          status={status}
          error={error}
          hasText={hasText}
          onRetry={onRetry}
        />
      </Animated.View>
    </View>
  );
}

type ResultBodyProps = Props & { hasText: boolean };

function ResultBody({ text, status, error, hasText, onRetry }: ResultBodyProps) {
  if (status === 'scanning') {
    return (
      <View style={styles.state}>
        <View style={[styles.stateIcon, styles.stateIconAccent]}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
        <Text style={styles.stateTitle}>Reading the image</Text>
        <Text style={styles.stateBody}>Google ML Kit is looking for text on your device.</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.state}>
        <View style={[styles.stateIcon, styles.stateIconDanger]}>
          <Ionicons name="alert-circle-outline" size={25} color={colors.danger} />
        </View>
        <Text style={styles.stateTitle}>Could not read that image</Text>
        <Text style={styles.stateBody}>{error}</Text>
        <RetryButton onPress={onRetry} />
      </View>
    );
  }

  if (status === 'empty') {
    return (
      <View style={styles.state}>
        <View style={[styles.stateIcon, styles.stateIconNeutral]}>
          <Ionicons name="search-outline" size={24} color={colors.muted} />
        </View>
        <Text style={styles.stateTitle}>No readable text</Text>
        <Text style={styles.stateBody}>
          Try again with more light and keep the text large in the frame.
        </Text>
        <RetryButton onPress={onRetry} />
      </View>
    );
  }

  if (hasText) {
    return (
      <Text selectable selectionColor={colors.accent} style={styles.output}>
        {text}
      </Text>
    );
  }

  return null;
}

function RetryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
    >
      <Ionicons name="refresh-outline" size={15} color={colors.accentInk} />
      <Text style={styles.retryText}>Try again</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 14,
    paddingTop: 16,
    paddingHorizontal: 8,
    paddingBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.ink,
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  meta: {
    marginTop: 2,
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  copy: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  copyPressed: {
    backgroundColor: colors.line,
  },
  copyText: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '600',
  },
  copyTextDone: {
    color: colors.accent,
  },
  body: {
    minHeight: 120,
    justifyContent: 'center',
  },
  state: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  stateIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  stateIconAccent: {
    backgroundColor: colors.accentSoft,
  },
  stateIconDanger: {
    backgroundColor: colors.dangerSoft,
  },
  stateIconNeutral: {
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  stateTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  stateBody: {
    marginTop: 5,
    maxWidth: 290,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: 'center',
  },
  retry: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  retryPressed: {
    opacity: 0.7,
  },
  retryText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  output: {
    color: colors.body,
    fontSize: 15.5,
    lineHeight: 25,
    letterSpacing: 0.1,
  },
});
