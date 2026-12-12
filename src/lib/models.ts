import { OpenRouterRequestError } from '@/lib/openrouter';

export type ReaderModelSort = 'free' | 'fastest' | 'cheapest';

export type ReaderModelOption = {
  id: string;
  name: string;
  contextLength: number;
  promptPrice: number;
  completionPrice: number;
  isFree: boolean;
};

export type ReaderModelPage = {
  models: ReaderModelOption[];
  nextOffset: number;
  hasMore: boolean;
};

export const READER_MODEL_PAGE_SIZE = 60;

const MODELS_URL = 'https://openrouter.ai/api/v1/models';

const SORT_PARAMS: Record<ReaderModelSort, string> = {
  free: 'throughput-high-to-low',
  fastest: 'latency-low-to-high',
  cheapest: 'pricing-low-to-high',
};

type RawModel = {
  id?: unknown;
  name?: unknown;
  context_length?: unknown;
  pricing?: { prompt?: unknown; completion?: unknown } | null;
  architecture?: { output_modalities?: unknown } | null;
};

type ModelsResponse = {
  data?: unknown;
  total_count?: unknown;
};

export async function fetchReaderModels(input: {
  query: string;
  sort: ReaderModelSort;
  offset: number;
  signal: AbortSignal;
}): Promise<ReaderModelPage> {
  const response = await fetch(buildModelsUrl(input), { signal: input.signal });

  if (!response.ok) {
    const message =
      response.status === 429
        ? 'OpenRouter is rate-limiting the model list. Try again shortly.'
        : 'Could not load the model list. Try again.';
    throw new OpenRouterRequestError(message, response.status);
  }

  let body: ModelsResponse;

  try {
    body = (await response.json()) as ModelsResponse;
  } catch {
    throw new OpenRouterRequestError('OpenRouter returned an unexpected model list.');
  }

  const rows = Array.isArray(body.data) ? body.data : [];
  const models = rows
    .map(toReaderModel)
    .filter((model): model is ReaderModelOption => model !== null);
  const totalCount = typeof body.total_count === 'number' ? body.total_count : null;
  const nextOffset = input.offset + READER_MODEL_PAGE_SIZE;

  return {
    models,
    nextOffset,
    hasMore:
      totalCount === null
        ? rows.length >= READER_MODEL_PAGE_SIZE
        : nextOffset < totalCount,
  };
}

function buildModelsUrl(input: { query: string; sort: ReaderModelSort; offset: number }): string {
  const params = new URLSearchParams({
    supported_parameters: 'structured_outputs',
    endpoints: '/api/v1/chat/completions',
    output_modalities: 'text',
    sort: SORT_PARAMS[input.sort],
    limit: String(READER_MODEL_PAGE_SIZE),
    offset: String(input.offset),
  });

  if (input.sort === 'free') {
    params.set('max_price', '0');
  }

  const query = input.query.trim();

  if (query) {
    params.set('q', query);
  }

  return `${MODELS_URL}?${params.toString()}`;
}

function toReaderModel(raw: unknown): ReaderModelOption | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const model = raw as RawModel;
  const outputs = model.architecture?.output_modalities;

  // Music and other mixed-output models also report "text" as an output.
  if (!Array.isArray(outputs) || outputs.length === 0) {
    return null;
  }

  if (!outputs.every((output) => output === 'text')) {
    return null;
  }

  if (typeof model.id !== 'string' || !model.id) {
    return null;
  }

  const promptPrice = readPrice(model.pricing?.prompt);
  const completionPrice = readPrice(model.pricing?.completion);

  return {
    id: model.id,
    name: typeof model.name === 'string' && model.name ? model.name : model.id,
    contextLength: typeof model.context_length === 'number' ? model.context_length : 0,
    promptPrice,
    completionPrice,
    isFree: promptPrice === 0 && completionPrice === 0,
  };
}

function readPrice(value: unknown): number {
  const price = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isFinite(price) && price > 0 ? price : 0;
}
