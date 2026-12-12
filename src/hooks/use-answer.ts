import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiKey } from '@/lib/api-key';
import { answerQuestions } from '@/lib/jev';
import type { McqAnswer, McqQuestion } from '@/lib/mcq';
import { OpenRouterRequestError } from '@/lib/openrouter';
import { extractMcqs } from '@/lib/reader';

export type AnswerStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error' | 'missing-key';
export type AnswerPhase = 'reading' | 'answering';

const REQUEST_TIMEOUT_MS = 60_000;

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}

function describeAnswerError(error: unknown, timedOut: boolean): string {
  if (timedOut) {
    return 'The answer request timed out. Try again.';
  }

  if (error instanceof OpenRouterRequestError) {
    return error.message;
  }

  if (error instanceof TypeError) {
    return "Couldn't reach OpenRouter. Check your connection.";
  }

  console.warn('Answer request failed', error);
  return 'The answer request failed. Try again.';
}

export function useAnswer() {
  const [status, setStatus] = useState<AnswerStatus>('idle');
  const [phase, setPhase] = useState<AnswerPhase>('reading');
  const [answers, setAnswers] = useState<McqAnswer[]>([]);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extraction = useRef<{ text: string; questions: McqQuestion[] } | null>(null);

  const cancel = useCallback(() => {
    requestId.current += 1;
    controller.current?.abort();
    controller.current = null;

    if (timeout.current) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    cancel();
    extraction.current = null;
    setStatus('idle');
    setPhase('reading');
    setAnswers([]);
    setError(null);
  }, [cancel]);

  useEffect(() => {
    return cancel;
  }, [cancel]);

  const ask = useCallback(
    async (text: string) => {
      const trimmed = text.trim();

      if (!trimmed) {
        return;
      }

      cancel();

      const id = requestId.current;
      setStatus('loading');
      setPhase('reading');
      setAnswers([]);
      setError(null);

      let apiKey: string | null = null;

      try {
        apiKey = await getApiKey();
      } catch (caught) {
        console.warn('Could not read the saved API key', caught);
      }

      if (requestId.current !== id) {
        return;
      }

      if (!apiKey) {
        setStatus('missing-key');
        return;
      }

      const nextController = new AbortController();
      controller.current = nextController;

      let timedOut = false;
      timeout.current = setTimeout(() => {
        timedOut = true;
        nextController.abort();
      }, REQUEST_TIMEOUT_MS);

      try {
        let questions =
          extraction.current?.text === trimmed ? extraction.current.questions : null;

        if (!questions) {
          questions = await extractMcqs(apiKey, trimmed, nextController.signal);

          if (requestId.current !== id) {
            return;
          }

          if (questions.length === 0) {
            extraction.current = null;
            setStatus('empty');
            return;
          }

          extraction.current = { text: trimmed, questions };
        }

        setPhase('answering');

        const result = await answerQuestions(apiKey, questions, nextController.signal);

        if (requestId.current !== id) {
          return;
        }

        setAnswers(result);
        setStatus('ready');
      } catch (caught) {
        if (requestId.current !== id) {
          return;
        }

        if (!timedOut && isAbortError(caught)) {
          return;
        }

        setError(describeAnswerError(caught, timedOut));
        setStatus('error');
      } finally {
        if (timeout.current) {
          clearTimeout(timeout.current);
          timeout.current = null;
        }

        if (controller.current === nextController) {
          controller.current = null;
        }
      }
    },
    [cancel]
  );

  return { status, phase, answers, error, ask, reset };
}
