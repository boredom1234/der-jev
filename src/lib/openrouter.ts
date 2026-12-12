export class OpenRouterRequestError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'OpenRouterRequestError';
    this.status = status;
  }
}

export async function postOpenRouter<T>(
  url: string,
  apiKey: string,
  body: unknown,
  signal: AbortSignal
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new OpenRouterRequestError(await describeHttpError(response), response.status);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new OpenRouterRequestError('OpenRouter returned an unexpected response.');
  }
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
      return 'The selected OpenRouter model is not available.';
    case 429:
      return 'OpenRouter is rate-limiting requests. Try again later.';
    default:
      if (response.status >= 500) {
        return 'OpenRouter is having trouble. Try again shortly.';
      }

      return message || `OpenRouter request failed (${response.status}).`;
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message?.trim() ?? '';
  } catch {
    return '';
  }
}
