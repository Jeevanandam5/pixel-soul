import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClockIcon } from '../components/ClockIcon.jsx';
import { Countdown } from '../components/Countdown.jsx';
import { useOpenTime } from '../hooks/useOpenTime.js';
import { drawEnvelope, drawHeart } from '../engine/envelopeArt.js';
import { loadFonts } from '../engine/glyphAtlas.js';
import { defaultLetter } from '../engine/letter.js';
import { graphemes, wordsFor } from '../engine/words.js';
import { Lock } from './Lock.jsx';

const RISE = 1500; // ms for the flap to open and the letter to come up
const PER_LETTER = 38;

const viewport = () => {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const w = Math.round(Math.max(200, Math.min(vw * 0.86, 360, vh * 0.62)));
  return { w, h: Math.round(w * 0.64) };
};

function useEnvelopeSize() {
  const [size, setSize] = useState(viewport);
  useEffect(() => {
    const fit = () => setSize(viewport());
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return size;
}

/**
 * A sealed envelope. The tap on it is what lets the phone play the song; then
 * the letter comes out and is typed. A locked letter asks for its password first.
 */
export function Intro({ gift, still, offset, unlock, preview, onOpen, onNext }) {
  const time = useOpenTime(gift.openAt, offset);
  const [skipped, setSkipped] = useState(false); // preview only
  const [knocks, setKnocks] = useState(0); // taps on a letter that won't open yet
  const state = skipped ? 'open' : time.state;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(0);
  const [locking, setLocking] = useState(false);
  const [secretLetter, setSecretLetter] = useState(''); // arrives with the right password
  const { w, h } = useEnvelopeSize();
  // A few lines are centred and set larger; a long letter reads from the left.
  const [letters, short] = useMemo(() => {
    const text = secretLetter || gift.letter || defaultLetter(gift.name);
    const brief = graphemes(text).length <= 160 && text.split('\n').length <= 6;
    return [graphemes(brief ? text.split('\n').map((line) => line.trim()).join('\n') : text), brief];
  }, [gift, secretLetter]);
  const [paperHeight, setPaperHeight] = useState(0); // used to centre letter and envelope
  const done = typed >= letters.length;
  const art = useRef({});
  const paper = useRef(null);
  const text = useRef(null);

  useEffect(() => {
    const observer = new ResizeObserver(() => setPaperHeight(paper.current.offsetHeight));
    observer.observe(paper.current);
    return () => observer.disconnect();
  }, []);

  // Phones throw canvas drawings away while a tab waits in the background, so
  // the envelope is painted again whenever the page is shown.
  useEffect(() => {
    let live = true;
    const paint = () => {
      if (!live || document.hidden) return;
      const { back, front, flap, lifted, heart } = art.current;
      drawEnvelope(back, 'back', w, h);
      drawEnvelope(front, 'front', w, h);
      drawEnvelope(flap, 'flap', w, h * 0.62);
      drawEnvelope(lifted, 'lifted', w, h * 0.5);
      drawHeart(heart, w * 0.27);
    };
    paint(); // a slow font must not leave a hole where the envelope belongs
    loadFonts().then(paint);
    const canvases = Object.values(art.current);
    canvases.forEach((c) => c.addEventListener('contextrestored', paint));
    document.addEventListener('visibilitychange', paint);
    window.addEventListener('pageshow', paint);
    window.addEventListener('focus', paint);
    return () => {
      live = false;
      canvases.forEach((c) => c.removeEventListener('contextrestored', paint));
      document.removeEventListener('visibilitychange', paint);
      window.removeEventListener('pageshow', paint);
      window.removeEventListener('focus', paint);
    };
  }, [w, h]);

  useEffect(() => {
    if (!open) return undefined;
    if (still) {
      setTyped(letters.length);
      return undefined;
    }
    let timer = 0;
    const wait = setTimeout(() => {
      timer = setInterval(() => {
        setTyped((n) => {
          if (n >= letters.length) clearInterval(timer);
          return Math.min(letters.length, n + 1);
        });
      }, PER_LETTER);
    }, RISE);
    return () => {
      clearTimeout(wait);
      clearInterval(timer);
    };
  }, [open, still, letters]);

  // A long letter scrolls along with the typing.
  useEffect(() => {
    const el = text.current;
    const caret = el?.querySelector('.caret');
    if (caret) el.scrollTop = Math.max(0, caret.offsetTop - el.clientHeight + 40);
  }, [typed]);

  const layer = (name) => (node) => {
    art.current[name] = node;
  };
  const start = () => {
    onOpen(); // the song has to start inside this tap
    if (gift.lock) setLocking(true);
    else setOpen(true);
  };
  const unlocked = useCallback((letter) => {
    setSecretLetter(letter);
    setLocking(false);
    setOpen(true);
  }, []);

  return (
    <main className={`screen intro${open ? ' opened' : ''}${locking ? ' locking' : ''}${!open && (state === 'locked' || state === 'late') ? ' gated' : ''}`} style={{ '--w': `${w}px`, '--h': `${h}px`, '--paper': `${paperHeight}px` }}>
      {locking && <Lock gift={gift} unlock={unlock} onOpened={unlocked} />}
      {!open && state === 'locked' && (
        <section className="gate">
          <ClockIcon />
          <h1>{wordsFor(gift, 'waitTitle')}</h1>
          <Countdown ms={time.left + 999} />
          <p key={knocks} className={knocks ? 'nudge' : undefined} role="status">
            {wordsFor(gift, knocks ? 'lockedTap' : 'waitLine')}
          </p>
        </section>
      )}
      {!open && state === 'late' && (
        <section className="gate late">
          <ClockIcon />
          <h1>{wordsFor(gift, 'lateTitle')}</h1>
          <Countdown ms={time.late} />
          <p>
            {wordsFor(gift, 'lateLine')}{' '}
            {new Date(time.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
          </p>
        </section>
      )}
      <div className={`mail${!open && knocks ? (knocks % 2 ? ' shake' : ' shake-again') : ''}`}>
        <canvas ref={layer('back')} className="env-back" aria-hidden="true" />
        <canvas ref={layer('lifted')} className="env-lifted" aria-hidden="true" />
        <div className="paper-window">
          {/* A tap on the letter shows all of it at once. */}
          <article ref={paper} className={`paper${short ? ' short' : ''}`} hidden={!open} onClick={() => setTyped(letters.length)}>
            <p className="visually-hidden">{letters.join('')}</p>
            <p ref={text} className="paper-text" aria-hidden="true">
              <span>
                {letters.slice(0, typed).join('')}
                {!done && <span className="caret" />}
                <span className="untyped">{letters.slice(typed).join('')}</span>
              </span>
            </p>
          </article>
        </div>
        <canvas ref={layer('front')} className="env-front" aria-hidden="true" />
        <canvas ref={layer('flap')} className="env-flap" aria-hidden="true" />
        <canvas ref={layer('heart')} className="env-heart" aria-hidden="true" />
        {!open && (
          <button
            type="button" className="env-tap" aria-label={wordsFor(gift, 'introText')}
            onClick={state === 'open' || state === 'ready' ? start : () => setKnocks((n) => n + 1)}
          />
        )}
      </div>
      {!open && (state === 'open' || state === 'ready') && (
        <p className="intro-text" aria-hidden="true">{wordsFor(gift, state === 'ready' ? 'readyLine' : 'introText')}</p>
      )}
      {!open && state === 'late' && (
        <button type="button" className="button sorry" onClick={start}>
          {wordsFor(gift, 'sorryButton')}
        </button>
      )}
      {!open && preview && (state === 'locked' || state === 'late') && (
        <button type="button" className="button skip-wait" onClick={() => setSkipped(true)}>Skip (preview only)</button>
      )}
      {open && done && (
        <button type="button" className="button letter-next" onClick={onNext}>{wordsFor(gift, 'letterButton')}</button>
      )}
    </main>
  );
}
