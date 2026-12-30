// The admin's own pictures for the things caught in the game. They are shrunk
// and travel inside the gift itself.

export const SLOTS = [
  ['bts-rm', 'RM'], ['bts-jin', 'Jin'], ['bts-suga', 'SUGA'], ['bts-jhope', 'j-hope'],
  ['bts-jimin', 'Jimin'], ['bts-v', 'V'], ['bts-jungkook', 'Jung Kook'],
  ['vodka', 'Vodka'], ['rum', 'Rum'], ['gin', 'Gin'], ['tequila', 'Tequila'], ['wine', 'Wine'],
  ['heart', 'Love'], ['star', 'Star'], ['card', 'AMEX'],
].map(([id, label]) => ({ id, label, person: id.startsWith('bts-') }));

export const MAX_EXTRAS = 6; // pictures the admin can add

const MAX_CHARS = 120_000; // for one stored picture

/** Fits the file into a small image, keeping a see-through background. */
export async function readPicture(file, { person }) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPG, PNG or WebP picture.');
  const photo = await createImageBitmap(file);
  // People fill a circle, so take a square, a little high up where faces are.
  const side = Math.min(photo.width, photo.height);
  const from = person
    ? { x: (photo.width - side) / 2, y: (photo.height - side) * 0.2, w: side, h: side }
    : { x: 0, y: 0, w: photo.width, h: photo.height };
  for (let max = 360; max >= 160; max -= 50) {
    const scale = Math.min(1, max / Math.max(from.w, from.h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(from.w * scale);
    canvas.height = Math.round(from.h * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, from.x, from.y, from.w, from.h, 0, 0, canvas.width, canvas.height);
    let url = canvas.toDataURL('image/webp', 0.86);
    // Browsers that can't write WebP answer with a PNG; use JPEG when nothing is see-through.
    if (!url.startsWith('data:image/webp') && !isCutout(canvas)) url = canvas.toDataURL('image/jpeg', 0.86);
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error('That picture is too detailed. Try another one.');
}

/** Is the corner see-through, as in a PNG of a bottle without background? */
export function isCutout(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, 1, 1, 0, 0, 1, 1);
  return ctx.getImageData(0, 0, 1, 1).data[3] < 40;
}

/** @returns {Promise<Object<string, HTMLImageElement>>} the ones that open */
export async function loadPictures(pictures = {}) {
  const loaded = await Promise.all(Object.entries(pictures).map(async ([id, src]) => {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(src)) return null;
    const image = new Image();
    image.src = src;
    return image.decode().then(() => [id, image], () => null);
  }));
  return Object.fromEntries(loaded.filter(Boolean));
}
