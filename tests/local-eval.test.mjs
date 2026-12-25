import assert from 'node:assert/strict';
import test from 'node:test';
import { selectAnswerOptions } from '../src/lib/answer-selection.ts';
import {
  getEarbudRemoteActionLabel,
  isEarbudRemoteAction,
  normalizeEarbudRemoteAction,
} from '../src/lib/earbud-remote-actions.ts';
import { normalizeQuestions } from '../src/lib/mcq.ts';
import {
  detectSelectionHint,
  extractFallbackQuestions,
  prepareOcrText,
} from '../src/lib/ocr-text.ts';
import { fitsWledSocketFrame } from '../src/lib/wled-socket.ts';

const OPTIONS = [
  { label: 'A', text: 'Alpha' },
  { label: 'B', text: 'Beta' },
  { label: 'C', text: 'Gamma' },
  { label: 'D', text: 'Delta' },
  { label: 'E', text: 'Epsilon' },
];

function question(overrides = {}) {
  return {
    prompt: 'Example question?',
    options: OPTIONS,
    multiSelect: false,
    selectionCount: null,
    ...overrides,
  };
}

test('detectSelectionHint identifies explicit selection cues', () => {
  assert.deepEqual(detectSelectionHint('Select all that apply'), {
    multiSelect: true,
    selectionCount: null,
  });
  assert.deepEqual(detectSelectionHint('Which two changes go together'), {
    multiSelect: true,
    selectionCount: 2,
  });
  assert.deepEqual(detectSelectionHint('Choose two answers'), {
    multiSelect: true,
    selectionCount: 2,
  });
  assert.deepEqual(detectSelectionHint('Choose three options'), {
    multiSelect: true,
    selectionCount: 3,
  });
  assert.deepEqual(detectSelectionHint('Select the answers that apply'), {
    multiSelect: true,
    selectionCount: null,
  });
  assert.deepEqual(detectSelectionHint('Choose the single best answer'), {
    multiSelect: false,
    selectionCount: 1,
  });
  assert.deepEqual(detectSelectionHint('Choose one answer'), {
    multiSelect: false,
    selectionCount: 1,
  });
  assert.equal(detectSelectionHint('Which of the following is true?'), null);
  assert.equal(detectSelectionHint('Question 2 of 70'), null);
});

test('prepareOcrText and fallback parsing preserve multi-answer cues', () => {
  const prepared = prepareOcrText('Select all that apply\nWhich are prime?\nA) 2\nB) 4\nC) 5');
  const questions = extractFallbackQuestions(prepared);

  assert.equal(questions.length, 1);
  assert.equal(questions[0].prompt, 'Which are prime?');
  assert.equal(questions[0].multiSelect, true);
  assert.equal(questions[0].selectionCount, null);
  assert.equal(questions[0].options.length, 3);
});

test('fallback parser detects explicit counts and leaves normal questions single', () => {
  const counted = extractFallbackQuestions(
    prepareOcrText('Which two changes go together?\nA) X\nB) Y\nC) Z')
  )[0];
  const normal = extractFallbackQuestions(
    prepareOcrText('Normal question?\nA) One\nB) Two')
  )[0];

  assert.equal(counted.multiSelect, true);
  assert.equal(counted.selectionCount, 2);
  assert.equal(normal.multiSelect, false);
  assert.equal(normal.selectionCount, null);
});

test('fallback parsing normalizes radio-style option labels', () => {
  const questions = extractFallbackQuestions(
    prepareOcrText('Pick one:\nOA) 2\nO B) 4\n0C) 5')
  );

  assert.equal(questions.length, 1);
  assert.deepEqual(
    questions[0].options.map((option) => option.label),
    ['A', 'B', 'C']
  );
});

test('normalizeQuestions defaults and reconciles selection metadata', () => {
  const [defaulted] = normalizeQuestions({
    questions: [{ prompt: 'Q?', options: OPTIONS.slice(0, 2) }],
  });
  assert.equal(defaulted.multiSelect, false);
  assert.equal(defaulted.selectionCount, null);

  const [counted] = normalizeQuestions({
    questions: [{ prompt: 'Q?', options: OPTIONS, multiSelect: false, selectionCount: 2 }],
  });
  assert.equal(counted.multiSelect, true);
  assert.equal(counted.selectionCount, 2);

  const [singleExplicit] = normalizeQuestions({
    questions: [{ prompt: 'Q?', options: OPTIONS, multiSelect: true, selectionCount: 1 }],
  });
  assert.equal(singleExplicit.multiSelect, false);
  assert.equal(singleExplicit.selectionCount, 1);

  const [invalid] = normalizeQuestions({
    questions: [{ prompt: 'Q?', options: OPTIONS, multiSelect: true, selectionCount: 0 }],
  });
  assert.equal(invalid.multiSelect, true);
  assert.equal(invalid.selectionCount, null);
});

test('selectAnswerOptions keeps only the winner for single-answer questions', () => {
  const selected = selectAnswerOptions(question(), OPTIONS[1], {
    A: 0.1,
    B: 0.6,
    C: 0.2,
    D: 0.05,
    E: 0.05,
  });

  assert.deepEqual(selected.map((option) => option.label), ['B']);
});

test('selectAnswerOptions returns winner plus highest probability option by default', () => {
  const selected = selectAnswerOptions(question({ multiSelect: true }), OPTIONS[0], {
    A: 0.5,
    B: 0.1,
    C: 0.25,
    D: 0.1,
    E: 0.05,
  });

  assert.deepEqual(selected.map((option) => option.label), ['A', 'C']);
});

test('selectAnswerOptions honors explicit counts and clamps to available options', () => {
  const three = selectAnswerOptions(
    question({ multiSelect: true, selectionCount: 3 }),
    OPTIONS[0],
    { A: 0.4, B: 0.1, C: 0.3, D: 0.15, E: 0.05 }
  );
  assert.deepEqual(three.map((option) => option.label), ['A', 'C', 'D']);

  const clamped = selectAnswerOptions(
    question({ multiSelect: true, selectionCount: 10, options: OPTIONS.slice(0, 2) }),
    OPTIONS[0],
    { A: 0.5, B: 0.5 }
  );
  assert.deepEqual(clamped.map((option) => option.label), ['A', 'B']);
});

test('selectAnswerOptions handles missing and partial probabilities safely', () => {
  const missing = selectAnswerOptions(question({ multiSelect: true }), OPTIONS[0], {});
  assert.deepEqual(missing.map((option) => option.label), ['A']);

  const partial = selectAnswerOptions(question({ multiSelect: true }), OPTIONS[0], {
    C: 0.2,
  });
  assert.deepEqual(partial.map((option) => option.label), ['A', 'C']);
});

test('selectAnswerOptions breaks probability ties by original option order', () => {
  const selected = selectAnswerOptions(question({ multiSelect: true }), OPTIONS[0], {
    A: 0.4,
    B: 0.2,
    C: 0.2,
    D: 0.2,
  });

  assert.deepEqual(selected.map((option) => option.label), ['A', 'B']);
});

test('earbud remote actions normalize stored values and reject unknown input', () => {
  assert.equal(normalizeEarbudRemoteAction('play-pause'), 'play-pause');
  assert.equal(normalizeEarbudRemoteAction('next'), 'next');
  assert.equal(normalizeEarbudRemoteAction('previous'), 'previous');
  assert.equal(normalizeEarbudRemoteAction('volume-up'), 'play-pause');
  assert.equal(normalizeEarbudRemoteAction(null), 'play-pause');
  assert.equal(isEarbudRemoteAction({ action: 'next' }), false);
  assert.equal(getEarbudRemoteActionLabel('next'), 'Next track');
});

test('fitsWledSocketFrame enforces ESP8266, ESP32, and conservative unknown limits', () => {
  assert.equal(fitsWledSocketFrame('x'.repeat(528), 'esp8266'), true);
  assert.equal(fitsWledSocketFrame('x'.repeat(529), 'esp8266'), false);
  assert.equal(fitsWledSocketFrame('x'.repeat(1428), 'esp32'), true);
  assert.equal(fitsWledSocketFrame('x'.repeat(1429), 'esp32'), false);
  assert.equal(fitsWledSocketFrame('x'.repeat(528), 'ESP32'), true);
  assert.equal(fitsWledSocketFrame('x'.repeat(1429), 'ESP32'), false);
  assert.equal(fitsWledSocketFrame('x'.repeat(528), undefined), true);
  assert.equal(fitsWledSocketFrame('x'.repeat(529), undefined), false);
});
