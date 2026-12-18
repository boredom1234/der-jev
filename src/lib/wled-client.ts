import {
  WLED_TRANSITION,
  buildWledState,
  getWledSettings,
  normalizeWledHost,
  readPositiveInt,
  type WledInfo,
  type WledState,
} from '@/lib/wled';

const WLED_REQUEST_TIMEOUT_MS = 4000;
const WLED_HOLD_MS = 3500;
const WLED_RETRY_DELAY_MS = 250;
const WLED_MAX_ATTEMPTS = 2;
const WLED_SLOW_WARNING_MS = 1500;
const WLED_NO_KEEPALIVE_HEADERS = { Connection: 'close' };

type WledOffState = {
  on: false;
  tt: number;
};

type WledResponse = {
  error?: unknown;
};

type WledSiResponse = {
  info?: WledInfo;
  state?: {
    seg?: unknown;
  };
};

type WledStage = 'info' | 'state' | 'off';

type CachedWledInfo = {
  host: string;
  info: WledInfo;
  segmentCount: number;
};

let cachedInfo: CachedWledInfo | null = null;
let offTimer: ReturnType<typeof setTimeout> | null = null;
let requestSequence = 0;
let activeController: AbortController | null = null;

export async function syncAnswerColors(labels: string): Promise<void> {
  if (!labels) {
    return;
  }

  const settings = await getWledSettings();
  const host = normalizeWledHost(settings.host);

  if (!settings.enabled || !host) {
    return;
  }

  requestSequence += 1;
  const sequence = requestSequence;
  clearOffTimer();
  activeController?.abort();

  await runWithRetry(sequence, async (signal, setStage) => {
    setStage('info');
    const device = await getWledInfo(host, signal);
    const state = buildWledState(
      labels,
      device.info,
      settings.brightness,
      device.segmentCount
    );

    if (!state) {
      return;
    }

    setStage('state');
    await postWledState(host, state, signal);

    if (cachedInfo?.host === host) {
      cachedInfo = { ...cachedInfo, segmentCount: countActiveSegments(state) };
    }
  });

  if (sequence === requestSequence) {
    scheduleWledOff(host, sequence);
  }
}

async function runWithRetry(
  sequence: number,
  request: (signal: AbortSignal, setStage: (stage: WledStage) => void) => Promise<void>
): Promise<boolean> {
  for (let attempt = 1; attempt <= WLED_MAX_ATTEMPTS; attempt += 1) {
    if (sequence !== requestSequence) {
      return false;
    }

    const startedAt = performance.now();
    let stage: WledStage = 'info';
    let timedOut = false;
    const controller = new AbortController();
    activeController = controller;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, WLED_REQUEST_TIMEOUT_MS);

    try {
      await request(controller.signal, (nextStage) => {
        stage = nextStage;
      });

      const elapsed = Math.round(performance.now() - startedAt);

      if (elapsed > WLED_SLOW_WARNING_MS) {
        console.warn(`WLED ${stage} request was slow (${elapsed}ms)`);
      }

      return true;
    } catch (error) {
      cachedInfo = null;

      if (sequence !== requestSequence) {
        return false;
      }

      const elapsed = Math.round(performance.now() - startedAt);
      const detail = timedOut
        ? 'timed out'
        : error instanceof Error
          ? error.message
          : 'failed';
      console.warn(
        `WLED ${stage} request ${detail} (attempt ${attempt}/${WLED_MAX_ATTEMPTS}, ${elapsed}ms)`
      );

      if (attempt === WLED_MAX_ATTEMPTS) {
        return false;
      }

      await sleep(WLED_RETRY_DELAY_MS);
    } finally {
      clearTimeout(timeout);

      if (activeController === controller) {
        activeController = null;
      }
    }
  }

  return false;
}

async function getWledInfo(host: string, signal: AbortSignal): Promise<CachedWledInfo> {
  if (cachedInfo?.host === host) {
    return cachedInfo;
  }

  const response = await fetch(`http://${host}/json/si`, {
    headers: WLED_NO_KEEPALIVE_HEADERS,
    signal,
  });

  if (!response.ok) {
    throw new Error(`WLED info request failed (${response.status})`);
  }

  const body = (await response.json()) as WledSiResponse;

  if (!body.info || typeof body.info !== 'object') {
    throw new Error('WLED returned an unexpected info response.');
  }

  const segments = body.state?.seg;
  const segmentCount = Array.isArray(segments)
    ? readSegmentCount(segments)
    : (readPositiveInt(body.info.leds?.maxseg) ?? 0);
  const cached = { host, info: body.info, segmentCount };
  cachedInfo = cached;
  return cached;
}

async function postWledState(
  host: string,
  state: WledState | WledOffState,
  signal: AbortSignal
): Promise<void> {
  const response = await fetch(`http://${host}/json/state`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...WLED_NO_KEEPALIVE_HEADERS,
    },
    body: JSON.stringify(state),
    signal,
  });

  if (!response.ok) {
    throw new Error(`WLED state request failed (${response.status})`);
  }

  const error = await readWledError(response);

  if (error !== null) {
    throw new Error(`WLED rejected the update (${String(error)})`);
  }
}

async function readWledError(response: Response): Promise<unknown> {
  try {
    const body = (await response.json()) as WledResponse;
    return body?.error ?? null;
  } catch {
    return null;
  }
}

function scheduleWledOff(host: string, sequence: number): void {
  clearOffTimer();
  offTimer = setTimeout(() => {
    offTimer = null;

    if (sequence === requestSequence) {
      void runWithRetry(sequence, (signal, setStage) => {
        setStage('off');
        return postWledState(host, { on: false, tt: WLED_TRANSITION }, signal);
      });
    }
  }, WLED_HOLD_MS);
}

function clearOffTimer(): void {
  if (offTimer) {
    clearTimeout(offTimer);
    offTimer = null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function countActiveSegments(state: WledState): number {
  return state.seg.filter((segment) => segment.stop > 0).length;
}

function readSegmentCount(segments: unknown[]): number {
  let maxId = -1;

  segments.forEach((segment, index) => {
    const id =
      segment &&
      typeof segment === 'object' &&
      'id' in segment &&
      typeof (segment as { id?: unknown }).id === 'number' &&
      Number.isInteger((segment as { id: number }).id) &&
      (segment as { id: number }).id >= 0
        ? (segment as { id: number }).id
        : index;

    maxId = Math.max(maxId, id);
  });

  return maxId + 1;
}
