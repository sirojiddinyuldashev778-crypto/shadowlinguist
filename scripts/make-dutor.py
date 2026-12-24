"""Makes the background music: a slow dutar piece composed for this site and played by a string model.

No recording is used, so nobody else holds rights in it. The dutar's two strings are plucked-string models
(Karplus-Strong) with a wooden body and a hall. Usage: python3 make-dutor.py out.wav [--voice]
--voice adds a soft wordless choir-like background. Needs numpy and scipy.
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
BEAT = 60 / 58
A3 = 220.0
rng = np.random.default_rng(7)

# The melody: (semitones above A3, beats)
A = [(7, 2), (5, 1), (3, 1), (5, 1.5), (3, .5), (2, 1), (0, 1), (2, 1), (3, 1), (5, 1.5), (2, .5), (0, 4)]
B = [(0, 1), (3, 1), (7, 2), (10, 1.5), (8, .5), (7, 2), (5, 1), (7, .5), (5, .5), (3, 1), (2, 1), (0, 4)]
C = [(12, 2), (10, 1), (7, 1), (10, 1.5), (12, .5), (14, 1), (12, 1), (15, 1.5), (14, .5), (12, 1), (10, 1), (7, 4)]
D = [(10, 1), (8, 1), (7, 2), (5, 1.5), (7, .5), (8, 1), (7, 1), (5, 1), (3, 1), (2, 1), (3, .5), (2, .5), (0, 4)]
END = [(3, 1), (2, 1), (0, 6)]
FORM = [([(0, 4), (0, 4)], .55), (A, .8), (B, .85), (A, .75), (C, 1.), (D, .9), (A, .65), (END, .5)]
DRONE = A3 * 2 ** (-5 / 12)


def pluck(freq, seconds, velocity, slide=0.0, vibrato=0.0):
    """One string: a noise burst fed through a damped delay line; silk strings lose their high tones quickly."""
    n = int(seconds * SR)
    soft = .42  # share of the neighbouring sample in the loop: the string's own damping
    period = SR / freq - soft
    whole = int(period)
    part = period - whole
    loss = 10 ** (-3 / (freq * 4.6 * (220 / freq) ** .55))
    a = np.zeros(whole + 3)
    a[0] = 1
    a[whole:] -= np.convolve([1 - part, part], [1 - soft, soft]) * loss
    burst = rng.uniform(-1, 1, whole)
    burst = lfilter([1], [1, -(.72 - .2 * velocity)], burst)  # the flesh of the finger, not a nail
    at = int(whole * .19)  # plucking place
    x = np.zeros(n)
    x[:whole] = burst - burst.mean()
    x[at:at + whole] -= .85 * (burst - burst.mean())
    y = lfilter([1], a, x)
    if slide or vibrato:
        t = np.arange(n) / SR
        cents = slide * np.exp(-t / .045) + vibrato * np.sin(2 * np.pi * 4.6 * t) * np.clip((t - .35) / .8, 0, 1)
        y = np.interp(np.cumsum(2 ** (cents / 1200)), np.arange(n), y)
    y *= np.minimum(1, np.arange(n)[::-1] / (.06 * SR))
    return y * velocity / (np.sqrt(np.mean(y[:SR // 5] ** 2)) + 1e-9)


def band(order, freqs, kind, x):
    return sosfilt(butter(order, freqs, kind, fs=SR, output='sos'), x)


def body(x):
    """The mulberry-wood bowl: a few broad resonances."""
    out = .5 * x
    for f, q, g in [(185, 5, .5), (390, 6, .45), (720, 5, .3), (1500, 3, .22)]:
        w = 2 * np.pi * f / SR
        al = np.sin(w) / (2 * q)
        out += g * lfilter([al / (1 + al), 0, -al / (1 + al)], [1, -2 * np.cos(w) / (1 + al), (1 - al) / (1 + al)], x)
    return band(2, 6500, 'low', band(2, 90, 'high', out))


def hall(x, seconds=2.6):
    t = np.arange(int(seconds * SR)) / SR
    wet = []
    for _ in range(2):
        ir = rng.normal(size=len(t)) * np.exp(-t * 6.9 / seconds) * np.clip(t / .025, 0, 1)
        ir = band(1, [220, 3800], 'band', ir)
        wet.append(fftconvolve(x, ir / np.sqrt(np.sum(ir ** 2)))[:len(x)])
    return np.stack(wet, 1)


def choir(chords, n):
    """A wordless 'oo' far behind the strings."""
    out = np.zeros(n)
    for start, length, notes in chords:
        t = np.arange(int((length + 1.6) * SR)) / SR
        shape = np.sin(np.pi * t / t[-1]) ** .8
        i = int(start * SR)
        for semis in notes:
            for _ in range(4):
                f = A3 * 2 ** ((semis + rng.normal(0, .06)) / 12)
                sway = np.sin(2 * np.pi * rng.uniform(4.4, 5.4) * t + rng.uniform(0, 6))
                phase = 2 * np.pi * np.cumsum(f * (1 + .004 * sway)) / SR
                for k in range(1, 8):
                    vowel = np.exp(-((k * f - 370) / 190) ** 2) + .35 * np.exp(-((k * f - 850) / 160) ** 2) + .03
                    e = min(n, i + len(t))
                    out[i:e] += (np.sin(k * phase + rng.uniform(0, 6)) * vowel / k * shape)[:e - i]
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-9)


total = sum(b for part, _ in FORM for _, b in part) * BEAT + 5
N = int(total * SR)
left, right = np.zeros(N), np.zeros(N)


def add(track, at, sound):
    i = int(max(0, at) * SR)
    e = min(N, i + len(sound))
    track[i:e] += sound[:e - i]


now, chords = .3, []
for part, level in FORM:
    start = now
    for k, (semis, beats) in enumerate(part):
        f = A3 * 2 ** (semis / 12)
        long = beats >= 1.5
        at = now + rng.normal(0, .008)
        v = level * rng.uniform(.9, 1.05) * (1 if k % 2 == 0 else .88)
        if long and k and semis:  # a quick touch of the note above, as dutar players do
            add(left, at - .085, pluck(f * 2 ** (2 / 12), .25, v * .4))
        add(right, at - .014, pluck(DRONE, 3.4, v * .5))
        add(left, at, pluck(f, min(4.8, beats * BEAT + 1.3), v, slide=-35 if long else 0, vibrato=9 if long else 0))
        # Light strokes of both strings keep the slow pulse under long notes
        for s in np.arange(1, beats - .4, .5 if beats >= 4 else 1):
            w = level * (.3 if s % 1 == 0 else .17) * rng.uniform(.85, 1.1)
            when = now + s * BEAT + rng.normal(0, .01)
            add(right, when, pluck(DRONE, 2.6, w))
            add(left, when + .018, pluck(f, 2.2, w * .8))
        now += beats * BEAT
    length = now - start
    for q in range(max(1, round(length / (8 * BEAT)))):
        chords.append((start + q * 8 * BEAT, 8 * BEAT, (-12, -5, 0) if q % 2 == 0 else (-12, -5, 3)))

strings = body(left), body(right)
mono = strings[0] + strings[1]
mix = np.stack([.62 * strings[0] + .42 * strings[1], .46 * strings[0] + .6 * strings[1]], 1)
mix += .33 * hall(mono)
if '--voice' in sys.argv:
    pad = choir(chords, N)
    mix += .22 * np.sqrt(np.mean(mono ** 2)) * (.5 * pad[:, None] + hall(pad))
t = np.arange(N) / SR
mix *= (np.clip(t / .4, 0, 1) * np.clip((t[-1] - t) / 4, 0, 1))[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.15) * .8
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
print(f'{total:.0f} s')
