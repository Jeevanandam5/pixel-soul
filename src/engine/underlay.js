// A soft copy of the real photo, shown through the characters so the person
// stays recognisable. It follows the theme, the background fade and the blink.

const MAX_WIDTH = 900;

const canvasOf = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
};

/** One pixel per cell, so stretching it gives soft edges. */
function cellImage(cells, paint) {
  const image = new ImageData(cells.cols, cells.rows);
  paint(image.data);
  const canvas = canvasOf(cells.cols, cells.rows);
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}

/** Skin painted over both eyes, with the darker lash line of a closed lid. */
const closedLids = (cells) => cellImage(cells, (px) => {
  for (const eye of cells.eyes) {
    eye.index.forEach((i, k) => {
      const [r, g, b] = [eye.rgb[k * 3], eye.rgb[k * 3 + 1], eye.rgb[k * 3 + 2]];
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255 || 1;
      const shade = Math.min(1.1, Math.max(0.35, eye.tone[k] / lum));
      px.set([r * shade, g * shade, b * shade, 255], i * 4);
    });
  }
});

/**
 * @param tint colour map of the theme, or null to keep the photo's own colours
 * @param closed draw the eyes shut
 */
export function createUnderlay(cells, tint, closed = false) {
  const { photo, crop, cols, rows, keep } = cells;
  const w = Math.max(cols, Math.round(Math.min(MAX_WIDTH, crop.w)));
  const h = Math.round((w * crop.h) / crop.w);
  const canvas = canvasOf(w, h);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  if (closed) ctx.drawImage(closedLids(cells), 0, 0, w, h);

  if (tint) {
    ctx.globalCompositeOperation = 'saturation'; // grey first, then the theme
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(tint, 0, 0, w, h);
  }
  // Fade the background exactly as much as the characters are faded.
  ctx.globalCompositeOperation = 'multiply';
  const mask = cellImage(cells, (px) => {
    for (let i = 0; i < cells.count; i++) px.set([keep[i] * 255, keep[i] * 255, keep[i] * 255, 255], i * 4);
  });
  ctx.drawImage(mask, 0, 0, cols, rows, 0, 0, w, h);
  return canvas;
}
