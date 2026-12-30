import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MuteButton } from '../components/MuteButton.jsx';
import { Stage } from '../components/Stage.jsx';
import { loadGift } from '../engine/giftStore.js';
import { createDrift } from '../engine/scenes/drift.js';
import { createLoveGame } from '../engine/scenes/loveGame.js';
import { createShow } from '../engine/scenes/show.js';
import { createSong } from '../engine/song.js';
import { REDUCED_MOTION, useMediaQuery } from '../hooks/useMediaQuery.js';
import { Celebration } from '../screens/Celebration.jsx';
import { Game } from '../screens/Game.jsx';
import { Intro } from '../screens/Intro.jsx';
import { Notice } from '../screens/Notice.jsx';

// Fewer particles on modest phones.
const QUALITY = (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4 ? 0.6 : 1;

/** intro → notice → game → celebration */
export function GiftApp({ preview }) {
  const still = useMediaQuery(REDUCED_MOTION);
  const [loaded, setLoaded] = useState(null); // {gift, photo, song} or {missing}
  const [phase, setPhase] = useState('intro');
  const [muted, setMuted] = useState(false);
  const [score, setScore] = useState(0);
  const [cues, setCues] = useState({});
  const [showingGifts, setShowingGifts] = useState(false);
  const [scene, setScene] = useState(null);
  const song = useRef(null);

  useEffect(() => {
    let live = true;
    let player = null;
    loadGift(preview)
      .then(({ gift, photo, pictures, offset, song: blob }) => {
        if (!live) return;
        player = createSong(blob, Number(gift.start) || 0);
        song.current = player;
        setLoaded({ gift, photo, pictures, offset });
      })
      .catch((error) => live && setLoaded({ missing: error.message }));
    return () => {
      live = false;
      player?.destroy();
      song.current = null;
    };
  }, [preview]);

  useEffect(() => {
    if (song.current) song.current.muted = muted;
  }, [muted, loaded]);

  useEffect(() => {
    const onVisibility = () => {
      if (!song.current?.started) return;
      if (document.hidden) song.current.pause();
      else song.current.play();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const ready = Boolean(loaded?.gift);
  const drift = useMemo(() => createDrift({ quality: QUALITY, still }), [still]);
  const game = useMemo(
    () => createLoveGame({
      quality: QUALITY, still, pictures: loaded?.pictures, extras: loaded?.gift?.extras, onScore: setScore,
    }),
    [still, loaded],
  );

  // Each phase has its scene; the show is built only when it is reached.
  useEffect(() => {
    if (!ready || phase === 'intro' || phase === 'notice') {
      setScene(drift);
      return undefined;
    }
    if (phase === 'game') {
      setScene(game);
      return undefined;
    }
    const show = createShow({
      gift: loaded.gift, photo: loaded.photo, gifts: game.caught, quality: QUALITY, still,
      onCue: (name) => {
        setCues((c) => ({ ...c, [name]: true }));
        if (name === 'gifts') setShowingGifts(true);
      },
    });
    setScene(show);
    return () => {
      setScene(null);
      show.destroy();
    };
  }, [phase, ready, loaded, still, drift, game]);

  const open = () => song.current?.play(); // must run inside the tap
  const toNotice = useCallback(() => setPhase('notice'), []);
  const toGame = useCallback(() => setPhase('game'), []);
  const toShow = useCallback(() => setPhase('celebration'), []);
  const replay = () => {
    setCues({ played: true });
    setShowingGifts(false);
    scene.replay();
  };

  return (
    <div className="gift">
      <Stage scene={scene} />
      {!loaded && <main className="screen center"><p>Wrapping your gift…</p></main>}
      {loaded?.missing && (
        <main className="screen center">
          <h1>Gift not ready yet</h1>
          <p>Please come back a little later.</p>
          {preview && <p className="error">{loaded.missing}</p>}
        </main>
      )}
      {ready && phase === 'intro' && <Intro gift={loaded.gift} still={still} offset={loaded.offset} preview={preview} onOpen={open} onNext={toNotice} />}
      {ready && phase === 'notice' && <Notice gift={loaded.gift} still={still} onConfirm={toGame} />}
      {ready && phase === 'game' && <Game gift={loaded.gift} game={game} score={score} onDone={toShow} />}
      {ready && phase === 'celebration' && (
        <Celebration
          gift={loaded.gift} still={still && !cues.played}
          showMessage={cues.message} showReplay={cues.replay} onReplay={replay}
          hasGifts={cues.gifts || cues.giftsReady} showingGifts={showingGifts}
          onToggleGifts={() => {
            scene.showGifts(!showingGifts);
            setShowingGifts(!showingGifts);
          }}
        />
      )}
      <MuteButton muted={muted} onToggle={() => setMuted(!muted)} />
      {preview && <a className="button preview-back" href={`${import.meta.env.BASE_URL}admin`}>Back to admin</a>}
    </div>
  );
}
