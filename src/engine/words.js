// Every line of the gift that the admin can rewrite. An empty field keeps the
// words here.

export const WORDS = [
  { key: 'waitTitle', group: 'Opening time', label: 'Heading over the countdown', max: 50, fallback: 'Your letter opens in' },
  { key: 'waitLine', group: 'Opening time', label: 'Line under the countdown', max: 80, fallback: 'Some things are worth waiting for.' },
  { key: 'lockedTap', group: 'Opening time', label: 'When they tap too early', max: 80, fallback: 'No peeking! Come back when the clock hits zero.' },
  { key: 'readyLine', group: 'Opening time', label: 'When the countdown ends', max: 60, fallback: 'It’s time! Tap to open.' },
  { key: 'lateTitle', group: 'Opening time', label: 'Heading when they are late', max: 40, fallback: 'You’re late!' },
  { key: 'lateLine', group: 'Opening time', label: 'Before the time it was due', max: 60, fallback: 'This has been waiting since' },
  { key: 'sorryButton', group: 'Opening time', label: 'Sorry button', max: 48, fallback: '🥺 Sorry, I forgot! Open it' },
  { key: 'lockTitle', group: 'Password lock', label: 'Heading over the lock', max: 40, fallback: 'This letter is locked' },
  { key: 'lockHint', group: 'Password lock', label: 'Line under it', max: 80, fallback: 'Enter the secret password to open it.' },
  { key: 'lockTerminal', group: 'Password lock', label: 'Typed terminal line', max: 44, fallback: 'password required_' },
  { key: 'unlockButton', group: 'Password lock', label: 'Unlock button', max: 20, fallback: 'Unlock' },
  { key: 'wrongPassword', group: 'Password lock', label: 'Wrong password', max: 60, fallback: 'That’s not it. Try again!' },
  { key: 'forgotButton', group: 'Password lock', label: 'Forgot password button', max: 60, fallback: 'Forgot password?' },
  { key: 'quizTitle', group: 'Password lock', label: 'Heading over the questions', max: 40, fallback: 'Prove you’re my friend' },
  { key: 'wrongAnswer', group: 'Password lock', label: 'Wrong answer', max: 60, fallback: 'Hmm, not quite. Think again!' },
  { key: 'cardTitle', group: 'Password lock', label: 'Title on the secret card', max: 30, fallback: 'Secret password' },
  { key: 'cardNote', group: 'Password lock', label: 'Line under the card', max: 70, fallback: 'Remember it. You’ll need it now.' },
  { key: 'cardButton', group: 'Password lock', label: 'Button under the card', max: 24, fallback: 'Go to the lock' },
  { key: 'unlockedLine', group: 'Password lock', label: 'When it opens', max: 30, fallback: 'Access granted' },
  { key: 'introText', group: 'Envelope', label: 'Line under the envelope', max: 90, fallback: 'You have a message. Tap to open.' },
  { key: 'letterButton', group: 'Envelope', label: 'Button under the letter', max: 30, fallback: 'One more thing' },
  { key: 'noticeTitle', group: 'Notice card', label: 'Heading', max: 40, fallback: 'Official notice' },
  { key: 'noticeRef', group: 'Notice card', label: 'Small line under the heading', max: 70, fallback: 'Department of Friendship, ref. FR-2027' },
  {
    key: 'noticeText', group: 'Notice card', label: 'Message', max: 300, rows: 4,
    fallback: 'Congratulations! Your friendship subscription has automatically renewed for 2027.\nNo refunds, no cancellations, no customer service.',
  },
  { key: 'confirmLabel', group: 'Notice card', label: 'Confirm button', max: 18, fallback: 'Confirm' },
  { key: 'cancelLabel', group: 'Notice card', label: 'Cancel button', max: 18, fallback: 'Cancel' },
  { key: 'teases', group: 'Notice card', label: 'Words as Cancel runs away (commas between)', max: 90, fallback: 'Nice try, Not allowed, Still no, Give up' },
  { key: 'gameTitle', group: 'Game', label: 'Heading', max: 60, fallback: 'Catch your favourites to reach 2027' },
  { key: 'gameHint', group: 'Game', label: 'Help line at the bottom', max: 90, fallback: 'Drag, or use the arrow keys. Broken hearts cost one.' },
  { key: 'line5', group: 'Game', label: 'Line at 5', max: 80, fallback: 'Five down. You still reply to my worst jokes.' },
  { key: 'line10', group: 'Game', label: 'Line at 10', max: 80, fallback: 'Halfway. Same person to call at 2 am.' },
  { key: 'line15', group: 'Game', label: 'Line at 15', max: 80, fallback: 'Almost there. No one else gets our nonsense.' },
  { key: 'gameDone', group: 'Game', label: 'When finished', max: 60, fallback: 'Welcome to 2027!' },
  { key: 'giftsTitle', group: 'Gifts', label: 'Heading over the gifts', max: 40, fallback: '🎁 Your gifts for 2027' },
  { key: 'giftsButton', group: 'Gifts', label: 'Button to see the gifts', max: 22, fallback: '🎁 My gifts' },
  { key: 'photoButton', group: 'Gifts', label: 'Button to see the photo', max: 22, fallback: 'See the photo' },
];

const byKey = new Map(WORDS.map((w) => [w.key, w]));

export const wordsFor = (gift, key) => gift.text?.[key]?.trim() || byKey.get(key).fallback;

/** Only the fields that were actually rewritten. */
export const cleanWords = (text = {}) => Object.fromEntries(
  WORDS.map(({ key }) => [key, (text[key] ?? '').trim()]).filter(([, value]) => value),
);

/** Letters as a reader sees them, so Tamil or emoji are never cut in half. */
export const graphemes = (text) => (Intl.Segmenter
  ? [...new Intl.Segmenter().segment(text)].map((s) => s.segment)
  : [...text]);
