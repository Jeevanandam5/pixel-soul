// The password on the letter. The server and the admin's preview judge it with
// the same rules.

export const QUESTIONS = 3;

// Capitals and stray spaces never count against anyone.
const password = (v) => String(v ?? '').normalize('NFC').trim().toLowerCase();
// Answers also forgive punctuation and spacing: "Ice-cream!" is "ice cream".
const answer = (v) => password(v).replace(/[\p{P}\p{S}\s]/gu, '') || password(v);

/** The gift as the friend may see it: questions, but no answers or letter. */
export function publicGift(gift) {
  const { lock, ...rest } = gift;
  if (!lock?.password) return rest;
  return { ...rest, letter: '', lock: { questions: (lock.questions ?? []).map((item) => item.q) } };
}

/**
 * {password} opens the letter. {answers} checks the questions answered so far,
 * and gives the password away once every one is right.
 */
export function judge(gift, attempt) {
  const { lock } = gift;
  if (!lock?.password) return { ok: false };
  if (Array.isArray(attempt?.answers)) {
    const questions = lock.questions ?? [];
    const { answers } = attempt;
    const ok = answers.length > 0 && answers.length <= questions.length
      // A question with no set answer takes anything but silence.
      && answers.every((given, i) => (questions[i].a
        ? answer(given) === answer(questions[i].a)
        : answer(given) !== ''));
    return ok && answers.length === questions.length ? { ok, password: lock.password } : { ok };
  }
  return password(attempt?.password) === password(lock.password)
    ? { ok: true, letter: gift.letter ?? '' }
    : { ok: false };
}
