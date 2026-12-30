import { useCallback, useState } from 'react';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MIN_SIDE = 200;
const MAX_SIDE = 2400; // plenty for the grid, light enough for phones

/** Decodes with the photo's EXIF rotation applied. */
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older Safari: <img> applies the rotation by itself.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function readPhoto(file) {
  if (/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
    throw new Error('HEIC photos aren’t supported. Export it as JPG and try again.');
  }
  if (!TYPES.includes(file.type)) {
    throw new Error('That file isn’t a JPG, PNG or WebP photo.');
  }
  let image;
  try {
    image = await decode(file);
  } catch {
    throw new Error('This photo couldn’t be opened. The file may be damaged.');
  }
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  if (Math.min(w, h) < MIN_SIDE) {
    image.close?.();
    throw new Error(`This photo is only ${w} × ${h} pixels. Choose one that is at least ${MIN_SIDE} pixels on each side.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return canvas;
}

/** Validates and decodes a chosen file, then hands the photo to `onPhoto`. */
export function useImageUpload(onPhoto) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      onPhoto(await readPhoto(file));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [onPhoto]);

  return { load, error, loading };
}
