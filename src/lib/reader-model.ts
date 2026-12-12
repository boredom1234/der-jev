import * as SecureStore from 'expo-secure-store';
import { DEFAULT_READER_MODEL } from '@/lib/reader';

const READER_MODEL_KEY = 'reader_model';

export async function getReaderModel(): Promise<string> {
  try {
    const value = await SecureStore.getItemAsync(READER_MODEL_KEY);
    return value?.trim() || DEFAULT_READER_MODEL;
  } catch {
    return DEFAULT_READER_MODEL;
  }
}

export async function saveReaderModel(modelId: string): Promise<void> {
  await SecureStore.setItemAsync(READER_MODEL_KEY, modelId.trim());
}

export async function resetReaderModel(): Promise<void> {
  await SecureStore.deleteItemAsync(READER_MODEL_KEY);
}
