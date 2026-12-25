export const EARBUD_REMOTE_ACTIONS = ['play-pause', 'next', 'previous'] as const;

export type EarbudRemoteAction = (typeof EARBUD_REMOTE_ACTIONS)[number];

export const DEFAULT_EARBUD_REMOTE_ACTION: EarbudRemoteAction = 'play-pause';

const ACTION_LABELS: Record<EarbudRemoteAction, string> = {
  'play-pause': 'Play/Pause',
  next: 'Next track',
  previous: 'Previous track',
};

export function isEarbudRemoteAction(value: unknown): value is EarbudRemoteAction {
  return typeof value === 'string' && EARBUD_REMOTE_ACTIONS.some((action) => action === value);
}

export function normalizeEarbudRemoteAction(value: string | null): EarbudRemoteAction {
  return isEarbudRemoteAction(value) ? value : DEFAULT_EARBUD_REMOTE_ACTION;
}

export function getEarbudRemoteActionLabel(action: EarbudRemoteAction): string {
  return ACTION_LABELS[action];
}
