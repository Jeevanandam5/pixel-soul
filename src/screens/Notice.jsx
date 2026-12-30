import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RunawayButton } from '../components/RunawayButton.jsx';
import { graphemes, wordsFor } from '../engine/words.js';

const LAND = 900; // ms for the card to drop in

export function Notice({ gift, still, onConfirm }) {
  const letters = useMemo(() => graphemes(wordsFor(gift, 'noticeText')), [gift]);
  const labels = useMemo(() => [
    wordsFor(gift, 'cancelLabel'),
    ...wordsFor(gift, 'teases').split(',').map((t) => t.trim()).filter(Boolean),
  ], [gift]);
  const [typed, setTyped] = useState(still ? letters.length : 0);
  const [attempts, setAttempts] = useState(0);
  const confirm = useRef(null);
  const mute = useRef(null);
  const done = typed >= letters.length;

  useEffect(() => {
    mute.current = document.querySelector('.mute');
    if (still) return undefined;
    let timer = 0;
    const wait = setTimeout(() => {
      timer = setInterval(() => {
        setTyped((n) => {
          if (n >= letters.length) clearInterval(timer);
          return Math.min(letters.length, n + 1);
        });
      }, 28);
    }, LAND);
    return () => {
      clearTimeout(wait);
      clearInterval(timer);
    };
  }, [still, letters]);

  const avoid = useRef([confirm, mute]).current;
  const onDodge = useCallback((n) => setAttempts(n), []);

  return (
    <main className="screen notice-screen">
      <section className="card" aria-labelledby="notice-title">
        <header className="card-head">
          <span className="seal" aria-hidden="true">♥</span>
          <div>
            <h1 id="notice-title">{wordsFor(gift, 'noticeTitle')}</h1>
            <p>{wordsFor(gift, 'noticeRef')}</p>
          </div>
        </header>
        <div className="card-body">
          <p className="visually-hidden">{letters.join('')}</p>
          {/* The hidden remainder keeps the card from growing as text appears. */}
          <p className="typed" aria-hidden="true">
            {letters.slice(0, typed).join('')}
            {!done && <span className="caret" />}
            <span className="untyped">{letters.slice(typed).join('')}</span>
          </p>
          <div className={`card-actions${done ? ' ready' : ''}`}>
            <button
              ref={confirm} type="button" className="pill confirm" disabled={!done} onClick={onConfirm}
              style={{ transform: `scale(${1 + Math.min(attempts, 4) * 0.03})` }}
            >
              <span className="bird" aria-hidden="true">🦢</span>
              {wordsFor(gift, 'confirmLabel')}
            </button>
            {done && <RunawayButton labels={labels} avoid={avoid} onDodge={onDodge} />}
          </div>
        </div>
      </section>
    </main>
  );
}
