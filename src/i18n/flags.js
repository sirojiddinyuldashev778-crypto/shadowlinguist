// Small flags that wave in the corner, woven from points of light like the Registan in the main picture.
const WIDTH = 60;
const HEIGHT = 40;
const star = (x, y, r) => Array.from({ length: 10 }, (_, i) => {
  const q = i % 2 ? r * 0.4 : r;
  const angle = (i * Math.PI) / 5 - Math.PI / 2;
  return `${(x + q * Math.cos(angle)).toFixed(2)},${(y + q * Math.sin(angle)).toFixed(2)}`;
}).join(' ');
const FLAGS = {
  uz: `<path fill="#12a5c4" d="M0 0h60v13.3H0z"/><path fill="#fff" d="M0 13.3h60v13.4H0z"/><path fill="#27b648" d="M0 26.7h60V40H0z"/><path fill="#ce1126" d="M0 12.7h60v1.3H0zM0 26h60v1.3H0z"/><circle cx="9" cy="6.6" r="4.6" fill="#fff"/><circle cx="10.6" cy="6.6" r="4.6" fill="#12a5c4"/><g fill="#fff">${
    [3, 4, 5].flatMap((n, row) => Array.from({ length: n }, (_, i) =>
      `<polygon points="${star(26.8 - (n - 1 - i) * 3, 2.7 + row * 3.9, 1.35)}"/>`)).join('')}</g>`,
  ru: '<path fill="#fff" d="M0 0h60v13.3H0z"/><path fill="#1f55c0" d="M0 13.3h60v13.4H0z"/><path fill="#d8362a" d="M0 26.7h60V40H0z"/>',
  en: '<path fill="#1d3f94" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="m0 0 60 40M60 0 0 40"/><path stroke="#d3213c" stroke-width="3" d="m0 0 60 40M60 0 0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#d3213c" stroke-width="8" d="M30 0v40M0 20h60"/>',
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const shown = new Set();

/** The flag at its drawing size: a dim cloth with a bright point at every knot. */
const weave = (image, width, height, step) => {
  const cloth = new OffscreenCanvas(width, height);
  const pen = cloth.getContext('2d');
  pen.drawImage(image, 0, 0, width, height);
  const points = new OffscreenCanvas(width, height);
  const dots = points.getContext('2d');
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      dots.beginPath();
      dots.arc(x, y, step * 0.42, 0, 7);
      dots.fill();
    }
  }
  dots.globalCompositeOperation = 'source-in';
  dots.drawImage(cloth, 0, 0);
  pen.globalCompositeOperation = 'source-atop';
  pen.fillStyle = 'rgba(21, 13, 12, 0.5)';
  pen.fillRect(0, 0, width, height);
  pen.globalCompositeOperation = 'source-over';
  pen.drawImage(points, 0, 0);
  return cloth;
};

const paint = (flag, seconds) => {
  const { canvas, image, phase } = flag;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (!width || !height || !image.naturalWidth) return;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    flag.cloth = null;
  }
  const pole = Math.max(2, Math.round(width * 0.035));
  const swing = height * 0.1; // room above and below for the wave
  const wide = width - pole;
  const tall = Math.round(height - swing * 2);
  flag.cloth ??= weave(image, wide, tall, Math.max(2, 1.7 * ratio));
  const pen = canvas.getContext('2d');
  pen.clearRect(0, 0, width, height);
  for (let x = 0; x < wide; x++) {
    const far = x / wide; // the cloth is held at the pole, so the far end moves most
    const angle = far * 7.2 - seconds * 3.1 + phase;
    const lift = Math.sin(angle) * swing * Math.min(1, far * 1.9);
    const light = Math.cos(angle) * Math.min(1, far * 2.4);
    pen.drawImage(flag.cloth, x, 0, 1, tall, pole + x, swing + lift, 1, tall);
    pen.fillStyle = light > 0 ? `rgba(255, 236, 214, ${light * 0.2})` : `rgba(12, 6, 5, ${-light * 0.42})`;
    pen.fillRect(pole + x, swing + lift, 1, tall);
  }
  pen.fillStyle = '#e9c08a';
  pen.fillRect(0, 0, pole, height);
};

let running = false;
const frame = (now) => {
  shown.forEach((flag) => paint(flag, now / 1000));
  if (!calm) requestAnimationFrame(frame);
};

/** A canvas with the waving flag; its size comes from the style sheet. */
export const waving = (code) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'flag';
  canvas.setAttribute('aria-hidden', 'true');
  const image = new Image();
  shown.add({ canvas, image, phase: shown.size * 1.7, cloth: null });
  image.src = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * 4}" height="${HEIGHT * 4}" viewBox="0 0 ${WIDTH} ${HEIGHT}" fill="none">${FLAGS[code]}</svg>`)}`;
  if (calm) {
    image.onload = () => requestAnimationFrame(frame);
    addEventListener('resize', () => requestAnimationFrame(frame));
  } else if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
  return canvas;
};
