// Talks to the small server: admin login and publishing.

const PART = 2 * 1024 * 1024;

export const authHeader = (name, password) =>
  `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${name}:${password}`)))}`;

async function call(path, options) {
  const res = await fetch(`${import.meta.env.BASE_URL}api/${path}`, options);
  const body = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;
  if (!body) {
    throw new Error('The server part isn’t running. Restart “npm run dev”, or deploy to a host that runs it.');
  }
  if (!res.ok) {
    const error = new Error(body.error);
    error.status = res.status;
    throw error;
  }
  return body;
}

export const siteConfig = () => call('config');
export const friendAnswers = (authorization) => call('answers', { headers: { authorization } });
export const clearAnswers = (authorization, id) => call(`answers${id ? `?id=${id}` : ''}`, { method: 'DELETE', headers: { authorization } });
export const registration = () => call('register');
export const register = (authorization) => call('register', { method: 'POST', headers: { authorization } });
export const logIn = (authorization) => call('login', { method: 'POST', headers: { authorization } });

/** Uploads the photo and song in pieces, then makes them the live gift. */
export async function publishGift({ gift, photo, song }, authorization) {
  const parts = {};
  for (const [name, blob] of [['photo.jpg', photo], [gift.song, song]]) {
    parts[name] = Math.ceil(blob.size / PART);
    for (let part = 0; part < parts[name]; part++) {
      await call(`files/${name}?version=${gift.version}&part=${part}`, {
        method: 'PUT',
        headers: { authorization, 'content-type': 'application/octet-stream' },
        body: blob.slice(part * PART, (part + 1) * PART),
      });
    }
  }
  return call('gift', {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ gift, parts }),
  });
}
