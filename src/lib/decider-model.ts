import * as SecureStore from 'expo-secure-store';
import { DEFAULT_DECIDER_MODEL } from '@/lib/decider';

const DECIDER_MODEL_KEY = 'decider_model';

export async function getDeciderModel(): Promise<string> {
  try {
    const value = await SecureStore.getItemAsync(DECIDER_MODEL_KEY);
    return value?.trim() || DEFAULT_DECIDER_MODEL;
  } catch {
    return DEFAULT_DECIDER_MODEL;
  }
}

export async function saveDeciderModel(modelId: string): Promise<void> {
  await SecureStore.setItemAsync(DECIDER_MODEL_KEY, modelId.trim());
}

export async function resetDeciderModel(): Promise<void> {
  await SecureStore.deleteItemAsync(DECIDER_MODEL_KEY);
}
