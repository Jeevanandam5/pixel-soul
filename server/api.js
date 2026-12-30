// The small server side: admin login, publishing and reading the gift.
import { createHash, timingSafeEqual } from 'node:crypto';
import { folderStore, mongoStore } from './store.js';

const FILES = { 'photo.jpg': 'image/jpeg', 'song.mp3': 'audio/mpeg', 'song.m4a': 'audio/mp4' };
const MAX_PART = 3 * 1024 * 1024; // under the request limit of serverless hosts
const MAX_PARTS = 16;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
};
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

const same = (a, b) => timingSafeEqual(
  createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest(),
);

function credentials(req) {
  const given = Buffer.from((req.headers.authorization ?? '').replace(/^Basic /, ''), 'base64').toString();
  const at = given.indexOf(':');
  return [given.slice(0, at), given.slice(at + 1)];
}

/** With a database the registered user logs in; without one, the .env login. */
async function requireAdmin(req, store, local) {
  const wrong = () => fail(401, 'That name and password don’t match.');
  if (store?.where === 'mongodb') {
    if (!await store.checkUser(...credentials(req))) throw wrong();
    return;
  }
  const name = process.env.ADMIN_NAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!name || !password) throw fail(503, 'Set ADMIN_NAME and ADMIN_PASSWORD in .env, then restart.');
  // Anyone can guess the example passwords, so they work only on your computer.
  if (!local && ['set-your-password', 'a-long-password'].includes(password)) {
    throw fail(403, 'Choose a real ADMIN_PASSWORD first.');
  }
  const [givenName, givenPassword] = credentials(req);
  if (!same(`${givenName}:${givenPassword}`, `${name}:${password}`)) throw wrong();
}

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
    && JSON.stringify(gift.text ?? {}).length <= 4000
    && Object.values(gift.pictures ?? {}).every(isPicture)
    && Object.keys(gift.pictures ?? {}).length <= 20
    && Array.isArray(gift.extras ?? []) && (gift.extras ?? []).length <= 6
    && (gift.extras ?? []).every((e) => /^x-[a-z0-9]{1,16}$/.test(e?.id) && typeof e.name === 'string' && e.name.length <= 20 && isPicture(e.src))
    && /^$|^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(gift.openAt ?? '')
    && [parts?.['photo.jpg'], parts?.[gift.song]].every((n) => Number.isInteger(n) && n > 0 && n <= MAX_PARTS);
  if (!valid) throw fail(400, 'The gift is incomplete.');
}

/**
 * @param options {uri, publicDir}; publicDir allows saving to public/gift/ when
 *        there is no MongoDB connection string (local use only)
 * @returns (req, res, route) => Promise, where route is the path after /api/
 */
export function createApi({ uri, publicDir }) {
  const store = uri ? mongoStore(uri) : publicDir ? folderStore(publicDir) : null;

  return async (req, res, route) => {
    const url = new URL(req.url, 'http://local');
    const host = req.headers.host ?? '';
    const local = LOCAL_HOST.test(host) && LOOPBACK.has(req.socket?.remoteAddress);
    const [resource, name] = route.split('/');
    try {
      if (resource === 'login' && req.method === 'POST') {
        await requireAdmin(req, store, local);
        return send(res, 200, { ok: true });
      }
      if (resource === 'register') {
        const database = store?.where === 'mongodb';
        const registered = database && await store.hasUser();
        // Registering is allowed once, and only from your own computer, so a
        // stranger can't claim the live site before you do.
        const open = database && !registered && local;
        if (req.method === 'GET') return send(res, 200, { database, registered, open });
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
      if (!store) throw fail(503, 'No database is set up. Add MONGODB_URI.');
      // Folder mode writes to this computer's disk, so only this computer may.
      if (store.where === 'folder' && req.method !== 'GET' && !local) {
        throw fail(403, 'Without a database, publishing works only on this computer.');
      }

      if (resource === 'gift' && req.method === 'GET') {
        const gift = await store.getGift();
        if (!gift) throw fail(404, 'No gift published yet.');
        return send(res, 200, gift);
      }
      if (resource === 'gift' && req.method === 'POST') {
        await requireAdmin(req, store, local);
        const { gift, parts } = JSON.parse((await readBody(req)).toString());
        checkGift(gift, parts);
        await store.commit(gift, { 'photo.jpg': parts['photo.jpg'], [gift.song]: parts[gift.song] });
        return send(res, 200, { ok: true, where: store.where });
      }
      if (resource === 'files' && Object.hasOwn(FILES, name)) {
        if (req.method === 'PUT') {
          await requireAdmin(req, store, local);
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
          res.statusCode = 200;
          res.setHeader('content-type', FILES[name]);
          for await (const piece of pieces) res.write(piece);
          return res.end();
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
