import * as SecureStore from 'expo-secure-store';

const API_KEY_NAME = 'openrouter_api_key';

export async function getApiKey(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(API_KEY_NAME);
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function saveApiKey(value: string): Promise<void> {
  await SecureStore.setItemAsync(API_KEY_NAME, value.trim());
}

export async function removeApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(API_KEY_NAME);
}
