// Where a gift comes from: the database (through /api) on the live site, or
// IndexedDB in preview mode. The admin's working draft also lives in IndexedDB.
import { judge, publicGift } from './lock.js';
import { loadPictures } from './pictures.js';

const DB = 'living-ascii';
const STORE = 'kv';

function request(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const op = run(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export const saveItem = (key, value) => request('readwrite', (s) => s.put(value, key));
export const loadItem = (key) => request('readonly', (s) => s.get(key));

export const SONG_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4' };

const point = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** Returns the manifest if it is usable, otherwise throws. */
function check(gift) {
  const m = gift?.marks;
  if (!m || !point(m.leftEye) || !point(m.rightEye) || !point(m.faceCentre) || !(m.faceRadius > 0)) {
    throw new Error('The gift has no face marks');
  }
  if (!/^song\.(mp3|m4a)$/.test(gift.song)) throw new Error('The gift has no song');
  return gift;
}

async function fetchFile(path, options) {
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`, options);
  // Hosts that fall back to the app's page answer 200 with HTML for a missing file.
  if (!res.ok || res.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`Missing gift file: ${path}`);
  }
  return res;
}

async function decode(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The photo is only needed at the end, so a bad connection gets more tries. */
async function sitePhoto(path, tries = 3) {
  try {
    return await decode(await (await fetchFile(path)).blob());
  } catch (error) {
    if (tries <= 1) throw error;
    await new Promise((done) => setTimeout(done, 1500));
    return sitePhoto(path, tries - 1);
  }
}

/** The server judges the password, so it never has to be sent to the phone. */
async function siteUnlock(attempt) {
  const res = await fetchFile('api/unlock', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(attempt),
  });
  return res.json();
}

/**
 * The published gift from the database. Only its details are waited for: the
 * photo downloads behind the envelope, and the song plays as it arrives.
 */
async function fromSite() {
  const response = await fetchFile('api/gift', { cache: 'no-store' });
  // The server's clock, for the opening time.
  const offset = (Date.parse(response.headers.get('date')) || Date.now()) - Date.now();
  const gift = check(await response.json());
  const v = encodeURIComponent(gift.version ?? '');
  return {
    gift,
    offset,
    unlock: siteUnlock,
    photo: sitePhoto(`api/files/photo.jpg?v=${v}`),
    song: `${import.meta.env.BASE_URL}api/files/${gift.song}?v=${v}`,
  };
}

async function fromPreview() {
  const saved = await loadItem('preview');
  if (!saved) throw new Error('Nothing to preview');
  const full = check(saved.gift);
  return {
    gift: publicGift(full),
    unlock: async (attempt) => judge(full, attempt),
    photo: decode(saved.photo),
    song: saved.song,
  };
}

/**
 * @returns {Promise<{gift, photo: Promise<HTMLImageElement>, song: Blob|string,
 *          offset: number, unlock: Function, pictures}>}
 */
export async function loadGift(preview) {
  const { gift, photo, song, unlock, offset = 0 } = await (preview ? fromPreview() : fromSite());
  photo.catch(() => {}); // the caller reports it
  const own = { ...gift.pictures, ...Object.fromEntries((gift.extras ?? []).map((e) => [e.id, e.src])) };
  return { gift, photo, song, unlock, offset, pictures: await loadPictures(own) };
}
