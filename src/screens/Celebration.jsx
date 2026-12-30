import { wordsFor } from '../engine/words.js';

export function Celebration({
  gift, still, showMessage, showReplay, onReplay, hasGifts, showingGifts, onToggleGifts,
}) {
  return (
    <main className="screen celebration">
      <h1 className="visually-hidden">Happy New Year 2027</h1>
      {showMessage && (
        <div className="wishes" role="status">
          <h2>{gift.name}</h2>
          <p>{gift.message}</p>
          {showReplay && (
            <div className="wish-actions">
              {hasGifts && (
                <button type="button" className="button gifts" onClick={onToggleGifts}>
                  {wordsFor(gift, showingGifts ? 'photoButton' : 'giftsButton')}
                </button>
              )}
              <button type="button" className="button" onClick={onReplay}>
                {still ? 'Play animation' : 'Replay'}
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
