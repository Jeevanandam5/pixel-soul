# Living ASCII: New Year 2027 gift

A surprise for one friend. They open your link, tap an envelope, "renew the
friendship", catch 20 hearts, and watch fireworks turn into a living portrait of
the photo you chose, with your song and message. No backend and no database.

## 1. Settings

Copy `.env.example` to `.env` and fill in `MONGODB_URI`. `.env` is never
committed. (With MongoDB Atlas, also allow your host under *Network Access*.)

The first visit to `/admin` on your computer asks you to **register**. Only one
user can ever register. Forgot the password? Delete the document in the
`pixel-user` collection and register again.

| Collection | Holds |
|---|---|
| `pixel-user` | your name and a scrypt hash of your password |
| `pixel-storage` | the photo and song (in pieces) and the published gift |

Without `MONGODB_URI`, you log in with `ADMIN_NAME` and `ADMIN_PASSWORD` from
`.env`, and Publish saves to `public/gift/` on your computer.

## 2. Make the gift

```bash
npm install
npm run dev
```

Open `http://localhost:5173/admin`, log in, add the photo, song, name and
message, then **Preview** and **Publish**. Restart `npm run dev` after changing
`.env`.

## 3. Deploy

The site needs its small server part (`server/`) to read and write MongoDB.

- **Vercel:** import the project and add `MONGODB_URI` under *Environment Variables*. `api/` and `vercel.json` are ready.
- **Render, Railway and similar:** build with `npm install && npm run build`,
  start with `npm start`, and add `MONGODB_URI`.

With a shared database, publishing from your computer updates the live site with
no new deploy.

Static-only hosting (for example Firebase Hosting without functions) has no
server: publish to `public/gift/` locally, then `npm run build` and deploy.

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
