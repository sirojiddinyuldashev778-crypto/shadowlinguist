// Sounds that Uzbek does not have. The model cannot judge a single sound reliably, so the site gives advice for the
// sounds in an unclear word and does not say which of them was wrong.
export const SOUND_GROUPS = {
  th: {
    pairs: [['think', 'sink'], ['three', 'tree'], ['they', 'day']],
    words: ['think', 'three', 'month', 'this', 'they', 'mother'],
  },
  wv: {
    pairs: [['west', 'vest'], ['wine', 'vine'], ['worse', 'verse'], ['while', 'vile']],
    words: ['west', 'vest', 'wine', 'vine', 'window', 'village'],
  },
};

const HARD = [
  [/th/i, 'th', 'tip.th'],
  [/^w(?!ho\b)/i, 'wv', 'tip.w'],
  [/v/i, 'wv', 'tip.v'],
];
const hardIn = (word) => HARD.filter(([letters]) => letters.test(word));

/** Advice for the difficult sounds a word contains, as keys of the interface texts. */
export const adviceFor = (word) => hardIn(word).map(([, , tip]) => tip);

/** Which exercise fits the unclear words of a scored recording; null when none of them has such a sound. */
export const exerciseFor = (words) =>
  words.filter((w) => w.error !== 'None').flatMap((w) => hardIn(w.word))[0]?.[1] ?? null;
