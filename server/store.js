// Where a published gift is kept: MongoDB, or (on your own computer, when no
// connection string is set) the public/gift/ folder.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pixelStorageSchema } from './models/pixelStorage.js';
import { pixelUserSchema } from './models/pixelUser.js';
import { hashPassword, passwordMatches } from './passwords.js';

let connection; // shared, so serverless calls reuse it

async function models(uri) {
  connection ??= (async () => {
    const { default: mongoose } = await import('mongoose');
    const db = await mongoose.createConnection(uri, {
      dbName: process.env.MONGODB_DB || 'living_ascii',
      serverSelectionTimeoutMS: 8000,
    }).asPromise();
    const User = db.model('PixelUser', pixelUserSchema);
    const Storage = db.model('PixelStorage', pixelStorageSchema);
    await Promise.all([User.init(), Storage.init()]); // collections and indexes
    return { User, Storage };
  })().catch((error) => {
    connection = undefined; // try again next time
    throw error;
  });
  return connection;
}

const kindOf = (name) => (name === 'photo.jpg' ? 'photo' : 'song');

export function mongoStore(uri) {
  return {
    where: 'mongodb',
    async hasUser() {
      return Boolean(await (await models(uri)).User.exists({ _id: 'owner' }));
    },
    /** @returns false when someone has already registered */
    async createUser(name, password) {
      const { User } = await models(uri);
      try {
        await User.create({ name, ...await hashPassword(password) });
        return true;
      } catch (error) {
        if (error.code === 11000) return false;
        throw error;
      }
    },
    async checkUser(name, password) {
      const user = await (await models(uri)).User.findById('owner').lean();
      return Boolean(user) && await passwordMatches(password, user) && user.name === name;
    },
    async getGift() {
      const doc = await (await models(uri)).Storage.findOne({ kind: 'gift' }).lean();
      return doc?.gift ?? null;
    },
    async putPart(name, version, part, data) {
      const { Storage } = await models(uri);
      const where = { kind: kindOf(name), version, name, part };
      await Storage.updateOne(where, { $set: { data } }, { upsert: true });
    },
    async commit(gift, parts) {
      const { Storage } = await models(uri);
      for (const [name, count] of Object.entries(parts)) {
        if (await Storage.countDocuments({ kind: kindOf(name), version: gift.version, name }) !== count) {
          throw new Error(`The upload of ${name} is incomplete. Please publish again.`);
        }
      }
      await Storage.updateOne({ kind: 'gift' }, { $set: { gift } }, { upsert: true, runValidators: true });
      // Older photos and songs are no longer used.
      await Storage.deleteMany({ kind: { $ne: 'gift' }, version: { $ne: gift.version } });
    },
    /** @returns an async list of pieces, or null when there is no such file */
    async readFile(name, version) {
      const { Storage } = await models(uri);
      const where = { kind: kindOf(name), version, name };
      if (!await Storage.exists(where)) return null;
      const cursor = Storage.find(where).sort({ part: 1 }).cursor();
      return (async function* pieces() {
        for await (const doc of cursor) yield doc.data;
      }());
    },
  };
}

export function folderStore(publicDir) {
  const folder = path.join(publicDir, 'gift');
  const waiting = new Map(); // parts received before the publish is confirmed
  return {
    where: 'folder',
    getGift: async () => null, // the site reads public/gift/ itself
    readFile: async () => null,
    async putPart(name, version, part, data) {
      const key = `${version}/${name}`;
      if (!waiting.has(key)) waiting.set(key, []);
      waiting.get(key)[part] = data;
    },
    async commit(gift, parts) {
      const files = Object.entries(parts).map(([name, count]) => {
        const list = waiting.get(`${gift.version}/${name}`) ?? [];
        if (list.filter(Boolean).length !== count) {
          throw new Error(`The upload of ${name} is incomplete. Please publish again.`);
        }
        return [name, Buffer.concat(list)];
      });
      await mkdir(folder, { recursive: true });
      for (const [name, data] of files) await writeFile(path.join(folder, name), data);
      await rm(path.join(folder, gift.song === 'song.mp3' ? 'song.m4a' : 'song.mp3'), { force: true });
      // Written last, so the site never reads a half-written gift.
      await writeFile(path.join(folder, 'gift.json'), JSON.stringify(gift, null, 2));
      waiting.clear();
    },
  };
}
