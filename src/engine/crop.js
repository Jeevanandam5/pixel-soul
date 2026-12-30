import { clamp } from './timeline.js';

export const RATIOS = [
  { id: '9:16', value: 9 / 16, name: 'Story', export: [1080, 1920] },
  { id: '1:1', value: 1, name: 'Square', export: [1080, 1080] },
  { id: '16:9', value: 16 / 9, name: 'Wide', export: [1920, 1080] },
];
export const MAX_ZOOM = 5;

export const ratioOf = (id) => RATIOS.find((r) => r.id === id) ?? RATIOS[0];

/** Crop rectangle in photo pixels for a view {x, y, zoom}, kept inside the photo. */
export function cropRect(photo, ratioId, view) {
  const aspect = ratioOf(ratioId).value;
  const fullW = Math.min(photo.width, photo.height * aspect);
  const w = fullW / clamp(view.zoom, 1, MAX_ZOOM);
  const h = w / aspect;
  return {
    x: clamp(view.x - w / 2, 0, photo.width - w),
    y: clamp(view.y - h / 2, 0, photo.height - h),
    w,
    h,
  };
}

export const centreView = (photo) => ({ x: photo.width / 2, y: photo.height * 0.46, zoom: 1 });

/** Keeps the marked face well placed when the ratio changes after marking. */
export function viewForRatio(photo, ratioId, view, marks) {
  if (!marks?.faceCentre) return view;
  const { h } = cropRect(photo, ratioId, view);
  return { ...view, x: marks.faceCentre.x, y: marks.faceCentre.y - h * 0.04 };
}
