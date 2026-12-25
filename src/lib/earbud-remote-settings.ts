import * as SecureStore from 'expo-secure-store';
import {
  DEFAULT_EARBUD_REMOTE_ACTION,
  normalizeEarbudRemoteAction,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';

const EARBUD_REMOTE_ENABLED_KEY = 'earbud_remote_enabled';
const EARBUD_REMOTE_ACTION_KEY = 'earbud_remote_action';

export type EarbudRemoteSettings = {
  enabled: boolean;
  action: EarbudRemoteAction;
};

export async function getEarbudRemoteSettings(): Promise<EarbudRemoteSettings> {
  try {
    const [enabled, action] = await Promise.all([
      SecureStore.getItemAsync(EARBUD_REMOTE_ENABLED_KEY),
      SecureStore.getItemAsync(EARBUD_REMOTE_ACTION_KEY),
    ]);

    return {
      enabled: enabled === 'true',
      action: normalizeEarbudRemoteAction(action),
    };
  } catch {
    return {
      enabled: false,
      action: DEFAULT_EARBUD_REMOTE_ACTION,
    };
  }
}

export async function saveEarbudRemoteEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(EARBUD_REMOTE_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function saveEarbudRemoteAction(action: EarbudRemoteAction): Promise<void> {
  await SecureStore.setItemAsync(EARBUD_REMOTE_ACTION_KEY, action);
}
