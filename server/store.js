// Where the gift is kept: MongoDB, and nowhere else.
import dns from 'node:dns';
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
  // Node's SRV resolver can be pointed at a dead local DNS proxy even while
  // the operating system resolver works. Allow a local override for Atlas SRV
  // lookups without changing DNS settings for the whole machine.
  const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(',').map((server) => server.trim()).filter(Boolean);
  if (dnsServers?.length) dns.setServers(dnsServers);

  return {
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
