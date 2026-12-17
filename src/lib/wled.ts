import * as SecureStore from 'expo-secure-store';
import type { AnswerOutcome } from '@/lib/mcq';

export const DEFAULT_WLED_HOST = '192.168.1.3';
export const DEFAULT_WLED_BRIGHTNESS = 25;

const WLED_ENABLED_KEY = 'wled_enabled';
const WLED_HOST_KEY = 'wled_host';
const WLED_BRIGHTNESS_KEY = 'wled_brightness';
const WLED_TRANSITION = 3;
const WLED_REQUEST_TIMEOUT_MS = 4000;
const WLED_HOLD_MS = 3500;
const WLED_RETRY_DELAY_MS = 250;
const WLED_MAX_ATTEMPTS = 2;
const HOST_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::(\d{1,5}))?$/;

type ColorKey = 'A' | 'B' | 'C' | 'D' | 'E';
type Rgb = readonly [number, number, number];

const COLORS: Record<ColorKey, Rgb> = {
  A: [255, 0, 0],
  B: [0, 255, 0],
  C: [0, 0, 255],
  D: [255, 255, 0],
  E: [255, 0, 255],
};

const COLOR_ALIASES: Record<string, ColorKey> = {
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
  '5': 'E',
};

export type WledSettings = {
  enabled: boolean;
  host: string;
  brightness: number;
};

type WledInfo = {
  leds?: {
    count?: unknown;
    maxseg?: unknown;
    matrix?: {
      w?: unknown;
      h?: unknown;
    };
  };
};

type WledSegment = {
  id: number;
  start?: number;
  stop: number;
  startY?: number;
  stopY?: number;
  col?: Rgb[];
  fx?: number;
  on?: boolean;
  bri?: number;
  grp?: number;
  spc?: number;
  of?: number;
  rev?: boolean;
  mi?: boolean;
  mY?: boolean;
  rY?: boolean;
  tp?: boolean;
};

type WledState = {
  on: true;
  bri: number;
  tt: number;
  seg: WledSegment[];
};

type WledOffState = {
  on: false;
  tt: number;
};

type WledResponse = {
  error?: unknown;
};

const BASE_SEGMENT = {
  fx: 0,
  on: true,
  bri: 255,
  grp: 1,
  spc: 0,
  of: 0,
  rev: false,
  mi: false,
};

const MATRIX_SEGMENT = {
  mY: false,
  rY: false,
  tp: false,
};

let cachedInfo: { host: string; info: WledInfo } | null = null;
let offTimer: ReturnType<typeof setTimeout> | null = null;
let requestSequence = 0;
let activeController: AbortController | null = null;

export async function getWledSettings(): Promise<WledSettings> {
  try {
    const enabled = await SecureStore.getItemAsync(WLED_ENABLED_KEY);
    const host = await SecureStore.getItemAsync(WLED_HOST_KEY);
    const brightness = await SecureStore.getItemAsync(WLED_BRIGHTNESS_KEY);

    return {
      enabled: enabled === 'true',
      host: normalizeWledHost(host ?? '') ?? DEFAULT_WLED_HOST,
      brightness: normalizeWledBrightness(brightness) ?? DEFAULT_WLED_BRIGHTNESS,
    };
  } catch {
    return {
      enabled: false,
      host: DEFAULT_WLED_HOST,
      brightness: DEFAULT_WLED_BRIGHTNESS,
    };
  }
}

export async function saveWledEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(WLED_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function saveWledHost(host: string): Promise<void> {
  await SecureStore.setItemAsync(WLED_HOST_KEY, host.trim());
}

export async function saveWledBrightness(brightness: number): Promise<void> {
  await SecureStore.setItemAsync(WLED_BRIGHTNESS_KEY, String(brightness));
}

export function normalizeWledBrightness(value: string | null): number | null {
  if (value === null) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    return null;
  }

  return parsed;
}

export function normalizeWledHost(value: string): string | null {
  const trimmed = value.trim();
  const match = HOST_PATTERN.exec(trimmed);

  if (!match) {
    return null;
  }

  if (match[1] !== undefined) {
    const port = Number(match[1]);

    if (port < 1 || port > 65535) {
      return null;
    }
  }

  return trimmed;
}

export function collectAnswerLabels(items: AnswerOutcome[]): string {
  const labels = new Set<ColorKey>();

  for (const item of items) {
    const label = resolveColorKey(item.answer?.option.label ?? '');

    if (label) {
      labels.add(label);
    }
  }

  return [...labels].sort().join('');
}

export function buildWledState(
  labels: string,
  info: WledInfo,
  brightness: number
): WledState | null {
  const colors = [...new Set(labels)]
    .map(resolveColorKey)
    .filter((label): label is ColorKey => label !== null)
    .sort()
    .map((label) => COLORS[label]);
  const maxSegments = readPositiveInt(info.leds?.maxseg);

  if (colors.length === 0 || maxSegments === null) {
    return null;
  }

  const width = readPositiveInt(info.leds?.matrix?.w);
  const height = readPositiveInt(info.leds?.matrix?.h);
  const count = readPositiveInt(info.leds?.count);

  const segments =
    width !== null && height !== null
      ? buildMatrixSegments(colors, width, height, maxSegments)
      : count !== null
        ? buildStripSegments(colors, count, maxSegments)
        : null;

  if (!segments) {
    return null;
  }

  const bri = Math.min(255, Math.max(1, Math.round((brightness / 100) * 255)));

  return {
    on: true,
    bri,
    tt: WLED_TRANSITION,
    seg: [...segments, ...buildDeletedSegments(segments.length, maxSegments)],
  };
}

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

  await runWithRetry(sequence, async (signal) => {
    const info = await getWledInfo(host, signal);
    const state = buildWledState(labels, info, settings.brightness);

    if (state) {
      await postWledState(host, state, signal);
    }
  });

  if (sequence === requestSequence) {
    scheduleWledOff(host, sequence);
  }
}

async function runWithRetry(
  sequence: number,
  request: (signal: AbortSignal) => Promise<void>
): Promise<boolean> {
  for (let attempt = 1; attempt <= WLED_MAX_ATTEMPTS; attempt += 1) {
    if (sequence !== requestSequence) {
      return false;
    }

    const controller = new AbortController();
    activeController = controller;
    const timeout = setTimeout(() => controller.abort(), WLED_REQUEST_TIMEOUT_MS);

    try {
      await request(controller.signal);
      return true;
    } catch (error) {
      cachedInfo = null;

      if (sequence !== requestSequence) {
        return false;
      }

      if (attempt === WLED_MAX_ATTEMPTS) {
        console.warn('WLED request failed', error);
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

async function getWledInfo(host: string, signal: AbortSignal): Promise<WledInfo> {
  if (cachedInfo?.host === host) {
    return cachedInfo.info;
  }

  const response = await fetch(`http://${host}/json/info`, { signal });

  if (!response.ok) {
    throw new Error(`WLED info request failed (${response.status})`);
  }

  const info = (await response.json()) as WledInfo;
  cachedInfo = { host, info };
  return info;
}

async function postWledState(
  host: string,
  state: WledState | WledOffState,
  signal: AbortSignal
): Promise<void> {
  const response = await fetch(`http://${host}/json/state`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
      void runWithRetry(sequence, (signal) =>
        postWledState(host, { on: false, tt: WLED_TRANSITION }, signal)
      );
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

function isColorKey(value: string): value is ColorKey {
  return Object.prototype.hasOwnProperty.call(COLORS, value);
}

function resolveColorKey(value: string): ColorKey | null {
  const label = value.trim().toUpperCase();

  if (isColorKey(label)) {
    return label;
  }

  return COLOR_ALIASES[label] ?? null;
}

function readPositiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function buildMatrixSegments(
  colors: Rgb[],
  width: number,
  height: number,
  maxSegments: number
): WledSegment[] {
  const bandCount = Math.min(colors.length, maxSegments, height);

  return colors.slice(0, bandCount).map((color, index) => ({
    ...BASE_SEGMENT,
    ...MATRIX_SEGMENT,
    id: index,
    start: 0,
    stop: width,
    startY: Math.floor((index * height) / bandCount),
    stopY: Math.floor(((index + 1) * height) / bandCount),
    col: [color],
  }));
}

function buildStripSegments(
  colors: Rgb[],
  count: number,
  maxSegments: number
): WledSegment[] {
  const blockCount = Math.min(colors.length, maxSegments, count);

  return colors.slice(0, blockCount).map((color, index) => ({
    ...BASE_SEGMENT,
    id: index,
    start: Math.floor((index * count) / blockCount),
    stop: Math.floor(((index + 1) * count) / blockCount),
    col: [color],
  }));
}

function buildDeletedSegments(startId: number, maxSegments: number): WledSegment[] {
  const deleted: WledSegment[] = [];

  for (let id = startId; id < maxSegments; id += 1) {
    deleted.push({ id, stop: 0 });
  }

  return deleted;
}
