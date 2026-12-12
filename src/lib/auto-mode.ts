import * as SecureStore from 'expo-secure-store';

const AUTO_MODE_KEY = 'auto_mode';

export async function getAutoMode(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(AUTO_MODE_KEY)) === 'true';
  } catch {
    return false;
  }
}

export async function saveAutoMode(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(AUTO_MODE_KEY, enabled ? 'true' : 'false');
}
