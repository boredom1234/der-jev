import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AnswerOutcome, McqAnswer, McqOption } from '@/lib/mcq';
import { colors, formatDuration, radii } from '@/theme';

type Props = {
  item: AnswerOutcome;
  index: number;
  retrying: boolean;
  retryDisabled: boolean;
  retryMs: number | null;
  onRetry: () => void;
};

export function QuestionAnswer({
  item,
  index,
  retrying,
  retryDisabled,
  retryMs,
  onRetry,
}: Props) {
  const answer = item.answer;
  const selectedOptions = answer?.selectedOptions ?? [];
  const selectedLabels = new Set(selectedOptions.map((option) => option.label));
  const selectedPercents = answer
    ? selectedOptions
        .map((option) => getOptionPercent(option, answer))
        .filter((percent): percent is number => percent !== null)
    : [];
  const lowConfidence = selectedPercents.some((percent) => percent < 60);

  return (
    <View style={[styles.question, index > 0 && styles.questionDivider]}>
      <View style={styles.questionHeader}>
        <Text style={styles.questionIndex}>Q{index + 1}</Text>
        <View style={styles.retryGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Retry question ${index + 1}`}
            accessibilityState={{ disabled: retrying || retryDisabled, busy: retrying }}
            disabled={retrying || retryDisabled}
            hitSlop={6}
            onPress={onRetry}
            style={({ pressed }) => [
              styles.retry,
              pressed && styles.retryPressed,
              (retrying || retryDisabled) && styles.retryDisabled,
            ]}
          >
            {retrying ? (
              <ActivityIndicator size="small" color={colors.accentInk} />
            ) : (
              <Ionicons name="refresh-outline" size={13} color={colors.accentInk} />
            )}
            {retrying ? null : <Text style={styles.retryText}>Retry</Text>}
          </Pressable>
          {!retrying && retryMs !== null ? (
            <Text style={styles.retryDuration}>{formatDuration(retryMs)}</Text>
          ) : null}
        </View>
      </View>

      <Text style={styles.questionPrompt} numberOfLines={2}>
        {item.question.prompt}
      </Text>

      {answer ? (
        <>
          <Text style={styles.answerMeta}>
            {item.question.multiSelect
              ? `Decider top picks: ${selectedOptions.map((option) => option.label).join(', ')}`
              : `Decider chose option ${selectedOptions[0]?.label ?? ''}`}
          </Text>

          {item.error ? <Text style={styles.retryError}>{item.error}</Text> : null}

          <Text style={styles.optionsLabel}>All options</Text>

          {item.question.options.map((option) => {
            const isChosen = selectedLabels.has(option.label);
            const optionPercent = getOptionPercent(option, answer);

            return (
              <View
                key={option.label}
                style={[styles.optionRow, isChosen && styles.optionRowChosen]}
              >
                <View style={styles.optionHeader}>
                  <View style={styles.optionLabelBadge}>
                    <Text style={styles.optionLabel} maxFontSizeMultiplier={1.3}>
                      {option.label}
                    </Text>
                  </View>
                  {isChosen ? (
                    <Text style={styles.deciderBadge}>
                      {item.question.multiSelect ? 'Top pick' : 'Decider'}
                    </Text>
                  ) : null}
                  {optionPercent === null ? null : (
                    <Text style={[styles.optionPercent, isChosen && styles.optionPercentChosen]}>
                      {optionPercent}%
                    </Text>
                  )}
                </View>

                <Text style={styles.optionText} numberOfLines={isChosen ? undefined : 2}>
                  {option.text || `Option ${option.label}`}
                </Text>

                {optionPercent === null ? null : (
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${optionPercent}%` }]} />
                  </View>
                )}
              </View>
            );
          })}

          {lowConfidence ? (
            <View style={styles.warning}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.accentInk} />
              <Text style={styles.warningText}>
                {item.question.multiSelect
                  ? 'Low confidence — double-check these answers.'
                  : 'Low confidence — double-check this answer.'}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <Text style={styles.errorText}>
          {retrying ? 'Asking decider…' : item.error ?? 'No answer was returned.'}
        </Text>
      )}
    </View>
  );
}

function getOptionPercent(option: McqOption, answer: McqAnswer): number | null {
  const probability = answer.probabilities[option.label];

  if (probability !== undefined) {
    return Math.max(0, Math.min(100, Math.round(probability * 100)));
  }

  const isSelected = answer.selectedOptions.some(
    (selected) => selected.label === option.label
  );

  if (isSelected && answer.confidence !== null) {
    return Math.max(0, Math.min(100, Math.round(answer.confidence * 100)));
  }

  return null;
}

const styles = StyleSheet.create({
  question: {
    paddingTop: 2,
  },
  questionDivider: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  questionIndex: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.sheet,
  },
  retryPressed: {
    opacity: 0.7,
  },
  retryDisabled: {
    opacity: 0.4,
  },
  retryGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  retryText: {
    color: colors.accentInk,
    fontSize: 11.5,
    fontWeight: '600',
  },
  retryDuration: {
    color: colors.faint,
    fontSize: 10.5,
    fontWeight: '500',
  },
  questionPrompt: {
    color: colors.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  answerMeta: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  retryError: {
    marginTop: 4,
    color: colors.danger,
    fontSize: 11.5,
    lineHeight: 16,
  },
  optionsLabel: {
    marginTop: 12,
    marginBottom: 6,
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  optionRow: {
    marginBottom: 6,
    padding: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  optionRowChosen: {
    borderColor: colors.accent,
    backgroundColor: colors.sheet,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  optionLabelBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  optionLabel: {
    color: colors.body,
    fontSize: 10,
    fontWeight: '700',
  },
  deciderBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    color: colors.accent,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  optionPercent: {
    marginLeft: 'auto',
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  optionPercentChosen: {
    color: colors.accentInk,
  },
  optionText: {
    color: colors.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  barTrack: {
    height: 3,
    marginTop: 8,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
  barFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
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
  errorText: {
    marginTop: 8,
    color: colors.danger,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
