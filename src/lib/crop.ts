export type CropOrigin = 'camera' | 'gallery';

export type CropSource = {
  uri: string;
  width: number;
  height: number;
  origin: CropOrigin;
};

export type NormalizedCropRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ImageCropRect = {
  originX: number;
  originY: number;
  width: number;
  height: number;
};

export type CropCorner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export const FULL_CROP: NormalizedCropRect = { x: 0, y: 0, width: 1, height: 1 };

export function containImageRect(
  containerWidth: number,
  containerHeight: number,
  imageWidth: number,
  imageHeight: number
): NormalizedCropRect {
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;

  return {
    x: (containerWidth - width) / 2,
    y: (containerHeight - height) / 2,
    width,
    height,
  };
}

export function moveCrop(
  rect: NormalizedCropRect,
  dx: number,
  dy: number
): NormalizedCropRect {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, 1 - rect.width),
    y: clamp(rect.y + dy, 0, 1 - rect.height),
  };
}

export function resizeCrop(
  rect: NormalizedCropRect,
  corner: CropCorner,
  dx: number,
  dy: number,
  minWidth: number,
  minHeight: number
): NormalizedCropRect {
  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;

  if (corner === 'topLeft' || corner === 'bottomLeft') {
    left = clamp(left + dx, 0, right - minWidth);
  } else {
    right = clamp(right + dx, left + minWidth, 1);
  }

  if (corner === 'topLeft' || corner === 'topRight') {
    top = clamp(top + dy, 0, bottom - minHeight);
  } else {
    bottom = clamp(bottom + dy, top + minHeight, 1);
  }

  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function toImageCrop(
  rect: NormalizedCropRect,
  width: number,
  height: number
): ImageCropRect {
  const originX = clamp(Math.round(rect.x * width), 0, width - 1);
  const originY = clamp(Math.round(rect.y * height), 0, height - 1);
  const cropWidth = clamp(Math.round(rect.width * width), 1, width - originX);
  const cropHeight = clamp(Math.round(rect.height * height), 1, height - originY);

  return { originX, originY, width: cropWidth, height: cropHeight };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
