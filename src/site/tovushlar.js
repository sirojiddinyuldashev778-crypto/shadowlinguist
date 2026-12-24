// Sounds that Uzbek does not have. The model cannot judge a single sound reliably, so the site gives advice for the
// sounds in an unclear word and does not say which of them was wrong.
export const SOUND_GROUPS = {
  th: {
    title: 'th',
    about: 'O‘zbekchada bu tovush yo‘q, shuning uchun u ko‘pincha «s», «z», «t» yoki «d» bo‘lib ketadi. Til uchini old tishlar orasiga qo‘yib ayting.',
    pairs: [['think', 'sink'], ['three', 'tree'], ['they', 'day']],
    words: ['think', 'three', 'month', 'this', 'they', 'mother'],
  },
  wv: {
    title: 'w va v',
    about: '«w» da lablar cho‘chchayadi va tish labga tegmaydi. «v» da yuqori tishlar pastki labga tegadi.',
    pairs: [['west', 'vest'], ['wine', 'vine'], ['worse', 'verse'], ['while', 'vile']],
    words: ['west', 'vest', 'wine', 'vine', 'window', 'village'],
  },
};

const HARD = [
  [/th/i, 'th', 'th: til uchini old tishlar orasiga qo‘ying. «s», «z», «t» yoki «d» emas.'],
  [/^w(?!ho\b)/i, 'wv', 'w: lablarni «u» dagidek cho‘chchaytiring, tish labga tegmaydi.'],
  [/v/i, 'wv', 'v: yuqori tishlarni pastki labga tekkizing.'],
];
const hardIn = (word) => HARD.filter(([letters]) => letters.test(word));

/** Advice for the difficult sounds a word contains. */
export const adviceFor = (word) => hardIn(word).map(([, , tip]) => tip);

/** Which exercise fits the unclear words of a scored recording; null when none of them has such a sound. */
export const exerciseFor = (words) =>
  words.filter((w) => w.error !== 'None').flatMap((w) => hardIn(w.word))[0]?.[1] ?? null;
