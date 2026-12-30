// Where a gift comes from: public/gift/ on the live site, or IndexedDB in
// preview mode. The admin's working draft also lives in IndexedDB.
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
    throw new Error('gift.json has no face marks');
  }
  if (!/^song\.(mp3|m4a)$/.test(gift.song)) throw new Error('gift.json has no song');
  return gift;
}

async function fetchFile(path) {
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`, { cache: 'no-cache' });
  // Hosts that fall back to the app's page answer 200 with HTML for a missing file.
  if (!res.ok || res.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`Missing gift file: ${path}`);
  }
  return res;
}

/** Reads the manifest at `source`, then the two files it names. */
async function read(manifest, fileUrl) {
  const response = await fetchFile(manifest);
  // The server's clock, for the opening time.
  const offset = (Date.parse(response.headers.get('date')) || Date.now()) - Date.now();
  const gift = check(await response.json());
  const v = encodeURIComponent(gift.version ?? '');
  const [photo, song] = await Promise.all(
    ['photo.jpg', gift.song].map(async (name) => (await fetchFile(`${fileUrl}${name}?v=${v}`)).blob()),
  );
  const type = SONG_TYPES[gift.song.split('.').pop()];
  return { gift, photo, offset, song: new Blob([song], { type }) };
}

/** The published gift from the database, or else the files in public/gift/. */
const fromSite = () => read('api/gift', 'api/files/').catch(() => read('gift/gift.json', 'gift/'));

async function fromPreview() {
  const saved = await loadItem('preview');
  if (!saved) throw new Error('Nothing to preview');
  return { gift: check(saved.gift), photo: saved.photo, song: saved.song };
}

/** @returns {Promise<{gift, photo: ImageBitmap|HTMLImageElement, song: Blob}>} */
export async function loadGift(preview) {
  const { gift, photo, song, offset = 0 } = await (preview ? fromPreview() : fromSite());
  const url = URL.createObjectURL(photo);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const own = { ...gift.pictures, ...Object.fromEntries((gift.extras ?? []).map((e) => [e.id, e.src])) };
    return { gift, photo: image, song, offset, pictures: await loadPictures(own) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
