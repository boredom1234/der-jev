import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { QuestionAnswer } from '@/components/QuestionAnswer';
import type { AnswerPhase, AnswerStatus, AnswerTimings } from '@/hooks/use-answer';
import type { AnswerOutcome } from '@/lib/mcq';
import { colors, formatDuration, plurals, radii } from '@/theme';

type Props = {
  status: AnswerStatus;
  phase: AnswerPhase;
  items: AnswerOutcome[];
  error: string | null;
  retryingIndex: number | null;
  timings: AnswerTimings;
  retryTimings: Record<number, number>;
  deciderModel: string;
  onAsk: () => void;
  onRetryQuestion: (index: number) => void;
  onOpenSettings: () => void;
};

export function AnswerCard({
  status,
  phase,
  items,
  error,
  retryingIndex,
  timings,
  retryTimings,
  deciderModel,
  onAsk,
  onRetryQuestion,
  onOpenSettings,
}: Props) {
  const timingLabel = describeTimings(timings);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles-outline" size={17} color={colors.accent} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>Answer</Text>
          {status === 'ready' ? (
            <Text style={styles.headerMeta}>{plurals(items.length, 'question')}</Text>
          ) : null}
          {timingLabel ? <Text style={styles.timing}>{timingLabel}</Text> : null}
        </View>
        <View style={styles.modelPill}>
          <Text
            style={styles.modelText}
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {deciderModel}
          </Text>
        </View>
      </View>

      <AnswerBody
        status={status}
        phase={phase}
        items={items}
        error={error}
        retryingIndex={retryingIndex}
        retryTimings={retryTimings}
        onAsk={onAsk}
        onRetryQuestion={onRetryQuestion}
        onOpenSettings={onOpenSettings}
      />

      <Text style={styles.privacy}>Scanned text is sent to OpenRouter when you answer.</Text>
    </View>
  );
}

type BodyProps = Pick<
  Props,
  | 'status'
  | 'phase'
  | 'items'
  | 'error'
  | 'retryingIndex'
  | 'retryTimings'
  | 'onAsk'
  | 'onRetryQuestion'
  | 'onOpenSettings'
>;

function AnswerBody({
  status,
  phase,
  items,
  error,
  retryingIndex,
  retryTimings,
  onAsk,
  onRetryQuestion,
  onOpenSettings,
}: BodyProps) {
  if (status === 'loading') {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.stateText}>
          {phase === 'reading' ? 'Reading the question…' : 'Asking the decider…'}
        </Text>
      </View>
    );
  }

  if (status === 'missing-key') {
    return (
      <View>
        <Text style={styles.stateText}>
          Add your OpenRouter key in Settings to answer questions.
        </Text>
        <PrimaryButton label="Open settings" onPress={onOpenSettings} />
        <SecondaryButton label="Try again" onPress={onAsk} />
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View>
        <Text style={styles.errorText}>{error ?? 'The answer request failed. Try again.'}</Text>
        <PrimaryButton label="Try again" onPress={onAsk} />
        <SecondaryButton label="Settings" onPress={onOpenSettings} />
      </View>
    );
  }

  if (status === 'empty') {
    return (
      <View>
        <Text style={styles.stateText}>
          No multiple-choice question found. Try a clearer photo or include the options.
        </Text>
        <PrimaryButton label="Try again" onPress={onAsk} />
      </View>
    );
  }

  if (status === 'ready' && items.length > 0) {
    return (
      <View>
        {items.map((item, index) => (
          <QuestionAnswer
            key={`${index}-${item.question.prompt}`}
            item={item}
            index={index}
            retrying={retryingIndex === index}
            retryDisabled={retryingIndex !== null && retryingIndex !== index}
            retryMs={retryTimings[index] ?? null}
            onRetry={() => onRetryQuestion(index)}
          />
        ))}
        <Text style={styles.disclaimer}>
          The decider gives choices, not explanations. Check before submitting.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.stateText}>
        A free reader will extract the first multiple-choice question, then the decider will
        answer it.
      </Text>
      <PrimaryButton label="Answer with decider" onPress={onAsk} />
    </View>
  );
}

function describeTimings(timings: AnswerTimings): string | null {
  const parts: string[] = [];

  if (timings.readerMs !== null) {
    parts.push(`Reader ${formatDuration(timings.readerMs)}`);
  }

  if (timings.deciderMs !== null) {
    parts.push(`Decider ${formatDuration(timings.deciderMs)}`);
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && styles.secondaryPressed]}
    >
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 14,
    padding: 16,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  headerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.ink,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerMeta: {
    marginTop: 1,
    color: colors.muted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  timing: {
    marginTop: 2,
    color: colors.faint,
    fontSize: 10.5,
    fontWeight: '500',
  },
  modelPill: {
    height: 22,
    maxWidth: 150,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  modelText: {
    color: colors.muted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  stateText: {
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12.5,
    lineHeight: 18,
  },
  primary: {
    minHeight: 44,
    marginTop: 12,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  primaryPressed: {
    opacity: 0.86,
  },
  primaryText: {
    color: colors.canvas,
    fontSize: 14,
    fontWeight: '600',
  },
  secondary: {
    alignSelf: 'center',
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  secondaryPressed: {
    opacity: 0.7,
  },
  secondaryText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  disclaimer: {
    marginTop: 14,
    color: colors.faint,
    fontSize: 11,
    lineHeight: 16,
  },
  privacy: {
    marginTop: 12,
    color: colors.faint,
    fontSize: 10.5,
    lineHeight: 15,
  },
});
