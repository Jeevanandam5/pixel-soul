import { useEffect, useRef, useState } from 'react';
import { TARGET } from '../engine/scenes/loveGame.js';
import { wordsFor } from '../engine/words.js';

/** Controls and score. The falling things are drawn by the scene. */
export function Game({ gift, game, score, onDone }) {
  const [line, setLine] = useState('');
  const shown = useRef(new Set());
  const held = useRef(new Set());
  const done = score >= TARGET;

  useEffect(() => {
    if (![5, 10, 15].includes(score) || shown.current.has(score)) return;
    shown.current.add(score);
    setLine(wordsFor(gift, `line${score}`));
  }, [score, gift]);

  useEffect(() => {
    if (!line) return undefined;
    const timer = setTimeout(() => setLine(''), 3200);
    return () => clearTimeout(timer);
  }, [line]);

  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(onDone, 1300);
    return () => clearTimeout(timer);
  }, [done, onDone]);

  useEffect(() => {
    const keys = held.current;
    const apply = () => game.steer((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0));
    const down = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      keys.add(e.key);
      apply();
    };
    const up = (e) => {
      keys.delete(e.key);
      apply();
    };
    const clear = () => {
      keys.clear();
      apply();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      clear();
    };
  }, [game]);

  const follow = (e) => game.moveTo(e.clientX / e.currentTarget.clientWidth);

  return (
    <main className="screen game" onPointerDown={follow} onPointerMove={follow}>
      <header className="hud">
        <h1>{wordsFor(gift, 'gameTitle')}</h1>
        <div className="years">
          <span className={done ? 'past' : undefined}>2026</span>
          <div
            className="meter" role="progressbar" aria-label="Collected"
            aria-valuemin={0} aria-valuemax={TARGET} aria-valuenow={score}
          >
            <div style={{ width: `${(score / TARGET) * 100}%` }} />
          </div>
          <span className={done ? 'reached' : undefined}>2027</span>
        </div>
        <p className="count">{score} / {TARGET} collected</p>
        <p className="line" role="status">{done ? wordsFor(gift, 'gameDone') : line}</p>
      </header>
      <p className="hint game-hint">{wordsFor(gift, 'gameHint')}</p>
    </main>
  );
}
