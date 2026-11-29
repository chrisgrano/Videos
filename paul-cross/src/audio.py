# Builds the soundtrack: narration + synthesized ambient score + SFX.
import json, subprocess, numpy as np
SR = 48000
T = json.load(open('src/timing.json'))
total = T['_total']; N = int(total * SR) + SR
C = lambda s, l=0: T[s]['start'] + l
rng = np.random.default_rng(3)

def load(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.float32).astype(np.float64)

voice = np.zeros(N)
for s in [k for k in T if not k.startswith('_')]:
    a = load(f'audio/raw/{s}.mp3'); i = int(T[s]['start'] * SR); voice[i:i + len(a)] += a
voice *= 0.89 / max(1e-9, np.max(np.abs(voice)))

t = np.arange(N) / SR
def note(f):  # midi->hz
    return 440 * 2 ** ((f - 69) / 12)

# ---- pad: chord list (time, midi notes) ----
D2, F2, A2, Bb2, C3, D3 = 38, 41, 45, 46, 48, 50
chords = [
    (0.0,   [50, 57, 62, 65]),         # Dm
    (C('s02_letter'), [46, 53, 58, 62, 65]),   # Bb
    (C('s03_creed'), [50, 57, 62, 65, 69]),    # Dm add
    (C('s04_clues'), [43, 50, 55, 58, 62]),    # Gm
    (C('s04_clues', 20), [46, 53, 58, 62]),    # Bb
    (C('s04_clues', 39), [45, 52, 57, 61, 64]),  # A (tension)
    (C('s05_corinth'), [50, 57, 62, 65]),      # Dm
    (C('s06_jerusalem'), [46, 53, 58, 62]),    # Bb
    (C('s06_jerusalem', 18), [48, 55, 60, 64]),  # C
    (C('s07_dates'), [41, 48, 53, 57, 60]),    # F
    (C('s08_older'), [43, 50, 55, 58, 62]),    # Gm
    (C('s09_scholars'), [46, 53, 58, 62, 65]),  # Bb
    (C('s10_check'), [41, 48, 53, 57, 60]),    # F
    (C('s10_check', 14), [48, 55, 60, 64, 67]),  # C
    (C('s11_chain'), [43, 50, 55, 58, 62]),    # Gm
    (C('s11_chain', 9.5), [45, 52, 57, 61, 64]),  # A
    (C('s11_chain', 18.7), [50, 57, 62, 66, 69, 74]),  # D major — the cross
    (C('s12_close', 7.3), [46, 53, 58, 62, 65]),  # Bb
    (C('s12_close', 13), [50, 57, 62, 66, 69]),  # D major
]
pad = np.zeros(N)
XF = 2.5
for i, (st, notes) in enumerate(chords):
    en = chords[i + 1][0] if i + 1 < len(chords) else total
    a, b = max(0, int((st - XF / 2) * SR)), min(N, int((en + XF / 2) * SR))
    tt = t[a:b]
    env = np.clip((tt - (st - XF / 2)) / XF, 0, 1) * np.clip(((en + XF / 2) - tt) / XF, 0, 1)
    env = np.sin(env * np.pi / 2) ** 2
    sig = np.zeros(b - a)
    for n in notes:
        f = note(n)
        for d in (-0.13, 0.0, 0.11):  # detuned chorus
            ph = rng.uniform(0, 6.28)
            ff = f * 2 ** (d / 12 / 4)
            sig += (np.sin(2 * np.pi * ff * tt + ph) + 0.28 * np.sin(4 * np.pi * ff * tt + ph) + 0.08 * np.sin(6 * np.pi * ff * tt)) / (1 + (n - 50) / 24)
    sig *= 1 + 0.15 * np.sin(2 * np.pi * 0.11 * tt + i)
    pad[a:b] += sig * env / len(notes)
# drone D
pad += 0.5 * np.sin(2 * np.pi * note(38) * t) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.05 * t))
pad += 0.25 * np.sin(2 * np.pi * note(26) * t)
# soften: one-pole lowpass
def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    # vectorized via lfilter-free approach: use scipy if available
    try:
        from scipy.signal import lfilter
        return lfilter([1 - a], [1, -a], x)
    except ImportError:
        for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
        return y
pad = lowpass(pad, 1400)
pad /= np.max(np.abs(pad))

# ---- bells / sfx ----
sfx = np.zeros(N)
def add(sig, at, gain=1.0):
    i = int(at * SR); j = min(N, i + len(sig)); sfx[i:j] += sig[:j - i] * gain
def bell(f, dur=4.0):
    tt = np.arange(int(dur * SR)) / SR
    parts = [(1, 1, 1.0), (2.76, .5, 1.6), (5.40, .25, 2.4), (8.93, .12, 3.5), (2.0, .3, 1.2)]
    s = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * k * 1.3) for r, a, k in parts)
    return s * np.minimum(1, tt / 0.004)
def whoosh(dur=1.6):
    n = int(dur * SR); x = rng.standard_normal(n); tt = np.arange(n) / n
    env = np.sin(np.pi * tt) ** 2
    return lowpass(x, 900) * env
def thud():
    n = int(1.2 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * (60 * tt + 40 * (1 - np.exp(-tt * 20)) / 20)) * np.exp(-tt * 6)
    s += 0.4 * lowpass(rng.standard_normal(n), 400) * np.exp(-tt * 18)
    return s
def swell(dur=5):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * note(m) * tt) for m in [62, 66, 69, 74, 78]) / 5
    env = (np.clip(tt / (dur * .45), 0, 1) ** 2) * np.clip((dur - tt) / (dur * .55), 0, 1)
    return lowpass(s, 2500) * env

add(bell(note(74)), 2.0, .5)                                   # opening
add(bell(note(69)), C('s01_hook', 9.6), .45)                    # cross glows
add(swell(4), T['s01_hook']['start'] + T['s01_hook']['dur'] - 1.0, .6)
add(bell(note(62), 6), T['s01_hook']['start'] + T['s01_hook']['dur'] + .5, .8)   # title
add(bell(note(74), 6), T['s01_hook']['start'] + T['s01_hook']['dur'] + .55, .35)
for s, l in [('s02_letter', -.6), ('s03_creed', -.8), ('s05_corinth', -1.0), ('s06_jerusalem', -.2), ('s07_dates', 0), ('s10_check', 1.6), ('s11_chain', 0), ('s12_close', -.8)]:
    add(whoosh(), C(s, l), .35)
for k, l in enumerate([3.1, 19.2, 27.5, 32.4]):                 # clue cards
    add(bell(note([69, 72, 74, 76][k]), 3), C('s04_clues', l), .3)
add(thud(), C('s04_clues', 41.45), 1.0)                          # wax seal
add(bell(note(62), 5), C('s04_clues', 41.5), .5)
add(bell(note(67)), C('s05_corinth', 6.2), .3)                   # AD 51
add(bell(note(65)), C('s06_jerusalem', 1.6), .3)                 # AD 35
add(bell(note(74), 3), C('s06_jerusalem', 18.1), .3)             # greek word
for i in range(15): add(bell(note(86), .8), C('s06_jerusalem', 25.7 + i * .1), .05)
add(bell(note(62)), C('s07_dates', 1.8), .35)                    # cross on timeline
add(bell(note(69), 3), C('s07_dates', 13.4), .3)                 # creed lands
add(bell(note(72), 3), C('s09_scholars', 13.6), .3)
for k, l in enumerate([2.0, 4.0, 9.8]): add(bell(note([62, 65, 69][k]), 3), C('s11_chain', l), .3)
add(swell(6), C('s11_chain', 13.4), .9)
add(bell(note(50), 8), C('s11_chain', 18.75), .8)                 # the cross
add(bell(note(62), 8), C('s11_chain', 18.8), .6)
add(bell(note(74), 6), C('s11_chain', 20.8), .4)                  # the tomb
add(bell(note(62), 8), C('s12_close', 13.1), .45)
add(bell(note(66), 8), C('s12_close', 13.15), .3)
sfx /= max(1e-9, np.max(np.abs(sfx)))

# ---- ducking ----
vpres = np.zeros(N)
for s in [k for k in T if not k.startswith('_')]:
    i, j = int(T[s]['start'] * SR), int((T[s]['start'] + T[s]['dur']) * SR); vpres[i:j] = 1
k = int(0.6 * SR); ker = np.hanning(k); ker /= ker.sum()
vpres = np.convolve(vpres, ker, mode='same')
music_gain = 0.20 - 0.11 * vpres                   # louder in gaps
fade = np.clip(t / 2.0, 0, 1) * np.clip((total - t) / 3.0, 0, 1)
mix = voice + pad * music_gain * fade + sfx * (0.30 - 0.08 * vpres) * fade
mix /= max(1.0, np.max(np.abs(mix)) / 0.97)
st = np.stack([mix, mix], 1).astype(np.float32)
# slight stereo width on pad/sfx
st[:, 0] += (0.02 * lowpass(rng.standard_normal(N), 300) * fade).astype(np.float32) * 0
open('build_audio.f32', 'wb').write(st.tobytes())
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'build_audio.f32', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'pcm_s16le', 'audio/soundtrack.wav'], check=True)
subprocess.run(['rm', '-f', 'build_audio.f32'])
print('ok', total)
