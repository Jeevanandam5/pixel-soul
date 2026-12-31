// Rebuilds the admin's form from the gift already in the database, for a
// browser that has no draft of its own (another device, address or a cleared one).
import { centreView, RATIOS } from './crop.js';
import { QUESTIONS } from './lock.js';

async function get(path, headers) {
  const res = await fetch(`${import.meta.env.BASE_URL}api/${path}`, { headers, cache: 'no-cache' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Could not load your published gift. Check the connection and try again.');
  return res;
}

/** The exact moment, written the way a date and time field wants it. */
const localTime = (iso) => {
  if (!iso) return '';
  const at = new Date(iso);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/**
 * @param have the published version this browser's draft already came from
 * @returns the parts of a draft, or null when there is nothing newer to load
 */
export async function publishedDraft(authorization, have) {
  const answer = await get('draft', { authorization });
  if (!answer) return null;
  const gift = await answer.json();
  if (gift.version === have) return null;
  const v = encodeURIComponent(gift.version);
  const [photoBlob, song] = await Promise.all(['photo.jpg', gift.song].map(async (name) => {
    const file = await get(`files/${name}?v=${v}`);
    if (!file) throw new Error('A file of the published gift is missing.');
    return file.blob();
  }));
  const photo = await createImageBitmap(photoBlob);
  // The published photo is already cropped, so the nearest shape keeps all of it.
  const gap = (r) => Math.abs(r.value - photo.width / photo.height);
  const ratio = [...RATIOS].sort((a, b) => gap(a) - gap(b))[0].id;
  const { lock } = gift;
  return {
    base: gift.version,
    photo,
    photoBlob,
    ratio,
    view: centreView(photo),
    marks: gift.marks,
    song: new File([song], gift.song, { type: song.type }),
    start: gift.start ?? 0,
    name: gift.name,
    nameVariants: gift.nameVariants ?? '',
    letter: gift.letter ?? '',
    message: gift.message,
    text: gift.text ?? {},
    pictures: gift.pictures ?? {},
    extras: gift.extras ?? [],
    openAt: localTime(gift.openAt),
    password: lock?.password ?? '',
    quiz: Array.from({ length: QUESTIONS }, (_, i) => lock?.questions?.[i] ?? { q: '', a: '' }),
    theme: gift.theme ?? 'original',
    likeness: gift.likeness ?? 0.45,
  };
}
