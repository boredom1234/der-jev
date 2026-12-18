import { ModelPickerScreen } from '@/components/ModelPickerScreen';
import { DEFAULT_DECIDER_MODEL } from '@/lib/decider';
import { getDeciderModel, resetDeciderModel, saveDeciderModel } from '@/lib/decider-model';

export default function DeciderModelScreen() {
  return (
    <ModelPickerScreen
      kind="decider"
      title="Decider model"
      kindLabel="decider"
      defaultModel={DEFAULT_DECIDER_MODEL}
      getModel={getDeciderModel}
      saveModel={saveDeciderModel}
      resetModel={resetDeciderModel}
    />
  );
}
