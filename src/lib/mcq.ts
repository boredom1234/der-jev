export type McqOption = {
  label: string;
  text: string;
};

export type McqQuestion = {
  prompt: string;
  options: McqOption[];
  multiSelect: boolean;
  selectionCount: number | null;
};

export type McqAnswer = {
  selectedOptions: McqOption[];
  confidence: number | null;
  probabilities: Record<string, number>;
};

export type AnswerOutcome = {
  question: McqQuestion;
  answer: McqAnswer | null;
  error: string | null;
};

const MAX_QUESTIONS = 10;
const MAX_OPTIONS = 10;

type RawOption = {
  label?: unknown;
  text?: unknown;
};

type RawQuestion = {
  prompt?: unknown;
  options?: unknown;
  multiSelect?: unknown;
  selectionCount?: unknown;
};

export function normalizeQuestions(raw: unknown): McqQuestion[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }

  const questions = (raw as { questions?: unknown }).questions;

  if (!Array.isArray(questions)) {
    return [];
  }

  return questions
    .slice(0, MAX_QUESTIONS)
    .map(normalizeQuestion)
    .filter((question): question is McqQuestion => question !== null);
}

function normalizeQuestion(raw: unknown): McqQuestion | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as RawQuestion;
  const prompt = typeof candidate.prompt === 'string' ? candidate.prompt.trim() : '';

  if (!prompt || !Array.isArray(candidate.options)) {
    return null;
  }

  const options = candidate.options
    .slice(0, MAX_OPTIONS)
    .map((option, index) => normalizeOption(option, index))
    .filter((option): option is McqOption => option !== null);

  if (options.length < 2) {
    return null;
  }

  const labels = new Set(options.map((option) => option.label));
  const normalizedOptions =
    labels.size === options.length
      ? options
      : options.map((option, index) => ({ ...option, label: String(index + 1) }));
  const selectionCount = normalizeSelectionCount(candidate.selectionCount);
  const multiSelect =
    selectionCount !== null ? selectionCount > 1 : candidate.multiSelect === true;

  return { prompt, options: normalizedOptions, multiSelect, selectionCount };
}

function normalizeSelectionCount(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_OPTIONS
  ) {
    return value;
  }

  return null;
}

function normalizeOption(raw: unknown, index: number): McqOption | null {
  if (typeof raw === 'string') {
    const text = raw.trim();
    return text ? { label: String(index + 1), text } : null;
  }

  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as RawOption;
  const rawLabel = typeof candidate.label === 'string' ? candidate.label : '';
  const rawText = typeof candidate.text === 'string' ? candidate.text.trim() : '';

  if (!rawText) {
    return null;
  }

  const label = normalizeLabel(rawLabel) || String(index + 1);
  const withoutRawLabel = rawLabel ? stripLeadingLabel(rawText, rawLabel) : rawText;
  const text = stripLeadingLabel(withoutRawLabel, label);

  return { label, text: text || withoutRawLabel || rawText };
}

function normalizeLabel(value: string): string {
  const trimmed = value.replace(/^[\[(]+|[)\].:-]+$/g, '').trim();
  const normalized = trimmed.toUpperCase();
  const radioMatch = /^[O0]\s*([A-Z0-9])$/.exec(normalized);

  if (radioMatch) {
    return radioMatch[1];
  }

  if (!/^[A-Z0-9\u0900-\u097F]+$/.test(normalized)) {
    return '';
  }

  return normalized.length <= 3 ? normalized : '';
}

function stripLeadingLabel(text: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^\\s*[\\[(]?${escaped}(?:[\\]).:-]\\s*|\\s+|$)`, 'i');
  return text.replace(pattern, '').trim();
}
