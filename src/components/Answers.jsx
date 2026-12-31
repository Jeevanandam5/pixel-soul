import { useCallback, useEffect, useRef, useState } from 'react';
import { clearAnswers, friendAnswers } from '../engine/publish.js';

const when = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** A button for the top bar; its popup lists what the friend typed, newest first. */
export function Answers({ auth }) {
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dialog = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    friendAnswers(auth)
      .then((result) => {
        setVisits(result.visits);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [auth]);
  useEffect(load, [load]); // for the number on the button

  const clear = (id) => {
    if (!window.confirm(id ? 'Delete these answers?' : 'Delete all of your friend’s answers? This can’t be undone.')) return;
    setLoading(true);
    clearAnswers(auth, id)
      .then(load)
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (open) dialog.current.showModal();
  }, [open]);

  return (
    <>
      <button
        type="button" className="button answers-button" aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          load();
        }}
      >
        <span aria-hidden="true">♥</span>
        <span className="wide-only">Friend’s answers</span>
        <span className="narrow-only">Answers</span>
        {visits?.length > 0 && <b className="count">{visits.length}</b>}
      </button>
      {open && (
        <dialog
          ref={dialog} className="popup answers-popup" aria-labelledby="s-answers" onClose={() => setOpen(false)}
          onClick={(e) => e.target === dialog.current && dialog.current.close()}
        >
          <div className="answers-in">
            <header>
              <h2 id="s-answers">Friend’s answers</h2>
              <button type="button" className="button quiet" aria-label="Close" onClick={() => dialog.current.close()}>✕</button>
            </header>
            <div className="visits">
              {error && <p className="error" role="alert">{error}</p>}
              {!error && !visits && <p className="hint">Loading…</p>}
              {visits?.length === 0 && <p className="hint">Nothing yet. Answers show here after your friend uses “Forgot password?”.</p>}
              {visits?.map((visit) => (
                <article key={visit.id} className="visit">
                  <div className="visit-head">
                    <time>{when(visit.at)}</time>
                    <button type="button" className="button danger" disabled={loading} onClick={() => clear(visit.id)}>Delete</button>
                  </div>
                  <dl>
                    {visit.answers.map(({ q, a }, i) => (
                      <div key={i}>
                        <dt>{q}</dt>
                        <dd>{a}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
            <div className="pair">
              <button type="button" className="button large danger" disabled={loading || !visits?.length} onClick={() => clear()}>
                Clear all
              </button>
              <button type="button" className="button large" disabled={loading} onClick={load}>
                {loading ? 'Please wait…' : 'Refresh'}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
