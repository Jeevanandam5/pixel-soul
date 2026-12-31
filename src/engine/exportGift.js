// Turns the admin's draft into the three files of a gift.
import { cropRect } from './crop.js';
import { QUESTIONS } from './lock.js';
import { cleanWords } from './words.js';

const MAX_SIDE = 1600;

export const toJpeg = (canvas, quality = 0.9) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be saved.'))),
      'image/jpeg', quality,
    );
  });

export const songName = (file) => `song.${file.name.toLowerCase().endsWith('.m4a') ? 'm4a' : 'mp3'}`;

export const marksFit = (marks, crop) => ['leftEye', 'rightEye', 'faceCentre'].every((key) => {
  const p = marks?.[key];
  return p && p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h;
});

const quizOf = (draft) => Array.from({ length: QUESTIONS }, (_, i) => ({
  q: (draft.quiz?.[i]?.q ?? '').trim(),
  a: (draft.quiz?.[i]?.a ?? '').trim(),
}));

function lockOf(draft) {
  const password = (draft.password ?? '').trim();
  return password ? { password, questions: quizOf(draft).filter((item) => item.q) } : null;
}

/** Says what is still missing, or '' when the gift is complete. */
export function missing(draft) {
  if (!draft.photo) return 'Add a photo.';
  if (!marksFit(draft.marks, cropRect(draft.photo, draft.ratio, draft.view))) return 'Mark the eyes and face.';
  if (!draft.song) return 'Add a song.';
  if (!draft.name.trim()) return 'Enter your friend’s name.';
  if (!draft.message.trim()) return 'Write your final message.';
  const asked = quizOf(draft).filter((item) => item.q || item.a);
  if (asked.length && !draft.password?.trim()) return 'Add the password, or clear the questions.';
  if (asked.length && (asked.length < QUESTIONS || !asked.every((item) => item.q))) {
    return 'Write all three questions, or leave all of them empty.';
  }
  return '';
}

/** The cropped part of the photo on its own canvas, with the marks moved to match. */
export function cropPhoto(draft) {
  const crop = cropRect(draft.photo, draft.ratio, draft.view);
  const scale = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(crop.w * scale);
  canvas.height = Math.round(crop.h * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(draft.photo, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);

  const move = (p) => ({ x: Math.round((p.x - crop.x) * scale), y: Math.round((p.y - crop.y) * scale) });
  const { marks } = draft;
  return {
    canvas,
    marks: {
      leftEye: move(marks.leftEye),
      rightEye: move(marks.rightEye),
      faceCentre: move(marks.faceCentre),
      faceRadius: Math.round(marks.faceRadius * scale),
    },
  };
}

/** Only the cropped part of the photo is published, without its camera data. */
export async function buildGift(draft) {
  const { canvas, marks } = cropPhoto(draft);
  const gift = {
    name: draft.name.trim(),
    message: draft.message.trim(),
    letter: (draft.letter ?? '').trim(),
    text: cleanWords(draft.text),
    pictures: draft.pictures ?? {},
    extras: draft.extras ?? [],
    lock: lockOf(draft),
    // The admin's local time, stored as one exact moment.
    openAt: draft.openAt ? new Date(draft.openAt).toISOString() : '',
    nameVariants: (draft.nameVariants ?? '').trim(),
    song: songName(draft.song),
    start: draft.start,
    theme: draft.theme,
    likeness: draft.likeness,
    marks,
    version: Date.now().toString(36),
  };
  return { gift, photo: await toJpeg(canvas), song: draft.song };
}
