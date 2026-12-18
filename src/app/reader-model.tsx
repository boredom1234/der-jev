import { ModelPickerScreen } from '@/components/ModelPickerScreen';
import { DEFAULT_READER_MODEL } from '@/lib/reader';
import { getReaderModel, resetReaderModel, saveReaderModel } from '@/lib/reader-model';

export default function ReaderModelScreen() {
  return (
    <ModelPickerScreen
      kind="reader"
      title="Reader model"
      kindLabel="reader"
      defaultModel={DEFAULT_READER_MODEL}
      getModel={getReaderModel}
      saveModel={saveReaderModel}
      resetModel={resetReaderModel}
    />
  );
}
