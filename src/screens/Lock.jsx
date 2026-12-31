import { useEffect, useRef, useState } from 'react';
import { graphemes, wordsFor } from '../engine/words.js';

const UNLOCKING = 3200; // ms of decrypting, then the lock swinging open
const DECRYPT = 2000;
const GLYPHS = 'アカサタナハマヤラ0123456789ABCDEF<>/{}[]$#%&*+=♥';

const ring = (count) => Array.from({ length: count }, (_, i) => i);
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const stillPlease = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Falling code behind the lock. */
function Rain({ alarm }) {
  const ref = useRef(null);
  const red = useRef(false);
  red.current = alarm;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const SIZE = 16;
    let drops = [];
    const fit = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      drops = ring(Math.ceil(canvas.width / SIZE)).map(() => Math.random() * -40);
    };
    fit();
    window.addEventListener('resize', fit);
    const still = stillPlease();
    let frame = 0;
    let last = 0;
    const draw = (now) => {
      if (!still) frame = requestAnimationFrame(draw);
      if (now - last < 60 && !still) return;
      last = now;
      ctx.fillStyle = 'rgba(1, 8, 7, 0.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${SIZE - 2}px monospace`;
      drops.forEach((y, i) => {
        ctx.fillStyle = red.current ? '#ff4d6d' : Math.random() > 0.96 ? '#eafff4' : '#1fd47e';
        ctx.fillText(glyph(), i * SIZE, y * SIZE);
        drops[i] = y * SIZE > canvas.height && Math.random() > 0.96 ? 0 : y + 1;
      });
    };
    if (still) for (let i = 0; i < 40; i++) draw(i);
    else frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
    };
  }, []);

  return <canvas ref={ref} className="rain" aria-hidden="true" />;
}

/** A terminal line that types itself. */
function Terminal({ text }) {
  const [count, setCount] = useState(() => (stillPlease() ? text.length : 0));
  useEffect(() => {
    if (count >= text.length) return undefined;
    const timer = setTimeout(() => setCount(count + 1), 22);
    return () => clearTimeout(timer);
  }, [count, text]);
  return (
    <pre className="terminal" aria-hidden="true">
      {text.slice(0, count)}<span className="cursor">█</span>
    </pre>
  );
}

/** Letters that spin through code before settling, one after another. */
function Scramble({ text }) {
  const letters = graphemes(text);
  const [tick, setTick] = useState(() => (stillPlease() ? 1000 : 0));
  const settled = Math.max(0, Math.floor((tick - 12) / 4));
  useEffect(() => {
    if (settled >= letters.length) return undefined;
    const timer = setTimeout(() => setTick(tick + 1), 60);
    return () => clearTimeout(timer);
  }, [tick, settled, letters.length]);
  return (
    <p className="secret-word" aria-label={text}>
      {letters.map((letter, i) => (
        <span key={i} aria-hidden="true" className={i < settled ? 'set' : undefined}>
          {i < settled ? (letter === ' ' ? '\u00a0' : letter) : glyph()}
        </span>
      ))}
    </p>
  );
}

function Decrypt() {
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => {
      const next = Math.min(100, Math.round(((performance.now() - started) / DECRYPT) * 100));
      setPercent(next);
      if (next === 100) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="decrypt">
      <span className="decrypt-bar"><i style={{ width: `${percent}%` }} /></span>
      <code aria-hidden="true">
        {percent < 100 ? `DECRYPTING ${percent}%  0x${ring(8).map(() => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('')}` : 'DECRYPTION COMPLETE'}
      </code>
    </div>
  );
}

function Padlock({ open }) {
  return (
    <div className={`padlock${open ? ' open' : ''}`} aria-hidden="true">
      <span className="lock-hud" />
      <span className="lock-hud inner" />
      <span className="scan" />
      <svg viewBox="0 0 120 140">
        <path className="shackle" d="M34 66V42a26 26 0 0 1 52 0v24" />
        <rect className="body" x="16" y="60" width="88" height="72" rx="14" />
        <path className="circuit" d="M28 78h14l8 8M92 78H78l-8 8M28 116h14l8-8M92 116H78l-8-8" />
        <path className="keyhole" d="M60 111c-14-9-18-15-18-21a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 12-18 21Z" />
      </svg>
      {open && <span className="burst">{ring(18).map((i) => <i key={i} style={{ '--i': i }}>{i % 3 ? '01' : '♥'}</i>)}</span>}
    </div>
  );
}

/**
 * Stands between the sealed envelope and the letter: enter the password, or
 * answer the questions to be shown it on a secret card.
 *
 * @param unlock ({password} | {answers, attempt}) => Promise<{ok, letter?, password?}>
 * @param onOpened called with the letter once the lock has swung open
 */
export function Lock({ gift, unlock, onOpened }) {
  const { questions = [] } = gift.lock;
  const [stage, setStage] = useState('lock'); // lock | quiz | card | unlocking | granted
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [secret, setSecret] = useState('');
  const [wrong, setWrong] = useState({ times: 0, text: '' });
  const [busy, setBusy] = useState(false);
  const [letter, setLetter] = useState('');
  // Keeps one visit's answers together for the sender to read.
  const [attempt] = useState(() => Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

  useEffect(() => {
    if (stage !== 'unlocking') return undefined;
    const timer = setTimeout(() => setStage('granted'), DECRYPT);
    return () => clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'granted') return undefined;
    const timer = setTimeout(() => onOpened(letter), UNLOCKING - DECRYPT);
    return () => clearTimeout(timer);
  }, [stage, letter, onOpened]);

  const miss = (text) => setWrong((w) => ({ times: w.times + 1, text }));
  const go = (next) => {
    setStage(next);
    setValue('');
    setWrong({ times: 0, text: '' });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!value.trim() || busy) return;
    setBusy(true);
    try {
      if (stage === 'lock') {
        const result = await unlock({ password: value });
        if (result.ok) {
          document.activeElement?.blur(); // put the phone's keyboard away
          setLetter(result.letter);
          go('unlocking');
        } else miss(wordsFor(gift, 'wrongPassword'));
      } else {
        const given = [...answers, value];
        const result = await unlock({ answers: given, attempt });
        if (!result.ok) miss(wordsFor(gift, 'wrongAnswer'));
        else if (result.password) {
          document.activeElement?.blur();
          setSecret(result.password);
          go('card');
        } else {
          setAnswers(given);
          go('quiz');
        }
      }
    } catch {
      miss('No connection. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const shake = wrong.times ? (wrong.times % 2 ? ' wrong' : ' wrong-again') : '';
  const message = (
    <p className="lock-wrong" role="alert">
      {wrong.text && <><b key={wrong.times} data-text="ACCESS DENIED">ACCESS DENIED</b>{wrong.text}</>}
    </p>
  );
  const opening = stage === 'unlocking' || stage === 'granted';
  const title = (words) => <h1 className="glitch" data-text={words}>{words}</h1>;

  return (
    <section className={`lock${shake ? ' alarm' : ''}${stage === 'granted' ? ' granted' : ''}`}>
      <Rain alarm={Boolean(wrong.text)} />
      {wrong.times > 0 && <span key={wrong.times} className="flash" aria-hidden="true" />}
      <div className="lock-scroll">
        <div className="lock-in" key={opening ? 'lock' : stage}>
          {(stage === 'lock' || opening) && (
            <>
              <Padlock open={stage === 'granted'} />
              {stage === 'granted' && <div role="status">{title(wordsFor(gift, 'unlockedLine'))}</div>}
              {opening && <Decrypt />}
              {stage === 'lock' && (
                <>
                  {title(wordsFor(gift, 'lockTitle'))}
                  <p>{wordsFor(gift, 'lockHint')}</p>
                  <Terminal text={`> ${wordsFor(gift, 'lockTerminal')}`} />
                  <form className={`lock-form${shake}`} onSubmit={submit}>
                    <div className="lock-field">
                      <span className="prompt" aria-hidden="true">&gt;_</span>
                      <input
                        type={show ? 'text' : 'password'} value={value} maxLength={32}
                        aria-label="Password" placeholder="Password"
                        autoComplete="off" autoCapitalize="none" spellCheck={false}
                        onChange={(e) => setValue(e.target.value)}
                      />
                      <button type="button" className="peek" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
                    </div>
                    <button type="submit" className="lock-go" disabled={busy || !value.trim()}>{wordsFor(gift, 'unlockButton')}</button>
                  </form>
                  {questions.length > 0 && (
                    <button
                      type="button" className="lock-link"
                      onClick={() => {
                        setAnswers([]);
                        go('quiz');
                      }}
                    >
                      {wordsFor(gift, 'forgotButton')}
                    </button>
                  )}
                  {message}
                </>
              )}
            </>
          )}

          {stage === 'quiz' && (
            <>
              {title(wordsFor(gift, 'quizTitle'))}
              <ol className="steps" aria-label={`Question ${answers.length + 1} of ${questions.length}`}>
                {questions.map((q, i) => (
                  <li key={i} className={i < answers.length ? 'done' : i === answers.length ? 'now' : undefined}>
                    {i < answers.length ? '✓' : i + 1}
                  </li>
                ))}
              </ol>
              <form key={answers.length} className={`quiz-card${shake}`} onSubmit={submit}>
                <label htmlFor="quiz-answer">{questions[answers.length]}</label>
                <input
                  id="quiz-answer" type="text" value={value} maxLength={60} placeholder="Your answer"
                  autoComplete="off" onChange={(e) => setValue(e.target.value)}
                />
                <button type="submit" className="lock-go" disabled={busy || !value.trim()}>
                  {answers.length + 1 < questions.length ? 'Next' : 'Reveal'}
                </button>
              </form>
              {message}
              <button type="button" className="lock-link" onClick={() => go('lock')}>Back to the lock</button>
            </>
          )}

          {stage === 'card' && (
            <>
              <div className="secret">
                <div className="secret-face">
                  <span className="secret-chip" aria-hidden="true" />
                  <h1>{wordsFor(gift, 'cardTitle')}</h1>
                  <Scramble text={secret} />
                </div>
                <span className="burst" aria-hidden="true">{ring(18).map((i) => <i key={i} style={{ '--i': i }}>{i % 3 ? '01' : '♥'}</i>)}</span>
              </div>
              <p>{wordsFor(gift, 'cardNote')}</p>
              <button type="button" className="lock-go" onClick={() => go('lock')}>{wordsFor(gift, 'cardButton')}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
