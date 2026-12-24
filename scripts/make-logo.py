"""Logo variants made of points of light, like the site's Registan. python stars.py variant size out.png [grain [zoom [plain]]]
grain > 1 makes fewer, larger points, for small icons. Needs numpy, scipy, pillow."""
import sys, math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
V, OUT, FILE = sys.argv[1], int(sys.argv[2]), sys.argv[3]
G = float(sys.argv[4]) if len(sys.argv) > 4 else 1
K = float(sys.argv[5]) if len(sys.argv) > 5 else 1  # zoom
PLAIN = 'plain' in sys.argv  # without the sound waves and dust, for the tiniest sizes
N = 1024; rng = np.random.default_rng(11); U = N / 100
hexc = lambda h: (np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255) ** 2.2
GOLD, HOT, AMBER, TEAL, ICE, BLUE = map(hexc, ('#ffb648', '#fff0cf', '#ff8a2b', '#4fdce0', '#d6fdff', '#2f8fd0'))
canvas, haze = np.zeros((N, N, 3)), np.zeros((N, N, 3))
def splat(xy, r, c, a):
    """Round points with a bright core and a small halo; also collects a wide haze."""
    for (x, y), s, col, al in zip(((xy - 50) * K + 50) * U, r * K * U / 10, c, a):
        R = int(s * 3 + 2); i, j = int(x), int(y)
        if not (R < i < N - R and R < j < N - R): continue
        yy, xx = np.mgrid[-R:R+1, -R:R+1]; d2 = (xx - (x - i)) ** 2 + (yy - (y - j)) ** 2
        k = np.exp(-d2 / (2 * (s * .52) ** 2)) + .16 * np.exp(-d2 / (2 * (s * 1.25) ** 2))
        canvas[j-R:j+R+1, i-R:i+R+1] += k[..., None] * col * al
        haze[j, i] += col * al * s * s
def bez(p, n=80):
    o = []
    for i in range(0, len(p) - 1, 3):
        a, b, c, d = map(np.array, p[i:i + 4])
        for t in np.linspace(0, 1, n, endpoint=False): o.append((1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t*t*c + t**3*d)
    return np.array(o + [np.array(p[-1], float)])
def along(path, n):
    seg = np.hypot(*np.diff(path, axis=0).T); L = np.r_[0, np.cumsum(seg)]; q = rng.uniform(0, L[-1], n)
    p = np.stack([np.interp(q, L, path[:, k]) for k in (0, 1)], 1); e = .6
    a = np.stack([np.interp(np.clip(q + e, 0, L[-1]), L, path[:, k]) - np.interp(np.clip(q - e, 0, L[-1]), L, path[:, k]) for k in (0, 1)], 1)
    a /= np.hypot(*a.T)[:, None] + 1e-9
    return p, np.stack([-a[:, 1], a[:, 0]], 1), a, q / L[-1]
def ribbon(path, n, w, caps=(1, 1)):
    """Points in a stroke: denser at both edges, so it reads as a lit tube."""
    p, nrm, tan, f = along(path, n)
    length = np.hypot(*np.diff(path, axis=0).T).sum(); share = 1.6 * w / (length + 3.2 * w)  # points for each round end
    end = rng.random(n); first, last = end < share * caps[0], end > 1 - share * caps[1]
    u = np.where(rng.random(n) < .5, np.sign(rng.random(n) - .5) * (1 - np.abs(rng.normal(0, .1, n))), rng.uniform(-1, 1, n))
    o = p + nrm * (u * w)[:, None]
    a = rng.uniform(-np.pi / 2, np.pi / 2, n); rad = w * np.where(rng.random(n) < .5, 1 - np.abs(rng.normal(0, .1, n)), np.sqrt(rng.random(n)))
    for mask, at, way in ((first, path[0], path[0] - path[2]), (last, path[-1], path[-1] - path[-3])):
        t = np.arctan2(way[1], way[0]) + a; o[mask] = (at + np.stack([np.cos(t), np.sin(t)], 1) * rad[:, None])[mask]
    f = np.where(first, 0, np.where(last, 1, f))
    return o, f, tan, u
def sizes(n, lo=1.5, hi=6.5, k=5): return (lo + (hi - lo) * rng.random(n) ** k) * G
def colours(n, main, hot, cool, warm=.2):
    c = np.repeat(main[None], n, 0); q = rng.random(n); c[q < warm] = hot; c[q > .78] = cool; return c
def dust(n, main, box, a=.5):
    x0, x1, y0, y1 = box; m = int(n / G ** 1.5); splat(np.stack([rng.uniform(x0, x1, m), rng.uniform(y0, y1, m)], 1), sizes(m, 1.1, 4.5, 7), colours(m, main, HOT, main), rng.uniform(.15, 1, m) * a)
TOP = bez([(69,35.5),(67,25.5),(59.5,20),(50,20),(38.5,20),(30.5,26.5),(30.5,35.2),(30.5,45.5),(40,48),(50,50)])
LOW = 100 - TOP[::-1]  # from the middle to the tail
cnt = lambda n: int(n / G ** 1.5)
bgc = ('#1a0f0c', '#0a0708')

if V == '1':  # the letter gathers out of stars; its shadow half blows away as dust
    n = cnt(5200); p, f, t, u = ribbon(TOP, n, 7, (1, 0)); splat(p, sizes(n), colours(n, GOLD, HOT, AMBER), rng.uniform(.5, 1.1, n))
    n = cnt(5200); p, f, t, u = ribbon(LOW, n, 7, (0, 1)); loose = np.clip((f - .42) / .58, 0, 1) ** 1.7
    p = p + np.stack([-np.abs(rng.normal(0, 1, n)) * 15, rng.normal(0, 1, n) * 6 - 5 * rng.random(n)], 1) * (loose * rng.random(n) ** 1.6)[:, None]
    splat(p, sizes(n), colours(n, TEAL, ICE, BLUE), rng.uniform(.45, 1., n) * (1 - .3 * loose))
    for k, rad in enumerate(() if PLAIN else (13, 19)):  # the voice leaves the letter
        a = np.radians(np.linspace(-36, 36, 40)); arc = np.stack([69 + rad * np.cos(a), 34 + rad * np.sin(a)], 1)
        p, f, t, u = ribbon(arc, cnt(420 + 160 * k), .95); m = len(p); splat(p, sizes(m), colours(m, GOLD, HOT, AMBER), rng.uniform(.5, 1, m) * (.95 - .2 * k))
    if not PLAIN: dust(260, GOLD, (4, 96, 4, 96), .3); bgc = ('#22130f', '#090609')
if V == '2':  # a spoken phrase of stars and the shadow behind it
    b = bez([(50,19),(67,19),(80,30.5),(80,45),(80,59.5),(67,71),(50,71),(46.4,71),(43,70.5),(39.8,69.5),(36,73.1),(30.5,75.5),(24.2,75.7),(23,75.7),(22.5,74.4),(23.3,73.5),(26,70.6),(27.6,67.3),(27.9,64.1),(22.9,59.5),(20,53),(20,45),(20,30.5),(33,19),(50,19)], 30)
    from matplotlib.path import Path
    front, back = b + [-7, -5], b + [9, 11]
    n = cnt(6500); q = np.stack([rng.uniform(5, 98, n), rng.uniform(5, 98, n)], 1); inside = Path(back).contains_points(q) & ~Path((front - 46) * 1.07 + 46).contains_points(q); q = q[inside]; m = len(q)
    splat(q, sizes(m), colours(m, TEAL, ICE, BLUE), rng.uniform(.4, .9, m))
    p, nrm, t, f = along(back, cnt(3400)); far = Path((front - 46) * 1.07 + 46).contains_points(p); p = p[~far]; m = len(p); k = np.clip((p[:, 0] + p[:, 1] - 120) / 40, 0, 1)
    splat(p + (rng.random((m, 2)) ** 3) * [9, 8] * k[:, None], sizes(m), colours(m, TEAL, ICE, BLUE), rng.uniform(.4, 1, m))
    p, nrm, t, f = along(front, cnt(3600)); m = len(p); splat(p + nrm * rng.normal(0, .75, m)[:, None], sizes(m), colours(m, GOLD, HOT, AMBER), rng.uniform(.5, 1.1, m))
    for i, h in enumerate((7, 14, 9.5, 17, 11)):
        x = 21.5 + i * 10.7; p, f, t, u = ribbon(np.linspace((x, 42 - h), (x, 38 + h), 9), cnt(150 + h * 34), 2.5); m = len(p); splat(p, sizes(m), colours(m, GOLD, HOT, HOT, .35), rng.uniform(.6, 1.2, m))
    dust(200, GOLD, (4, 96, 4, 96), .28); bgc = ('#10182c', '#070810')
if V == '3':  # above the water line the voice, below it its reflection breaking into ripples
    S = np.vstack([TOP, LOW[1:]]); H = 57.5; P = (S - [50, 50]) * .62 + [50, 33]
    n = cnt(7000); p, f, t, u = ribbon(P, n, 4.9); splat(p, sizes(n), colours(n, GOLD, HOT, AMBER), rng.uniform(.5, 1.1, n))
    n = cnt(6000); p, f, t, u = ribbon(P, n, 4.9); y = 2 * H - p[:, 1]; d = (y - H) / 45; y = H + (y - H) * .74
    x = p[:, 0] + np.sin(y * 1.9) * 2.6 * d + rng.normal(0, 1, n) * 3.2 * d ** 1.5; keep = rng.random(n) < (1 - .45 * d) * (.62 + .38 * np.sin(y * 1.9 + 1))
    q = np.stack([x, y], 1)[keep]; m = len(q); splat(q, sizes(m), colours(m, TEAL, ICE, BLUE), rng.uniform(.4, 1, m) * 1.05)
    m = cnt(900); x = 50 + rng.normal(0, 21, m); splat(np.stack([x, H + rng.normal(0, .35, m)], 1), sizes(m, 1.2, 5), colours(m, GOLD, HOT, HOT), rng.uniform(.3, 1, m))
    dust(170, GOLD, (4, 96, 3, 52), .4); bgc = ('#2a130a', '#090608')

yy, xx = np.mgrid[0:N, 0:N] / N
r = np.clip(np.hypot(xx - .5, (yy - .55)) / .72, 0, 1)[..., None]; back = hexc(bgc[0]) * (1 - r) + hexc(bgc[1]) * r
glow = sum(gaussian_filter(haze, (s, s, 0)) * w for s, w in ((9 * 1, 3.2), (34, 5.5)))
img = back + (1 - np.exp(-(canvas * 1.25 + glow * .16)))
img = np.clip(img, 0, 1) ** (1 / 2.2)
Image.fromarray((img * 255).astype(np.uint8)).resize((OUT, OUT), Image.LANCZOS).save(FILE)
