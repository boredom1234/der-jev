import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImageCropRect } from '@/lib/crop';

const MAX_IMAGE_WIDTH = 2560;

export async function prepareImage(uri: string, width?: number): Promise<string> {
  try {
    const context = ImageManipulator.manipulate(uri);

    if (!width || width > MAX_IMAGE_WIDTH) {
      context.resize({ width: MAX_IMAGE_WIDTH, height: null });
    }

    return await saveJpeg(context);
  } catch (caught) {
    console.warn('Image preparation failed; falling back to the original file', caught);
    return uri;
  }
}

export async function cropAndPrepareImage(uri: string, crop: ImageCropRect): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.crop(crop);

  if (crop.width > MAX_IMAGE_WIDTH) {
    context.resize({ width: MAX_IMAGE_WIDTH, height: null });
  }

  return saveJpeg(context);
}

async function saveJpeg(context: ReturnType<typeof ImageManipulator.manipulate>): Promise<string> {
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.92,
  });

  return saved.uri;
}
