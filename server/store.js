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
    // Indexes are made in the background: waiting for them slows every cold start.
    for (const model of [User, Storage]) model.init().catch((error) => console.error('[gift db]', error.message));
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
      await Storage.deleteMany({ kind: { $in: ['photo', 'song'] }, version: { $ne: gift.version } });
    },
    async saveAnswers(attempt, answers) {
      const { Storage } = await models(uri);
      const where = { kind: 'answers', version: attempt, name: 'answers', part: 0 };
      await Storage.updateOne(where, { $set: { answers } }, { upsert: true });
      // Anyone with the link can answer, so only the latest visits are kept.
      const old = await Storage.find({ kind: 'answers' }).sort({ createdAt: -1 }).skip(50).select('_id').lean();
      if (old.length) await Storage.deleteMany({ _id: { $in: old.map((doc) => doc._id) } });
    },
    async clearAnswers(attempt) {
      const { Storage } = await models(uri);
      // The kind is always part of the filter: the gift and its files stay.
      await Storage.deleteMany({ kind: 'answers', ...(attempt && { version: attempt }) });
    },
    async answers() {
      const { Storage } = await models(uri);
      const docs = await Storage.find({ kind: 'answers' }).sort({ createdAt: -1 }).lean();
      return docs.map((doc) => ({ id: doc.version, at: doc.updatedAt, answers: doc.answers }));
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
