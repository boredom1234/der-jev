const KEY_URL = 'https://openrouter.ai/api/v1/key';

export class OpenRouterRequestError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'OpenRouterRequestError';
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}

export type OpenRouterLimits = {
  freeDaily: {
    used: number;
    limit: number;
    remaining: number;
  } | null;
  isFreeTier: boolean;
  limitRemaining: number | null;
  effectiveBudgetRemaining: number | null;
  usage: number;
  usageDaily: number;
};

type RequestOptions = {
  method: 'GET' | 'POST';
  body?: string;
};

type KeyInfoResponse = {
  data?: {
    free_model_daily_requests?: {
      used?: unknown;
      limit?: unknown;
      remaining?: unknown;
    };
    is_free_tier?: unknown;
    limit_remaining?: unknown;
    effective_budget?: {
      remaining_usd?: unknown;
    } | null;
    usage?: unknown;
    usage_daily?: unknown;
  };
};

export async function postOpenRouter<T>(
  url: string,
  apiKey: string,
  body: unknown,
  signal: AbortSignal
): Promise<T> {
  return requestOpenRouter<T>(
    url,
    apiKey,
    { method: 'POST', body: JSON.stringify(body) },
    signal
  );
}

export async function getOpenRouterLimits(
  apiKey: string,
  signal?: AbortSignal
): Promise<OpenRouterLimits> {
  const response = await requestOpenRouter<KeyInfoResponse>(
    KEY_URL,
    apiKey,
    { method: 'GET' },
    signal
  );
  const data = response.data ?? {};
  const free = data.free_model_daily_requests;
  const used = readNumber(free?.used);
  const limit = readNumber(free?.limit);
  const remaining = readNumber(free?.remaining);

  return {
    freeDaily:
      used !== null && limit !== null && remaining !== null
        ? { used, limit, remaining }
        : null,
    isFreeTier: data.is_free_tier === true,
    limitRemaining: readNumber(data.limit_remaining),
    effectiveBudgetRemaining: readNumber(data.effective_budget?.remaining_usd),
    usage: readNumber(data.usage) ?? 0,
    usageDaily: readNumber(data.usage_daily) ?? 0,
  };
}

export function formatClock(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

async function requestOpenRouter<T>(
  url: string,
  apiKey: string,
  options: RequestOptions,
  signal?: AbortSignal
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
  };

  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, { ...options, headers, signal });

  if (!response.ok) {
    throw new OpenRouterRequestError(await describeHttpError(response), response.status);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new OpenRouterRequestError('OpenRouter returned an unexpected response.');
  }
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function describeHttpError(response: Response): Promise<string> {
  const message = await readErrorMessage(response);

  switch (response.status) {
    case 401:
      return 'OpenRouter rejected the API key. Check it in Settings.';
    case 402:
      return 'Your OpenRouter account needs credits for this request.';
    case 403:
      return 'This OpenRouter key cannot use the selected model.';
    case 404:
      return message || 'This model cannot serve the reader request. Pick another model.';
    case 429: {
      const remaining = readRateLimitNumber(response.headers.get('X-RateLimit-Remaining'));
      const resetAt = readRateLimitReset(response);
      const parts = ['OpenRouter is rate-limiting requests.'];

      if (remaining !== null) {
        parts.push(`${remaining} left for this limit.`);
      }

      if (resetAt !== null) {
        parts.push(`Try again after ${formatClock(resetAt)}.`);
      }

      if (parts.length === 1) {
        parts.push('Try again later.');
      }

      return parts.join(' ');
    }
    default:
      if (response.status >= 500) {
        return 'OpenRouter is having trouble. Try again shortly.';
      }

      return message || `OpenRouter request failed (${response.status}).`;
  }
}

function readRateLimitNumber(value: string | null): number | null {
  if (value === null) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function readRateLimitReset(response: Response): number | null {
  const reset = response.headers.get('X-RateLimit-Reset');

  if (reset) {
    const value = Number(reset);

    if (Number.isFinite(value)) {
      return value;
    }
  }

  const retryAfter = response.headers.get('Retry-After');

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds)) {
      return Date.now() + seconds * 1000;
    }

    const date = Date.parse(retryAfter);

    if (Number.isFinite(date)) {
      return date;
    }
  }

  return null;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message?.trim() ?? '';
  } catch {
    return '';
  }
}
