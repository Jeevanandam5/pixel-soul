import { useCallback, useEffect, useRef, useState } from 'react';
import { Choice } from '../components/Choice.jsx';
import { Answers } from '../components/Answers.jsx';
import { Dropzone } from '../components/Dropzone.jsx';
import { GamePictures } from '../components/GamePictures.jsx';
import { PortraitPopup } from '../components/PortraitPopup.jsx';
import { Slider } from '../components/Slider.jsx';
import { centreView, cropRect } from '../engine/crop.js';
import { buildGift, marksFit, missing, toJpeg } from '../engine/exportGift.js';
import { loadItem, saveItem } from '../engine/giftStore.js';
import { defaultLetter, LETTER_MAX } from '../engine/letter.js';
import { QUESTIONS } from '../engine/lock.js';
import { publishGift, siteConfig } from '../engine/publish.js';
import { publishedDraft } from '../engine/restore.js';
import { THEMES } from '../engine/themes.js';
import { WORDS } from '../engine/words.js';
import { useImageUpload } from '../hooks/useImageUpload.js';
import { Crop } from './Crop.jsx';
import { MarkFace } from './MarkFace.jsx';

const EMPTY = {
  photoBlob: null, photo: null, ratio: '9:16', view: null, marks: null,
  song: null, start: 0, name: '', nameVariants: '', letter: '', text: {}, pictures: {}, extras: [], openAt: '', password: '', quiz: [], message: '', theme: 'original', likeness: 0.45,
};
const themes = THEMES.map((t) => ({
  id: t.id, name: t.name, art: <span className="swatch" style={{ background: t.swatch }} />,
}));
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The stored photo, cropped, for the little picture in the form. */
function Thumb({ photo, crop }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    canvas.width = 240;
    canvas.height = Math.round((240 * crop.h) / crop.w);
    canvas.getContext('2d').drawImage(photo, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
  }, [photo, crop]);
  return <canvas ref={ref} className="thumb" role="img" aria-label="Your cropped photo" />;
}

function SongPicker({ song, start, onSong, onStart }) {
  const input = useRef(null);
  const audio = useRef(null);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!song) return undefined;
    const next = URL.createObjectURL(song);
    setUrl(next);
    setPlaying(false);
    setDuration(0);
    return () => URL.revokeObjectURL(next);
  }, [song]);

  const choose = (file) => {
    if (!file) return;
    setError('');
    if (!/\.(mp3|m4a)$/i.test(file.name)) {
      setError('Choose an MP3 or M4A file.');
      return;
    }
    onSong(file);
  };

  const toggle = () => {
    const el = audio.current;
    if (playing) el.pause();
    else {
      el.currentTime = start;
      el.play().catch(() => setError('This browser can’t play that file.'));
    }
  };

  return (
    <div className="block">
      <div className="row">
        <span className="grow">{song ? song.name : 'No song yet'}</span>
        <button type="button" className="button" onClick={() => input.current.click()}>
          {song ? 'Change song' : 'Choose song'}
        </button>
      </div>
      <input
        ref={input} type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" hidden data-testid="song-input"
        onChange={(e) => {
          choose(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {song && url && (
        <>
          <audio
            ref={audio} src={url}
            onLoadedMetadata={(e) => setDuration(e.target.duration)}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onError={() => setError('This browser can’t play that file. Try another one.')}
          />
          <Slider
            label="Start the song at" min={0} max={Math.max(0, Math.floor(duration) - 1)} step={1} value={start}
            format={time}
            onChange={(v) => {
              onStart(v);
              if (playing) audio.current.currentTime = v;
            }}
          />
          <button type="button" className="button" onClick={toggle}>{playing ? 'Stop' : 'Listen from here'}</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export function Setup({ auth, onLogout }) {
  const [draft, setDraft] = useState(EMPTY);
  const [restored, setRestored] = useState(false);
  const [fetching, setFetching] = useState(false); // the published gift
  const [step, setStep] = useState('form');
  const [busy, setBusy] = useState(false);
  const [showing, setShowing] = useState(false); // the portrait popup
  const closePopup = useCallback(() => setShowing(false), []);
  const [error, setError] = useState('');
  const [published, setPublished] = useState(false);
  const [frontendUrl, setFrontendUrl] = useState(''); // FRONTEND_URL from .env
  const [copied, setCopied] = useState(false);
  const set = useCallback((next) => {
    setPublished(false);
    setError('');
    setDraft((d) => ({ ...d, ...next }));
  }, []);

  useEffect(() => {
    siteConfig().then((config) => setFrontendUrl(config.frontendUrl)).catch(() => {});
  }, []);
  // The address to send to your friend.
  const link = frontendUrl || `${location.origin}${import.meta.env.BASE_URL}`.replace(/\/$/, '');

  // The database leads: a gift published since this browser's draft was made,
  // from here or any other device, replaces it. Unpublished edits made on top
  // of the current gift are kept.
  useEffect(() => {
    let live = true;
    (async () => {
      let saved = null;
      try {
        saved = await loadItem('draft');
        if (saved && live) {
          const photo = saved.photoBlob ? await createImageBitmap(saved.photoBlob) : null;
          if (live) setDraft({ ...EMPTY, ...saved, photo });
        }
      } catch {
        // No draft, or storage is unavailable.
      }
      try {
        if (live) setFetching(true);
        const published = await publishedDraft(auth, saved?.base);
        if (published && live) {
          // Set the replaced draft aside rather than losing it.
          if (saved) await saveItem('draft-backup', saved).catch(() => {});
          setDraft({ ...EMPTY, ...published });
        }
      } catch (e) {
        if (live) setError(e.message);
      } finally {
        if (live) {
          setFetching(false);
          setRestored(true);
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [auth]);

  useEffect(() => {
    if (!restored) return undefined;
    const timer = setTimeout(() => {
      const { photo, ...rest } = draft;
      saveItem('draft', rest).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [draft, restored]);

  const onPhoto = useCallback(async (canvas) => {
    const photoBlob = await toJpeg(canvas, 0.92);
    set({ photo: canvas, photoBlob, view: centreView(canvas), marks: null });
    setStep('crop');
  }, [set]);
  const { load, error: photoError, loading } = useImageUpload(onPhoto);

  const { photo, ratio, view, marks } = draft;
  const crop = photo && cropRect(photo, ratio, view);
  const todo = missing(draft);

  if (step === 'crop') {
    return (
      <Crop
        photo={photo} ratio={ratio} view={view}
        onRatio={(next) => set({ ratio: next })} onView={(next) => set({ view: next })}
        onBack={() => setStep('form')} onContinue={() => setStep('mark')}
      />
    );
  }
  if (step === 'mark') {
    return (
      <MarkFace
        photo={photo} crop={crop} marks={marks} onMarks={(next) => set({ marks: next })}
        onBack={() => setStep('crop')} onContinue={() => setStep('form')}
      />
    );
  }

  const prepare = async (then) => {
    if (todo) {
      setError(todo);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await then(await buildGift(draft));
    } catch (e) {
      setError(e.name === 'QuotaExceededError' ? 'This browser is out of storage space.' : e.message);
    } finally {
      setBusy(false);
    }
  };

  const preview = () => prepare(async (built) => {
    const { photo: _, ...rest } = draft;
    await saveItem('draft', rest);
    await saveItem('preview', built);
    location.assign(`${import.meta.env.BASE_URL}?preview`);
  });

  const publish = () => prepare(async (built) => {
    await publishGift(built, auth);
    setDraft((d) => ({ ...d, base: built.gift.version }));
    setPublished(true);
  });

  const loadPublished = async () => {
    if (!window.confirm('Replace everything in this form with the published gift?')) return;
    setFetching(true);
    setError('');
    try {
      const saved = await publishedDraft(auth);
      if (saved) set(saved);
      else setError('Nothing has been published yet.');
    } catch (e) {
      setError(e.message);
    } finally {
      setFetching(false);
    }
  };

  const copyLink = () => navigator.clipboard.writeText(link)
    .then(() => setCopied(true))
    .catch(() => setError('Could not copy. Select the link and copy it yourself.'));

  return (
    <main className="screen scroll admin">
      <header className="admin-bar">
        <div className="admin-bar-in">
          <h1>Gift setup</h1>
          <div className="admin-tools">
            <Answers auth={auth} />
            <button type="button" className="button quiet" onClick={onLogout}>Log out</button>
          </div>
        </div>
      </header>

      <div className="setup-form">
        <section className="panel" aria-labelledby="s-photo">
          <h2 id="s-photo"><span className="step">1</span>Photo</h2>
          <div className="photo-frame">
            {photo ? <Thumb photo={photo} crop={crop} /> : <p className="hint">Drop a photo here, or choose one.</p>}
          </div>
          {photo && (
            <p className={marksFit(marks, crop) ? 'hint' : 'error'}>
              {marksFit(marks, crop) ? 'Eyes and face are marked.' : 'Eyes and face are not marked yet.'}
            </p>
          )}
          <div className="pair">
            <Dropzone onFile={load} busy={loading} primary={!photo}>{photo ? 'Change photo' : 'Choose photo'}</Dropzone>
            {photo && <button type="button" className="button large" onClick={() => setStep('crop')}>Crop and marks</button>}
          </div>
          {photo && (
            <div className="pair">
              <button
                type="button" className="button" disabled={!marksFit(marks, crop)}
                onClick={() => setShowing(true)}
              >
                Preview image
              </button>
              <button
                type="button" className="button danger"
                onClick={() => set({ photo: null, photoBlob: null, view: null, marks: null })}
              >
                Remove photo
              </button>
            </div>
          )}
          {showing && <PortraitPopup draft={draft} onClose={closePopup} />}
          {photoError && <p className="error" role="alert">{photoError}</p>}
          <Choice legend="Portrait colour" options={themes} value={draft.theme} onChange={(theme) => set({ theme })} />
          <Slider
            label="Photo likeness" min={0} max={1} step={0.05} value={draft.likeness}
            format={(v) => `${Math.round(v * 100)}%`} onChange={(likeness) => set({ likeness })}
          />
        </section>

        <div className="setup-column">
          <section className="panel" aria-labelledby="s-song">
            <h2 id="s-song"><span className="step">2</span>Song</h2>
            <SongPicker
              song={draft.song} start={draft.start}
              onSong={(song) => set({ song, start: 0 })} onStart={(start) => set({ start })}
            />
          </section>

          <section className="panel fill" aria-labelledby="s-name">
            <h2 id="s-name"><span className="step">3</span>Name</h2>
            <label className="field">
              <span>Friend’s name</span>
              <input type="text" value={draft.name} maxLength={32} onChange={(e) => set({ name: e.target.value })} />
            </label>
            <label className="field">
              <span>The name in other languages (optional)</span>
              <input
                type="text" value={draft.nameVariants} maxLength={200} placeholder="மீரா, मीरा, మీరా, ميرا"
                onChange={(e) => set({ nameVariants: e.target.value })}
              />
            </label>
            <p className="hint">“Happy New Year” is written with these names. Separate them with commas.</p>
          </section>
          <section className="panel" aria-labelledby="s-time">
            <h2 id="s-time"><span className="step">4</span>Opening time</h2>
            <label className="field">
              <span>The letter can be opened from</span>
              <input type="datetime-local" value={draft.openAt ?? ''} onChange={(e) => set({ openAt: e.target.value })} />
            </label>
            <div className="pair">
              <button type="button" className="button" onClick={() => set({ openAt: '2027-01-01T00:00' })}>1 Jan, 12:00 am</button>
              <button type="button" className="button" onClick={() => set({ openAt: '' })}>Any time</button>
            </div>
            <p className="hint">
              {draft.openAt
                ? 'Before this a countdown shows. More than 5 minutes after it, they are told how late they are.'
                : 'No time set: it opens straight away.'}
            </p>
          </section>
        </div>

        <section className="panel lock-panel" aria-labelledby="s-lock">
          <h2 id="s-lock"><span className="step">5</span>Password lock</h2>
          <label className="field">
            <span>Password to open the letter</span>
            <input
              type="text" value={draft.password ?? ''} maxLength={32} autoComplete="off"
              onChange={(e) => set({ password: e.target.value })}
            />
          </label>
          <p className="hint">
            Empty means no lock. Capital letters don’t matter. The three questions below let your friend
            find the password with “Forgot password?”. What they type is shown under “Friend’s answers”.
          </p>
          <div className="quiz-sets">
            {Array.from({ length: QUESTIONS }, (_, i) => (
              <fieldset key={i} className="quiz-set">
                <legend>Question {i + 1}</legend>
                {[['q', 'Question', 120], ['a', 'Answer (empty: anything is accepted)', 60]].map(([key, label, max]) => (
                  <label key={key} className="field">
                    <span>{label}</span>
                    <input
                      type="text" value={draft.quiz?.[i]?.[key] ?? ''} maxLength={max} autoComplete="off"
                      onChange={(e) => {
                        const quiz = Array.from({ length: QUESTIONS }, (_, n) => draft.quiz?.[n] ?? { q: '', a: '' });
                        quiz[i] = { ...quiz[i], [key]: e.target.value };
                        set({ quiz });
                      }}
                    />
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </section>

        <section className="panel words" aria-labelledby="s-words">
          <h2 id="s-words"><span className="step">6</span>Words</h2>
          <div className="words-grid">
            <div className="words-cell">
              <label className="field grows">
                <span>Letter inside the envelope</span>
                <textarea
                  rows={8} value={draft.letter} maxLength={LETTER_MAX} placeholder={defaultLetter(draft.name.trim())}
                  onChange={(e) => set({ letter: e.target.value })}
                />
              </label>
              <p className="hint">Leave it empty to use the words shown in grey.</p>
            </div>
            <div className="words-cell">
              <label className="field grows">
                <span>Final message, shown with the portrait</span>
                <textarea rows={8} value={draft.message} maxLength={240} onChange={(e) => set({ message: e.target.value })} />
              </label>
              <p className="hint">Needed before publishing.</p>
            </div>
          </div>
        </section>

        <section className="panel screens" aria-labelledby="s-screens">
          <h2 id="s-screens"><span className="step">7</span>Screen text</h2>
          <p className="hint">The grey words are used until you type your own.</p>
          {['Opening time', 'Password lock', 'Envelope', 'Notice card', 'Game', 'Gifts'].map((group) => (
            <fieldset key={group} className="text-group">
              <legend>{group}</legend>
              {WORDS.filter((w) => w.group === group).map(({ key, label, max, rows, fallback }) => {
                const Input = rows ? 'textarea' : 'input';
                return (
                  <label key={key} className={`field${rows ? ' wide' : ''}`}>
                    <span>{label}</span>
                    <Input
                      {...(rows ? { rows } : { type: 'text' })} maxLength={max} placeholder={fallback}
                      value={draft.text?.[key] ?? ''}
                      onChange={(e) => set({ text: { ...draft.text, [key]: e.target.value } })}
                    />
                  </label>
                );
              })}
            </fieldset>
          ))}
        </section>

        <section className="panel screens" aria-labelledby="s-pictures">
          <h2 id="s-pictures"><span className="step">8</span>Game pictures</h2>
          <GamePictures
            pictures={draft.pictures ?? {}}
            extras={draft.extras ?? []}
            onExtras={(change) => {
              setPublished(false);
              setDraft((d) => ({ ...d, extras: change(d.extras ?? []) }));
            }}
            onChange={(id, url) => {
              setPublished(false);
              setDraft((d) => {
                const { [id]: _, ...rest } = d.pictures ?? {};
                return { ...d, pictures: url ? { ...rest, [id]: url } : rest };
              });
            }}
          />
        </section>
      </div>

      <footer className="setup-actions">
        <div className="setup-actions-in">
          {error && <p className="error" role="alert">{error}</p>}
          {published && (
            <div className="done" role="status">
              <span className="grow">Published.</span>
              <button type="button" className="button quiet" aria-label="Close message" onClick={() => setPublished(false)}>✕</button>
            </div>
          )}
          {fetching && <p className="hint" role="status">Loading your published gift…</p>}
          <button type="button" className="button quiet restore" disabled={fetching || busy} onClick={loadPublished}>
            Load published gift
          </button>
          <div className="share">
            <a href={link} target="_blank" rel="noreferrer">{link}</a>
            <button type="button" className="button" onClick={copyLink}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
          <div className="pair">
            <button type="button" className="button large" disabled={busy || fetching} onClick={preview}>Preview</button>
            <button type="button" className="button primary large" disabled={busy || fetching} onClick={publish}>
              {busy ? 'Working…' : 'Publish'}
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
