type MarkerCandidate = {
  label: string;
  text: string;
  strong: boolean;
  standalone: boolean;
  promoted: boolean;
};

export type FallbackOption = {
  label: string;
  text: string;
};

export type FallbackQuestion = {
  prompt: string;
  options: FallbackOption[];
  multiSelect: boolean;
  selectionCount: number | null;
};

export type SelectionHint = {
  multiSelect: boolean;
  selectionCount: number | null;
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const COUNT_CUE =
  /\b(?:which|choose|select|pick|identify)\s+(?:the\s+)?(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})\b/i;
const MULTI_CUES = [
  /\ball\s+that\s+apply\b/i,
  /\b(?:select|choose|pick)\s+(?:all|any)\b/i,
  /\b(?:select|choose|pick)\s+(?:the\s+)?(?:answers?|options?)\s+that\s+apply\b/i,
];
const SINGLE_CUES = [
  /\b(?:choose|select|pick)\s+(?:the\s+)?(?:single|one)\b/i,
  /\bsingle\s+(?:best\s+)?answer\b/i,
];

export function detectSelectionHint(text: string): SelectionHint | null {
  const countMatch = COUNT_CUE.exec(text);

  if (countMatch) {
    const raw = countMatch[1].toLowerCase();
    const count = NUMBER_WORDS[raw] ?? Number(raw);

    if (Number.isInteger(count) && count >= 1 && count <= 10) {
      return { multiSelect: count > 1, selectionCount: count };
    }
  }

  if (MULTI_CUES.some((pattern) => pattern.test(text))) {
    return { multiSelect: true, selectionCount: null };
  }

  if (SINGLE_CUES.some((pattern) => pattern.test(text))) {
    return { multiSelect: false, selectionCount: 1 };
  }

  return null;
}

const STANDALONE_MARKER =
  /^(?:[O0]\s*)?[\[(]?\s*([A-Ja-j]|10|[1-9])\s*[\]).:}-]?$/;
const RADIO_INLINE_MARKER =
  /^(?:[O0]\s*)[\[(]?\s*([A-Ja-j]|10|[1-9])\s*[\]).:}-]?\s+(.+)$/;
const BRACKETED_INLINE_MARKER =
  /^[\[(]\s*([A-Ja-j]|10|[1-9])\s*[\])]\s*(.+)$/;
const DELIMITED_INLINE_MARKER =
  /^([A-Ja-j]|10|[1-9])\s*[).:}-]\s*(.+)$/;
const PLAIN_INLINE_MARKER = /^([A-Ja-j]|10|[1-9])\s+(.+)$/;
const CANONICAL_MARKER = /^([A-J]|[1-9]|10)\)\s*(.*)$/;

export function prepareOcrText(text: string): string {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+$/, ''));
  const candidates = lines.map(parseMarkerLine);

  promoteSequenceCandidates(candidates);

  const output: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const candidate = candidates[index];

    if (!candidate || !isActiveCandidate(candidate)) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    if (candidate.standalone) {
      let next = index + 1;

      while (next < lines.length && lines[next].trim() === '') {
        next += 1;
      }

      const nextCandidate = next < lines.length ? candidates[next] : null;

      if (next < lines.length && (!nextCandidate || !isActiveCandidate(nextCandidate))) {
        output.push(`${candidate.label}) ${lines[next].trim()}`);
        index = next + 1;
        continue;
      }

      output.push(`${candidate.label})`);
      index += 1;
      continue;
    }

    output.push(`${candidate.label}) ${candidate.text}`);
    index += 1;
  }

  return output.join('\n');
}

export function extractFallbackQuestions(preparedText: string): FallbackQuestion[] {
  const lines = preparedText.split(/\r?\n/);
  const markers: { index: number; label: string; text: string }[] = [];

  lines.forEach((line, index) => {
    const match = CANONICAL_MARKER.exec(line.trim());

    if (match) {
      markers.push({ index, label: match[1], text: match[2].trim() });
    }
  });

  const groups = groupSequentialMarkers(markers);
  const questions: FallbackQuestion[] = [];
  let previousPromptEnd = 0;

  groups.forEach((group, groupIndex) => {
    const first = group[0];
    const nextGroup = groups[groupIndex + 1];
    const groupLimit = nextGroup ? nextGroup[0].index : lines.length;
    const promptLines = lines.slice(previousPromptEnd, first.index);
    const prompt = collectPrompt(promptLines);
    const selectionHint = detectSelectionHint(promptLines.join('\n'));
    const options: FallbackOption[] = [];

    group.forEach((marker, optionIndex) => {
      const nextMarker = group[optionIndex + 1];
      const start = marker.index + 1;
      const end = nextMarker ? nextMarker.index : findLastOptionEnd(lines, start, groupLimit);
      const continuation = lines
        .slice(start, end)
        .map((line) => line.trim())
        .filter((line) => line !== '' && !isUiNoise(line));
      const text = [marker.text, ...continuation].filter(Boolean).join(' ').trim();

      if (text) {
        options.push({ label: marker.label, text });
      }
    });

    if (prompt && options.length >= 2) {
      questions.push({
        prompt,
        options,
        multiSelect: selectionHint?.multiSelect ?? false,
        selectionCount: selectionHint?.selectionCount ?? null,
      });
    }

    const lastMarker = group[group.length - 1];
    previousPromptEnd = findLastOptionEnd(lines, lastMarker.index + 1, groupLimit);
  });

  return questions;
}

function parseMarkerLine(line: string): MarkerCandidate | null {
  const text = line.trim();

  if (!text) {
    return null;
  }

  let match = STANDALONE_MARKER.exec(text);

  if (match) {
    return {
      label: normalizeMarkerLabel(match[1]),
      text: '',
      strong: true,
      standalone: true,
      promoted: true,
    };
  }

  match =
    RADIO_INLINE_MARKER.exec(text) ??
    BRACKETED_INLINE_MARKER.exec(text) ??
    DELIMITED_INLINE_MARKER.exec(text);

  if (match) {
    return {
      label: normalizeMarkerLabel(match[1]),
      text: match[2].trim(),
      strong: true,
      standalone: false,
      promoted: true,
    };
  }

  match = PLAIN_INLINE_MARKER.exec(text);

  if (match) {
    return {
      label: normalizeMarkerLabel(match[1]),
      text: match[2].trim(),
      strong: false,
      standalone: false,
      promoted: false,
    };
  }

  return null;
}

function normalizeMarkerLabel(label: string): string {
  return label.toUpperCase();
}

function isActiveCandidate(candidate: MarkerCandidate): boolean {
  return candidate.strong || candidate.promoted;
}

function promoteSequenceCandidates(candidates: (MarkerCandidate | null)[]): void {
  const ordered = candidates.filter((candidate): candidate is MarkerCandidate => candidate !== null);

  ordered.forEach((candidate, index) => {
    if (candidate.strong) {
      return;
    }

    const previous = ordered[index - 1];
    const next = ordered[index + 1];
    const followsPrevious = previous !== undefined && nextMarkerLabel(previous.label) === candidate.label;
    const precedesNext = next !== undefined && nextMarkerLabel(candidate.label) === next.label;

    if (followsPrevious || precedesNext) {
      candidate.promoted = true;
    }
  });
}

function nextMarkerLabel(label: string): string | null {
  if (/^[A-I]$/.test(label)) {
    return String.fromCharCode(label.charCodeAt(0) + 1);
  }

  const value = Number(label);

  if (Number.isInteger(value) && value >= 1 && value < 10) {
    return String(value + 1);
  }

  return null;
}

function groupSequentialMarkers<T extends { index: number; label: string; text: string }>(
  markers: T[]
): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];

  markers.forEach((marker) => {
    const previous = current[current.length - 1];

    if (!previous || nextMarkerLabel(previous.label) === marker.label) {
      current.push(marker);
      return;
    }

    if (current.length >= 2) {
      groups.push(current);
    }

    current = [marker];
  });

  if (current.length >= 2) {
    groups.push(current);
  }

  return groups;
}

function findLastOptionEnd(lines: string[], start: number, limit: number): number {
  for (let index = start; index < limit; index += 1) {
    const line = lines[index].trim();

    if (line && isUiNoise(line)) {
      return index;
    }
  }

  return limit;
}

function collectPrompt(lines: string[]): string {
  return lines
    .map((line) => line.trim())
    .filter((line) => line !== '' && !isUiNoise(line) && !isHeaderNoise(line))
    .join(' ')
    .trim();
}

function isUiNoise(line: string): boolean {
  return (
    /^Q?\s*\d+\s*\/\s*\d+$/i.test(line) ||
    /^(SCENARIO|QUESTION)$/i.test(line) ||
    /^(Choose|Select)\b.*\b(answer|one|all that apply)\b/i.test(line) ||
    /^(Previous|Next|Flag for review|Clear answer|Review and submit|Submit|Answer)$/i.test(line) ||
    /^All changes saved\b/i.test(line) ||
    /^Question\s+\d+\s+of\s+\d+/i.test(line) ||
    /^\d{1,2}:\d{2}$/.test(line)
  );
}

function isHeaderNoise(line: string): boolean {
  const letters = line.replace(/[^A-Za-z]/g, '');

  if (!letters) {
    return false;
  }

  const uppercase = letters === letters.toUpperCase();

  return (
    line.length <= 60 &&
    uppercase &&
    (line.includes('|') || line.split(/\s+/).length <= 2)
  );
}
