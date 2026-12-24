import { t } from '../i18n/index.js';

/**
 * Quiet background music for the opening and the registration. It must never sound in a lesson: it would mix into the
 * student's recording, which is research data. A plain <audio> element, apart from the lesson's Web Audio, so that
 * the lesson's analyser and microphone settings are not touched. The file itself is mastered quiet and fades at both
 * ends, because iPhones ignore `volume`.
 */
const KEY = 'sl-musiqa';
const FADE = 0.7; // seconds

export const createMusic = (button, { file, allowed }) => {
  let on = true,
    touched = false, // browsers allow sound only after the first press
    timer = 0;
  try {
    on = localStorage.getItem(KEY) !== 'yoq';
  } catch { /* the choice then lasts until the page is closed */ }
  const player = new Audio();
  player.preload = 'none';
  player.loop = true;
  player.src = file;
  player.volume = 0;

  const fadeTo = (goal, then) => {
    clearInterval(timer);
    timer = setInterval(() => {
      const next = player.volume + Math.sign(goal - player.volume) * (0.05 / FADE);
      const there = Math.abs(goal - player.volume) <= 0.05 / FADE;
      player.volume = there ? goal : Math.min(1, Math.max(0, next));
      if (!there && !(goal === 0 && player.volume === 1)) return;
      clearInterval(timer);
      then?.();
    }, 50);
  };
  /** Silence at once, before a lesson sound or the microphone. */
  const stop = () => {
    clearInterval(timer);
    player.pause();
    player.volume = 0;
  };
  /** Brings the sound and the button in line with the current step and the student's choice. */
  const sync = () => {
    const here = allowed();
    button.hidden = !here;
    button.setAttribute('aria-pressed', on && touched);
    button.title = t(on && touched ? 'music.off' : 'music.on');
    if (document.hidden) stop();
    else if (here && on && touched) {
      if (player.paused) player.play().catch(() => {});
      fadeTo(1);
    } else if (!player.paused) fadeTo(0, stop);
  };
  button.onclick = () => {
    on = !(on && touched);
    touched = true;
    try {
      localStorage.setItem(KEY, on ? 'bor' : 'yoq');
    } catch { /* see above */ }
    sync();
  };
  // Runs after the pressed button's own handler, so the step is already the new one
  document.addEventListener('click', () => {
    if (touched && !(on && player.paused)) return;
    touched = true;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  return { stop, sync };
};
