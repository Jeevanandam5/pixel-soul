// The small server side: admin login, publishing and reading the gift.
import { judge, publicGift, QUESTIONS } from '../src/engine/lock.js';
import { mongoStore } from './store.js';

const FILES = { 'photo.jpg': 'image/jpeg', 'song.mp3': 'audio/mpeg', 'song.m4a': 'audio/mp4' };
const MAX_PART = 3 * 1024 * 1024; // under the request limit of serverless hosts
const MAX_PARTS = 16;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** A usable web address, or '' when none (or nonsense) is set. */
function siteUrl(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) ? url.href.replace(/\/$/, '') : '';
  } catch {
    return '';
  }
}

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
};
/** What the friend typed, right or wrong, for the sender to read. */
async function keepAnswers(store, gift, tried) {
  const questions = gift.lock?.questions ?? [];
  const { answers, attempt } = tried ?? {};
  if (!/^[a-z0-9]{6,24}$/.test(attempt) || !Array.isArray(answers)
    || !answers.length || answers.length > questions.length
    || !answers.every((a) => typeof a === 'string' && a.length <= 60)) return;
  // A failed save must never keep the friend locked out.
  await store.saveAnswers(attempt, answers.map((a, i) => ({ q: questions[i].q, a })))
    .catch((error) => console.error('[gift api]', error.message));
}

/**
 * A published file. Its address carries the version, so it never changes and
 * may be cached for good. Byte ranges let phones play the song while it loads.
 */
function sendFile(req, res, type, data) {
  res.setHeader('content-type', type);
  res.setHeader('cache-control', 'public, max-age=31536000, s-maxage=31536000, immutable');
  res.setHeader('accept-ranges', 'bytes');
  let body = data;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (start > end) {
      res.statusCode = 416;
      res.setHeader('content-range', `bytes */${data.length}`);
      return res.end();
    }
    res.statusCode = 206;
    res.setHeader('content-range', `bytes ${start}-${end}/${data.length}`);
    body = data.subarray(start, end + 1);
  } else {
    res.statusCode = 200;
  }
  res.setHeader('content-length', body.length);
  return res.end(body);
}

const fail = (status, message) => Object.assign(new Error(message), { status });

async function readBody(req) {
  // Some hosts have already read the body for us.
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) return req.body;
    return Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_PART) throw fail(413, 'That piece is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function credentials(req) {
  const given = Buffer.from((req.headers.authorization ?? '').replace(/^Basic /, ''), 'base64').toString();
  const at = given.indexOf(':');
  return [given.slice(0, at), given.slice(at + 1)];
}

/** Only the one registered user may change anything. */
async function requireAdmin(req, store) {
  if (!await store.checkUser(...credentials(req))) throw fail(401, 'That name and password don’t match.');
}

const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

const isLock = (lock) => lock == null || (isText(lock.password, 32)
  && Array.isArray(lock.questions) && [0, QUESTIONS].includes(lock.questions.length)
  && lock.questions.every((item) => isText(item?.q, 120) && typeof item.a === 'string' && item.a.length <= 60));

const isPicture = (v) => typeof v === 'string' && v.length <= 120_000
  && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);

function checkGift(gift, parts) {
  const point = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const m = gift?.marks;
  const valid = m && point(m.leftEye) && point(m.rightEye) && point(m.faceCentre) && m.faceRadius > 0
    && /^song\.(mp3|m4a)$/.test(gift.song) && /^[a-z0-9]{1,20}$/.test(gift.version)
    && typeof gift.name === 'string' && gift.name.length <= 64
    && typeof gift.message === 'string' && gift.message.length <= 480
    && String(gift.nameVariants ?? '').length <= 400
    && String(gift.letter ?? '').length <= 1200
    && Object.values(gift.text ?? {}).every((v) => typeof v === 'string' && v.length <= 600)
    && JSON.stringify(gift.text ?? {}).length <= 12_000
    && isLock(gift.lock)
    && Object.values(gift.pictures ?? {}).every(isPicture)
    && Object.keys(gift.pictures ?? {}).length <= 20
    && Array.isArray(gift.extras ?? []) && (gift.extras ?? []).length <= 6
    && (gift.extras ?? []).every((e) => /^x-[a-z0-9]{1,16}$/.test(e?.id) && typeof e.name === 'string' && e.name.length <= 20 && isPicture(e.src))
    && /^$|^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(gift.openAt ?? '')
    && [parts?.['photo.jpg'], parts?.[gift.song]].every((n) => Number.isInteger(n) && n > 0 && n <= MAX_PARTS);
  if (!valid) throw fail(400, 'The gift is incomplete.');
}

/**
 * @param options {uri: the MongoDB connection string, frontendUrl: the address
 *        friends open, shown to the admin}
 * @returns (req, res, route) => Promise, where route is the path after /api/
 */
export function createApi({ uri, frontendUrl }) {
  const store = uri ? mongoStore(uri) : null;
  const link = siteUrl(frontendUrl);

  return async (req, res, route) => {
    const url = new URL(req.url, 'http://local');
    const host = req.headers.host ?? '';
    const local = LOCAL_HOST.test(host) && LOOPBACK.has(req.socket?.remoteAddress);
    const [resource, name] = route.split('/');
    try {
      if (resource === 'config' && req.method === 'GET') return send(res, 200, { frontendUrl: link });
      if (!store) throw fail(503, 'Set MONGODB_URI in .env, then restart.');

      if (resource === 'login' && req.method === 'POST') {
        await requireAdmin(req, store);
        return send(res, 200, { ok: true });
      }
      if (resource === 'register') {
        const registered = await store.hasUser();
        // Registering is allowed once, and only from your own computer, so a
        // stranger can't claim the live site before you do.
        const open = !registered && local;
        if (req.method === 'GET') return send(res, 200, { registered, open });
        if (req.method === 'POST') {
          if (!open) throw fail(403, registered ? 'A user is already registered.' : 'Register from your own computer.');
          const [newName, password] = credentials(req);
          if (newName.trim().length < 3 || newName.length > 40 || newName.includes(':')) {
            throw fail(400, 'Choose a name of 3 to 40 characters, without a colon.');
          }
          if (password.length < 8) throw fail(400, 'The password needs at least 8 characters.');
          if (!await store.createUser(newName.trim(), password)) throw fail(403, 'A user is already registered.');
          return send(res, 200, { ok: true });
        }
      }

      if (resource === 'gift' && req.method === 'GET') {
        const gift = await store.getGift();
        if (!gift) throw fail(404, 'No gift published yet.');
        return send(res, 200, publicGift(gift));
      }
      if (resource === 'unlock' && req.method === 'POST') {
        const gift = await store.getGift();
        if (!gift) throw fail(404, 'No gift published yet.');
        const tried = JSON.parse((await readBody(req)).toString());
        await keepAnswers(store, gift, tried);
        return send(res, 200, judge(gift, tried));
      }
      // The whole gift, secrets included, to fill the admin's form again.
      if (resource === 'draft' && req.method === 'GET') {
        await requireAdmin(req, store);
        const gift = await store.getGift();
        if (!gift) throw fail(404, 'No gift published yet.');
        return send(res, 200, gift);
      }
      // One visit with ?id=, or all of them without.
      if (resource === 'answers' && req.method === 'DELETE') {
        await requireAdmin(req, store);
        const id = url.searchParams.get('id');
        if (id !== null && !/^[a-z0-9]{6,24}$/.test(id)) throw fail(400, 'No such visit.');
        await store.clearAnswers(id);
        return send(res, 200, { ok: true });
      }
      if (resource === 'answers' && req.method === 'GET') {
        await requireAdmin(req, store);
        return send(res, 200, { visits: await store.answers() });
      }
      if (resource === 'gift' && req.method === 'POST') {
        await requireAdmin(req, store);
        const { gift, parts } = JSON.parse((await readBody(req)).toString());
        checkGift(gift, parts);
        await store.commit(gift, { 'photo.jpg': parts['photo.jpg'], [gift.song]: parts[gift.song] });
        return send(res, 200, { ok: true });
      }
      if (resource === 'files' && Object.hasOwn(FILES, name)) {
        if (req.method === 'PUT') {
          await requireAdmin(req, store);
          const version = url.searchParams.get('version') ?? '';
          const part = Number(url.searchParams.get('part'));
          if (!/^[a-z0-9]{1,20}$/.test(version) || !Number.isInteger(part) || part < 0 || part >= MAX_PARTS) {
            throw fail(400, 'Bad upload.');
          }
          const data = await readBody(req);
          if (!data.length || data.length > MAX_PART) throw fail(413, 'That piece is too large.');
          await store.putPart(name, version, part, data);
          return send(res, 200, { ok: true });
        }
        if (req.method === 'GET') {
          const pieces = await store.readFile(name, url.searchParams.get('v') ?? '');
          if (!pieces) throw fail(404, 'No such file.');
          const chunks = [];
          for await (const piece of pieces) chunks.push(piece);
          return sendFile(req, res, FILES[name], Buffer.concat(chunks));
        }
      }
      throw fail(404, 'Not found.');
    } catch (error) {
      if (!error.status) console.error('[gift api]', error.message);
      if (res.headersSent) return res.end();
      return send(res, error.status ?? 500, {
        // Database errors can name hosts, so they stay in the server's log.
        error: error.status || /incomplete/.test(error.message)
          ? error.message
          : 'Could not reach the database. Check MONGODB_URI and the database’s network access.',
      });
    }
  };
}
