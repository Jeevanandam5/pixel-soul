import { processImage } from './processImage.js';
import { tagRegions } from './regions.js';

/** Photo → finished cells. `density` below 1 is used when frames drop. */
export function buildCells({ photo, crop, marks }, settings, density = 1) {
  const tuned = { ...settings, detail: Math.max(40, Math.round(settings.detail * density)) };
  return tagRegions(processImage(photo, crop, tuned), marks);
}
