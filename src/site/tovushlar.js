// Advice in Uzbek for the sounds of US English, by the speech service's names for them.
const TIPS = {
  th: ['th', 'Til uchini old tishlar orasiga qo‘yib, ovozsiz havo chiqaring. «s» yoki «t» emas.'],
  dh: ['th', 'Til uchini old tishlar orasiga qo‘yib, ovoz bilan ayting. «z» yoki «d» emas.'],
  w: ['w', 'Lablarni «u» dagidek cho‘chchaytirib, tez oching. Tish labga tegmaydi.'],
  v: ['v', 'Yuqori tishlarni pastki labga tekkizib, ovoz bilan ayting.'],
  r: ['r', 'Til uchi tanglayga tegmaydi va titramaydi, orqaroqqa qayriladi.'],
  ng: ['ng', 'Oxirida alohida «g» eshitilmasin, havo burundan chiqadi.'],
  ae: ['a (cat)', 'Og‘izni kengroq oching: «a» bilan «e» orasidagi tovush.'],
  ih: ['i (sit)', 'Qisqa va bo‘shashgan «i». Cho‘zilmaydi.'],
  iy: ['ee (see)', 'Cho‘ziq «i», lablar yon tomonga tortiladi.'],
  ax: ['ə (about)', 'Urg‘usiz, juda qisqa va noaniq tovush. To‘liq «a» yoki «o» qilib aytmang.'],
  ah: ['u (cup)', 'Qisqa «a», og‘iz yarim ochiq.'],
  er: ['er (her)', 'Tilni orqaga qayirib, unli bilan «r» ni birga ayting.'],
  uh: ['oo (book)', 'Qisqa va bo‘shashgan «u».'],
  uw: ['oo (food)', 'Cho‘ziq «u», lablar oldinga chiqadi.'],
  eh: ['e (bed)', 'Qisqa va ochiq «e».'],
  ow: ['o (go)', '«o» dan «u» ga silliq o‘ting.'],
  ey: ['a (day)', '«e» dan «y» ga silliq o‘ting.'],
  z: ['z', 'Ovoz bilan ayting, oxirida «s» ga aylanib qolmasin.'],
  jh: ['j', 'Ovoz bilan ayting, «ch» bo‘lib qolmasin.'],
  t: ['t', 'Til uchi tishga emas, uning orqasidagi milkka tegadi.'],
  d: ['d', 'Til milkka tegadi, so‘z oxirida «t» ga aylanib qolmasin.'],
  h: ['h', 'Yengil nafas, tomoqda qirilmaydi.'],
};
const WEAK = 60; // the service itself calls a word below this mispronounced

/** The weakest sound of a word: { name, tip, score }, or null when every sound is fine. */
export const weakest = (phonemes) => {
  const [sound, score] = [...phonemes].filter(([, s]) => s !== null).sort((a, b) => a[1] - b[1])[0] ?? [];
  if (sound === undefined || score >= WEAK) return null;
  const [name, tip] = TIPS[sound] ?? [sound, 'Ustozni yana tinglab, shu tovushni sekin qaytaring.'];
  return { name, tip, score };
};

export const SOUND_GROUPS = {
  th: {
    title: 'th',
    about: 'O‘zbekchada bu tovush yo‘q, shuning uchun u ko‘pincha «s», «z», «t» yoki «d» bo‘lib ketadi. Til uchini old tishlar orasiga qo‘yib ayting.',
    words: ['think', 'three', 'month', 'this', 'they', 'mother'],
  },
  wv: {
    title: 'w va v',
    about: '«w» da lablar cho‘chchayadi va tish labga tegmaydi. «v» da yuqori tishlar pastki labga tegadi.',
    words: ['west', 'vest', 'wine', 'vine', 'window', 'village'],
  },
};
/** Which exercise fits the weak sounds of a scored recording, if any. */
export const exerciseFor = (words) => {
  const weak = new Set(words.flatMap((w) => w.phonemes.filter(([, s]) => s !== null && s < WEAK).map(([p]) => p)));
  if (weak.has('th') || weak.has('dh')) return 'th';
  return weak.has('w') || weak.has('v') ? 'wv' : null;
};
