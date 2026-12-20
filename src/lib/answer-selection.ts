import type { McqOption, McqQuestion } from '@/lib/mcq';

export function selectAnswerOptions(
  question: McqQuestion,
  winner: McqOption,
  probabilities: Record<string, number>
): McqOption[] {
  if (!question.multiSelect) {
    return [winner];
  }

  const desired = Math.max(1, Math.min(question.options.length, question.selectionCount ?? 2));

  if (desired === 1) {
    return [winner];
  }

  const order = new Map(question.options.map((option, index) => [option.label, index]));
  const ranked = question.options
    .filter(
      (option) => option.label !== winner.label && probabilities[option.label] !== undefined
    )
    .sort((a, b) => {
      const probabilityDiff = probabilities[b.label] - probabilities[a.label];
      return probabilityDiff || (order.get(a.label) ?? 0) - (order.get(b.label) ?? 0);
    });

  return [winner, ...ranked.slice(0, desired - 1)];
}
