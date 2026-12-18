import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiKey } from '@/lib/api-key';
import { answerQuestion, answerQuestions, DEFAULT_DECIDER_MODEL } from '@/lib/decider';
import { getDeciderModel } from '@/lib/decider-model';
import type { AnswerOutcome, McqQuestion } from '@/lib/mcq';
import { isAbortError, OpenRouterRequestError } from '@/lib/openrouter';
import { extractMcqs } from '@/lib/reader';
import { getReaderModel } from '@/lib/reader-model';

export type AnswerStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error' | 'missing-key';
export type AnswerPhase = 'reading' | 'answering';

export type AnswerTimings = {
  readerMs: number | null;
  deciderMs: number | null;
};

const REQUEST_TIMEOUT_MS = 60_000;
const RETRY_TIMEOUT_MS = 30_000;
const EMPTY_TIMINGS: AnswerTimings = { readerMs: null, deciderMs: null };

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
  const [items, setItems] = useState<AnswerOutcome[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [retryingIndex, setRetryingIndex] = useState<number | null>(null);
  const [timings, setTimings] = useState<AnswerTimings>(EMPTY_TIMINGS);
  const [retryTimings, setRetryTimings] = useState<Record<number, number>>({});
  const [deciderModel, setDeciderModel] = useState(DEFAULT_DECIDER_MODEL);

  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extraction = useRef<{ text: string; model: string; questions: McqQuestion[] } | null>(null);

  const retryId = useRef(0);
  const retryController = useRef<AbortController | null>(null);
  const retryTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryInFlight = useRef(false);

  const cancel = useCallback(() => {
    requestId.current += 1;
    retryId.current += 1;
    controller.current?.abort();
    controller.current = null;
    retryController.current?.abort();
    retryController.current = null;
    retryInFlight.current = false;

    if (timeout.current) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }

    if (retryTimeout.current) {
      clearTimeout(retryTimeout.current);
      retryTimeout.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    cancel();
    extraction.current = null;
    setStatus('idle');
    setPhase('reading');
    setItems([]);
    setError(null);
    setRetryingIndex(null);
    setTimings(EMPTY_TIMINGS);
    setRetryTimings({});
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
      setItems([]);
      setError(null);
      setRetryingIndex(null);
      setTimings(EMPTY_TIMINGS);
      setRetryTimings({});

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

      const [readerModel, nextDeciderModel] = await Promise.all([
        getReaderModel(),
        getDeciderModel(),
      ]);

      if (requestId.current !== id) {
        return;
      }

      setDeciderModel(nextDeciderModel);

      const nextController = new AbortController();
      controller.current = nextController;

      let timedOut = false;
      timeout.current = setTimeout(() => {
        timedOut = true;
        nextController.abort();
      }, REQUEST_TIMEOUT_MS);

      try {
        let questions =
          extraction.current?.text === trimmed && extraction.current.model === readerModel
            ? extraction.current.questions
            : null;

        if (!questions) {
          const readerStartedAt = performance.now();
          questions = await extractMcqs(apiKey, trimmed, readerModel, nextController.signal);

          if (requestId.current !== id) {
            return;
          }

          setTimings((current) => ({
            ...current,
            readerMs: Math.round(performance.now() - readerStartedAt),
          }));

          if (questions.length === 0) {
            extraction.current = null;
            setStatus('empty');
            return;
          }

          extraction.current = { text: trimmed, model: readerModel, questions };
        }

        setPhase('answering');

        const deciderStartedAt = performance.now();
        const outcomes = await answerQuestions(
          apiKey,
          questions,
          nextDeciderModel,
          nextController.signal
        );

        if (requestId.current !== id) {
          return;
        }

        setTimings((current) => ({
          ...current,
          deciderMs: Math.round(performance.now() - deciderStartedAt),
        }));

        setItems(outcomes);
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

  const retryQuestion = useCallback(
    async (index: number) => {
      if (status !== 'ready' || retryingIndex !== null || retryInFlight.current) {
        return;
      }

      const item = items[index];

      if (!item) {
        return;
      }

      retryInFlight.current = true;
      const id = ++retryId.current;
      setRetryingIndex(index);
      setRetryTimings((current) => {
        const next = { ...current };
        delete next[index];
        return next;
      });
      setItems((current) =>
        current.map((entry, itemIndex) =>
          itemIndex === index ? { ...entry, error: null } : entry
        )
      );

      const nextController = new AbortController();
      retryController.current = nextController;

      let timedOut = false;
      retryTimeout.current = setTimeout(() => {
        timedOut = true;
        nextController.abort();
      }, RETRY_TIMEOUT_MS);

      try {
        let apiKey: string | null = null;

        try {
          apiKey = await getApiKey();
        } catch (caught) {
          console.warn('Could not read the saved API key', caught);
        }

        if (retryId.current !== id) {
          return;
        }

        if (!apiKey) {
          setStatus('missing-key');
          return;
        }

        const retryDeciderModel = await getDeciderModel();

        if (retryId.current !== id) {
          return;
        }

        setDeciderModel(retryDeciderModel);
        const retryStartedAt = performance.now();
        const outcome = await answerQuestion(
          apiKey,
          item.question,
          retryDeciderModel,
          nextController.signal
        );

        if (retryId.current !== id) {
          return;
        }

        if (outcome.answer) {
          setRetryTimings((current) => ({
            ...current,
            [index]: Math.round(performance.now() - retryStartedAt),
          }));
        }

        setItems((current) =>
          current.map((entry, itemIndex) =>
            itemIndex === index
              ? {
                  ...entry,
                  answer: outcome.answer ?? entry.answer,
                  error: outcome.error,
                }
              : entry
          )
        );
      } catch (caught) {
        if (retryId.current !== id) {
          return;
        }

        if (!timedOut && isAbortError(caught)) {
          return;
        }

        const message = describeAnswerError(caught, timedOut);
        setItems((current) =>
          current.map((entry, itemIndex) =>
            itemIndex === index ? { ...entry, error: message } : entry
          )
        );
      } finally {
        if (retryTimeout.current) {
          clearTimeout(retryTimeout.current);
          retryTimeout.current = null;
        }

        if (retryController.current === nextController) {
          retryController.current = null;
        }

        retryInFlight.current = false;

        if (retryId.current === id) {
          setRetryingIndex(null);
        }
      }
    },
    [items, retryingIndex, status]
  );

  return {
    status,
    phase,
    items,
    error,
    retryingIndex,
    timings,
    retryTimings,
    deciderModel,
    ask,
    retryQuestion,
    reset,
  };
}
