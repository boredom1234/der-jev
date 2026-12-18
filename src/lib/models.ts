import { OpenRouterRequestError } from '@/lib/openrouter';

export type ModelKind = 'reader' | 'decider';

export type ModelSort = 'free' | 'fastest' | 'cheapest';

export type ModelOption = {
  id: string;
  name: string;
  contextLength: number;
  promptPrice: number;
  completionPrice: number;
  isFree: boolean;
};

export type ModelPage = {
  models: ModelOption[];
  nextOffset: number;
  hasMore: boolean;
};

export const MODEL_PAGE_SIZE = 60;

const MODELS_URL = 'https://openrouter.ai/api/v1/models';

const SORT_PARAMS: Record<ModelSort, string> = {
  free: 'throughput-high-to-low',
  fastest: 'latency-low-to-high',
  cheapest: 'pricing-low-to-high',
};

const MODEL_FILTERS: Record<ModelKind, { params: Record<string, string>; output: string }> = {
  reader: {
    params: {
      supported_parameters: 'structured_outputs',
      endpoints: '/api/v1/chat/completions',
      output_modalities: 'text',
    },
    output: 'text',
  },
  decider: {
    params: {
      endpoints: '/api/v1/decisions',
      output_modalities: 'decisions',
    },
    output: 'decisions',
  },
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

export async function fetchModels(
  kind: ModelKind,
  input: {
    query: string;
    sort: ModelSort;
    offset: number;
    signal: AbortSignal;
  }
): Promise<ModelPage> {
  const response = await fetch(buildModelsUrl(kind, input), { signal: input.signal });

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
    .map((raw) => toModel(raw, kind))
    .filter((model): model is ModelOption => model !== null);
  const totalCount = typeof body.total_count === 'number' ? body.total_count : null;
  const nextOffset = input.offset + MODEL_PAGE_SIZE;

  return {
    models,
    nextOffset,
    hasMore:
      totalCount === null
        ? rows.length >= MODEL_PAGE_SIZE
        : nextOffset < totalCount,
  };
}

function buildModelsUrl(
  kind: ModelKind,
  input: { query: string; sort: ModelSort; offset: number }
): string {
  const params = new URLSearchParams({
    ...MODEL_FILTERS[kind].params,
    sort: SORT_PARAMS[input.sort],
    limit: String(MODEL_PAGE_SIZE),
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

function toModel(raw: unknown, kind: ModelKind): ModelOption | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const model = raw as RawModel;
  const outputs = model.architecture?.output_modalities;

  if (!Array.isArray(outputs) || outputs.length === 0) {
    return null;
  }

  if (!outputs.every((output) => output === MODEL_FILTERS[kind].output)) {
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
