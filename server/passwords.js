import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, passwordHash: (await derive(password, salt, 64)).toString('hex') };
}

export async function passwordMatches(password, { salt, passwordHash }) {
  const given = Buffer.from((await hashPassword(password, salt)).passwordHash, 'hex');
  return timingSafeEqual(given, Buffer.from(passwordHash, 'hex'));
}
