# Living ASCII: New Year 2027 gift

A surprise for one friend. They open your link, tap an envelope, "renew the
friendship", catch 20 hearts, and watch fireworks turn into a living portrait of
the photo you chose, with your song and message. Everything is stored in MongoDB.

## 1. Settings

Copy `.env.example` to `.env` and fill it in. `.env` is never committed.

| Setting | What it is |
|---|---|
| `MONGODB_URI` | the MongoDB connection string (with Atlas, also allow your host under *Network Access*) |
| `FRONTEND_URL` | the address your friend opens; the admin page shows and copies it |

The first visit to `/admin` on your computer asks you to **register**. Only one
user can ever register. Forgot the password? Delete the document in the
`pixel-user` collection and register again.

| Collection | Holds |
|---|---|
| `pixel-user` | your name and a scrypt hash of your password |
| `pixel-storage` | the photo and song (in pieces) and the published gift |

## 2. Make the gift

```bash
npm install
npm run dev
```

Open `http://localhost:5173/admin`, log in, add the photo, song, name and
message, then **Preview** and **Publish**. Restart `npm run dev` after changing
`.env`.

## 3. Deploy

The site needs its small server part (`server/`) to read and write MongoDB, so
use a host that runs it.

- **Vercel:** import the project and add `MONGODB_URI` and `FRONTEND_URL` under
  *Environment Variables*. `api/` and `vercel.json` are ready.
- **Render, Railway and similar:** build with `npm install && npm run build`,
  start with `npm start`, and add the same two settings.

With a shared database, publishing from your computer updates the live site with
no new deploy.

**Privacy:** anyone with the link can see the photo, song and message. Only the
cropped part of the photo is published, without its camera data. Use a song
you're allowed to share.

## Code layout

```
src/
  gift/GiftApp.jsx  intro → notice → game → celebration
  screens/          Intro, Notice, Game, Celebration, Login, Setup, Crop, MarkFace
  components/       Stage, RunawayButton, MuteButton, ...
  engine/           plain JavaScript: portrait renderer, ticker, song, storage
  engine/scenes/    drifting dust, love game, fireworks, the celebration timeline
```

Celebration timings are at the top of `src/engine/scenes/show.js`; portrait
timings are in `src/engine/timeline.js`.

## Fonts

Poppins, Great Vibes (via @fontsource) and JetBrains Mono use the SIL Open Font License
(JetBrains Mono is in `src/assets/`).
