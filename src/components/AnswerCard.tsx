import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AnswerPhase, AnswerStatus } from '@/hooks/use-answer';
import type { McqAnswer } from '@/lib/mcq';
import { colors, plurals, radii } from '@/theme';

type Props = {
  status: AnswerStatus;
  phase: AnswerPhase;
  answers: McqAnswer[];
  error: string | null;
  onAsk: () => void;
  onOpenSettings: () => void;
};

export function AnswerCard({ status, phase, answers, error, onAsk, onOpenSettings }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles-outline" size={17} color={colors.accent} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>Answer</Text>
          {status === 'ready' ? (
            <Text style={styles.meta}>{plurals(answers.length, 'question')}</Text>
          ) : null}
        </View>
        <View style={styles.modelPill}>
          <Text style={styles.modelText}>Jev 1.14</Text>
        </View>
      </View>

      <AnswerBody
        status={status}
        phase={phase}
        answers={answers}
        error={error}
        onAsk={onAsk}
        onOpenSettings={onOpenSettings}
      />

      <Text style={styles.privacy}>Recognized text is sent to OpenRouter when you answer.</Text>
    </View>
  );
}

type BodyProps = Pick<Props, 'status' | 'phase' | 'answers' | 'error' | 'onAsk' | 'onOpenSettings'>;

function AnswerBody({ status, phase, answers, error, onAsk, onOpenSettings }: BodyProps) {
  if (status === 'loading') {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.stateText}>
          {phase === 'reading' ? 'Reading the questions…' : 'Asking Jev…'}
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
          No multiple-choice questions found. Try a clearer photo or include the options.
        </Text>
        <PrimaryButton label="Try again" onPress={onAsk} />
      </View>
    );
  }

  if (status === 'ready' && answers.length > 0) {
    return (
      <View>
        {answers.map((answer, index) => (
          <QuestionAnswer key={`${index}-${answer.option.label}`} answer={answer} index={index} />
        ))}
        <Text style={styles.disclaimer}>
          Jev gives decisions, not explanations. Check before submitting.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.stateText}>
        A free reader will extract the questions, then Jev will answer them.
      </Text>
      <PrimaryButton label="Answer with Jev" onPress={onAsk} />
    </View>
  );
}

function QuestionAnswer({ answer, index }: { answer: McqAnswer; index: number }) {
  const percent = answer.confidence === null ? null : Math.round(answer.confidence * 100);
  const lowConfidence = answer.confidence !== null && answer.confidence < 0.6;
  const optionText = answer.option.text || `Option ${answer.option.label}`;
  const confidenceLabel = percent === null ? '' : ` ${percent} percent confidence.`;

  return (
    <View
      style={[styles.question, index > 0 && styles.questionDivider]}
      accessible
      accessibilityLabel={`Question ${index + 1}. Jev chose option ${answer.option.label}: ${optionText}.${confidenceLabel}`}
    >
      <Text style={styles.questionIndex}>Q{index + 1}</Text>
      <Text style={styles.questionPrompt} numberOfLines={2}>
        {answer.question.prompt}
      </Text>

      <View style={styles.answerRow}>
        <View style={styles.answerBadge}>
          <Text
            style={[
              styles.answerLetter,
              answer.option.label.length > 1 && styles.answerLetterSmall,
            ]}
          >
            {answer.option.label}
          </Text>
        </View>
        <View style={styles.answerCopy}>
          <Text style={styles.answerLabel}>Jev chose option {answer.option.label}</Text>
          <Text style={styles.answerText}>{optionText}</Text>
        </View>
      </View>

      {percent === null ? null : (
        <Text style={[styles.confidence, lowConfidence && styles.confidenceLow]}>
          {percent}% confidence
        </Text>
      )}

      {lowConfidence ? (
        <View style={styles.warning}>
          <Ionicons name="alert-circle-outline" size={14} color={colors.accentInk} />
          <Text style={styles.warningText}>Low confidence — double-check this answer.</Text>
        </View>
      ) : null}
    </View>
  );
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
  meta: {
    marginTop: 1,
    color: colors.muted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  modelPill: {
    height: 22,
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
    height: 44,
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
  question: {
    paddingTop: 2,
  },
  questionDivider: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  questionIndex: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  questionPrompt: {
    marginTop: 4,
    color: colors.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  answerRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  answerBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  answerLetter: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: '700',
  },
  answerLetterSmall: {
    fontSize: 15,
  },
  answerCopy: {
    flex: 1,
  },
  answerLabel: {
    color: colors.muted,
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  answerText: {
    marginTop: 3,
    color: colors.ink,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
  },
  confidence: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  confidenceLow: {
    color: colors.accentInk,
  },
  warning: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningText: {
    flex: 1,
    color: colors.accentInk,
    fontSize: 11.5,
    lineHeight: 16,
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
