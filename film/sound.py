"""The soundtrack: our own tune on sampled instruments (FluidR3, MIT), and shop noises made here.
It reads film/time.js, so every sound lands on its movement.   python3 film/sound.py OUT.wav"""

import json
import subprocess
import sys

import mido
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
T = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", "import * as t from './film/time.js'; console.log(JSON.stringify({...t.T0, END: t.END, BEAT: t.BEAT, SLAM: t.SLAM, ROLL: t.ROLL}))"]))
BEAT, BAR, END = T["BEAT"], T["BEAT"] * 4, T["END"]
rng = np.random.default_rng(29)

# ------------------------------------------------------------------ the band

BAND = {  # name: (program, volume, pan, reverb)
    "bass": (32, 104, 64, 20), "chop": (24, 70, 40, 30), "pizz": (45, 98, 84, 52), "clarinet": (71, 88, 56, 48),
    "vibes": (11, 84, 78, 50), "marimba": (12, 92, 92, 40), "bassoon": (70, 92, 46, 44), "accordion": (21, 58, 96, 48),
    "glock": (9, 62, 74, 60), "strings": (48, 54, 64, 70), "drums": (40, 88, 64, 28), "timp": (47, 96, 60, 60),
}
notes = {name: [] for name in BAND}


def play(who, bar, beat, long, pitch, loud=80):
    """bar and beat from the top; an off-beat eighth swings."""
    whole, part = divmod(beat, 1)
    swung = whole + (0.62 if abs(part - 0.5) < 0.01 else part)
    for p in pitch if isinstance(pitch, (list, tuple)) else [pitch]:
        notes[who].append((bar * BAR + swung * BEAT + rng.normal(0, 0.006), long * BEAT * 0.94, p, int(np.clip(loud + rng.normal(0, 5), 8, 124))))


CHORD = {"Dm": (50, (62, 65, 69)), "A7": (45, (61, 64, 67)), "D": (50, (62, 66, 69)), "G": (43, (59, 62, 67)), "Em": (52, (59, 64, 67)), "Gm": (43, (58, 62, 67)), "Bm": (47, (59, 62, 66)), "Bb": (46, (58, 62, 65)), "D/F#": (42, (62, 66, 69)), "F#7": (42, (58, 61, 64))}


def rhythm(bar, chord, loud=1.0, parts="bcd", walk=None):
    low, tones = CHORD[chord]
    if "b" in parts:
        play("bass", bar, 0, 0.9, low - 12 if low > 47 else low, 88 * loud)
        play("bass", bar, 2, 0.8, (low - 5) if low - 5 >= 38 else low + 7, 80 * loud)
        if walk:
            play("bass", bar, 3, 0.45, walk[0], 74 * loud)
            play("bass", bar, 3.5, 0.45, walk[1], 74 * loud)
    if "c" in parts:
        for b in (1, 3):
            play("chop", bar, b, 0.28, tones, 66 * loud)
    if "p" in parts:
        for b, t in ((0, 0), (0.5, 1), (1, 2), (1.5, 1), (2, 0), (2.5, 1), (3, 2), (3.5, 1)):
            play("pizz", bar, b, 0.3, tones[t], (70 if b % 1 == 0 else 52) * loud)
    if "d" in parts:
        for b in range(4):
            play("drums", bar, b, 0.2, 51, (56 if b % 2 else 44) * loud)
            if b % 2:
                play("drums", bar, b, 0.2, 38, 58 * loud)
                play("drums", bar, b - 0.5 + 1, 0.1, 51, 34 * loud)
        play("drums", bar, 0, 0.2, 36, 58 * loud)


#        four bars: the tune. The liar sings it in minor, the honest one sings the same words in major.
TUNE = [[(0, 1, 74), (1, 0.5, "3"), (1.5, 0.5, 81), (2, 1, 80), (3, 0.9, 81)],
        [(0, 0.5, "3"), (0.5, 0.5, 76), (1, 1, 74), (2, 1.4, 73)],
        [(0, 1, 76), (1, 0.5, 79), (1.5, 0.5, "6"), (2, 1, 81), (3, 0.9, 79)],
        [(0, 0.5, "3"), (0.5, 0.5, 76), (1, 0.9, 73), (2, 1.7, 74)]]


def tune(who, bar, which, major, loud=84, up=0):
    for i, k in enumerate(which):
        for beat, long, p in TUNE[k]:
            p = {"3": 78 if major else 77, "6": 83 if major else 82}.get(p, p)
            play(who, bar + i, beat, long, p + up, loud)


# the shutters: a clock on the wall
for b in range(0, 3):
    rhythm(b, "Dm", 0.72 + 0.1 * b, "bp" if b < 2 else "bpc", (45, 49) if b == 2 else None)
for b, c, ch in ((3, "A7", 0), (4, "A7", 0)):
    rhythm(b, c, 0.95, "bpcd", (47, 49) if b == 4 else None)
for i, p in enumerate((57, 61, 64)):  # one note a shutter
    play("marimba", 3, i * 2, 1.2, (p + 12, p + 19), 92)
    play("strings", 3, i * 2, 1.9, (p, p + 12), 70 + 8 * i)

# one says it
for b, c in ((5, "Dm"), (6, "A7"), (7, "Dm")):
    rhythm(b, c, 0.82, "bcd")
tune("clarinet", 5, (0, 1, 3), False, 90, -12)
# two does it, and sings the same tune
for b, c in ((8, "D"), (9, "A7"), (10, "A7"), (11, "D")):
    rhythm(b, c, 0.86, "bcp")
tune("vibes", 8, (0, 1, 2, 3), True, 82)
tune("glock", 10, (2, 3), True, 46)
# three
play("bassoon", 12, 0, 2.6, 38, 62)
play("bassoon", 12, 3, 1.0, 37, 50)
play("pizz", 13, 0, 0.5, (50, 57), 60)

# everybody back: the clock again
for b, c in ((13, "Dm"), (14, "Gm"), (15, "A7")):
    rhythm(b, c, 0.9, "pbcd" if b > 13 else "p", (43, 44) if b == 15 else None)
tune("clarinet", 14, (2, 3), False, 74, -12)

# count the till
for k in range(20):
    b = 16 + k * 0.5 / 4
    if b < 18.3:
        play("pizz", 0, b * 4, 0.25, (57 if k % 2 else 50) + (0 if k < 8 else 1 if k < 14 else 3), 56 + k * 1.6)
play("strings", 16, 0, 9.4, (50, 56, 59), 52)
hit = lambda bar, beat, low, tones, loud=104: (play("timp", bar, beat, 1, low, loud), play("strings", bar, beat, 0.8, tones, loud), play("bassoon", bar, beat, 0.5, low + 12, loud), play("pizz", bar, beat, 0.4, tones, loud))
hit(18, 2, 38, (56, 59, 62, 68))
play("clarinet", 18, 3, 0.4, 68, 60), play("clarinet", 18, 3.5, 0.9, 67, 56)
hit(19, 2, 37, (55, 58, 61, 67), 94)
play("clarinet", 19, 3, 0.4, 67, 56), play("clarinet", 19, 3.5, 0.9, 66, 52)
for k in range(8):
    play("pizz", 20, 2 + k * 0.5, 0.25, (62, 66, 69, 74)[k % 4] + (12 if k > 3 else 0), 58 + k * 4)
play("strings", 20, 2, 5.6, (57, 62, 66), 48)
for k in range(8):
    play("glock", 22, k * 0.25, 0.3, 86 + (0, 2, 4, 5, 7, 9, 11, 12)[k], 44 + k * 5)

# the keys, then the whole street
hit(22, 2, 38, (62, 66, 69, 74), 100)
rhythm(23, "D", 0.95, "bcdp", (43, 44))
tune("glock", 23, (3,), True, 60)
for i, c in enumerate(("D", "A7", "A7", "D")):
    rhythm(24 + i, c, 1.0, "bcdp", (47, 49) if i == 0 else (49, 52) if i == 2 else None)
tune("accordion", 24, (0, 1, 2, 3), True, 86)
tune("clarinet", 24, (0, 1, 2, 3), True, 92, -12)
tune("marimba", 24, (0, 1, 2, 3), True, 70)

# somebody visits
VISIT = ("G", "D/F#", "Em", "A7", "G", "D/F#", "Em", "A7")
AIR = [[(0, 1.5, 83), (1.5, 0.5, 81), (2, 2, 79)], [(0, 1.5, 81), (1.5, 0.5, 79), (2, 2, 78)], [(0, 1.5, 79), (1.5, 0.5, 78), (2, 1, 76), (3, 1, 71)], [(0, 1, 73), (1, 1, 76), (2, 1.8, 81)],
       [(0, 1.5, 83), (1.5, 0.5, 81), (2, 2, 79)], [(0, 1.5, 81), (1.5, 0.5, 79), (2, 2, 78)], [(0, 1, 79), (1, 1, 78), (2, 1, 76), (3, 1, 74)], [(0, 1, 73), (1, 1, 76), (2, 1.8, 79)]]
for i, c in enumerate(VISIT):
    rhythm(28 + i, c, 0.78, "bcd")
    tones = CHORD[c][1]
    for k in range(8):
        play("marimba", 28 + i, k * 0.5, 0.4, (tones + (tones[0] + 12,))[(0, 2, 1, 3, 2, 1, 3, 2)[k]], 58 if k % 2 else 72)
    for beat, long, p in AIR[i]:
        play("vibes", 28 + i, beat, long, p, 66)

# ten cheats, on tiptoe
for i, c in enumerate(("Dm", "A7", "A7", "Dm")):
    rhythm(36 + i, c, 0.74, "bc")
    for k in (0.5, 1.5, 2.5, 3.5):
        play("drums", 36 + i, k, 0.1, 37, 40)
tune("bassoon", 36, (0, 1, 2, 3), False, 92, -24)
tune("pizz", 36, (0, 1, 2, 3), False, 62, -12)
for k in range(10):  # a step down for every shutter
    low = 62 - k
    play("strings", 40, k * 0.5, 0.35, (low, low + 6, low + 9), 78 + k * 3)
    play("timp", 40, k * 0.5, 0.4, 50 - k if k < 9 else 38, 76 + k * 4)
    play("marimba", 40, k * 0.5, 0.3, (low + 12, low + 21), 84)
play("clarinet", 41, 3, 0.5, 69, 70), play("clarinet", 41, 3.5, 0.5, 73, 72)
for b, c in ((42, "D"),):
    rhythm(b, c, 0.9, "bcdp", (47, 45))
tune("clarinet", 42, (3,), True, 84, -12)
tune("glock", 42, (3,), True, 54)

# school
for i, c in enumerate(("G", "A7", "D", "Bm", "Em", "A7")):
    rhythm(43 + i, c, 0.8, "bcp")
    top = CHORD[c][1]
    for beat, t in ((0, 0), (1, 1), (2, 2), (3, 1)):
        play("glock", 43 + i, beat, 0.8, top[t] + 24, 52)
        play("vibes", 43 + i, beat + 0.5, 0.5, top[(t + 1) % 3] + 12, 48)

# home
for i, c in enumerate(("G", "A7")):
    rhythm(49 + i, c, 0.95 + 0.1 * i, "bcdp", (45, 47) if i == 0 else (47, 49))
    play("strings", 49 + i, 0, 3.9, tuple(t + 12 * i for t in CHORD[c][1]), 64 + 14 * i)
for k in range(8):
    play("drums", 50, k * 0.5, 0.1, 38, 40 + k * 8)
for i, c in enumerate(("D", "A7")):
    rhythm(51 + i, c, 1.08, "bcdp", (43, 45) if i == 0 else None)
tune("accordion", 51, (0, 3), True, 92)
tune("clarinet", 51, (0, 3), True, 98, -12)
tune("marimba", 51, (0, 3), True, 74)
tune("glock", 51, (0, 3), True, 50)
play("strings", 51, 0, 7.6, (62, 66, 69), 60)
hit(53, 0, 38, (62, 66, 69, 74), 106)
play("vibes", 53, 0, 3.6, (74, 78, 81, 86), 70)
play("bass", 53, 0, 2, 38, 100)


def band():
    mid = mido.MidiFile(ticks_per_beat=960)
    tick = 960 / BEAT
    for ch, (name, (program, volume, pan, wet)) in enumerate(BAND.items()):
        c = 9 if name == "drums" else ch if ch < 9 else ch + 1
        events = [(0, 0, mido.Message("program_change", channel=c, program=program)), (0, 0, mido.Message("control_change", channel=c, control=7, value=volume)),
                  (0, 0, mido.Message("control_change", channel=c, control=10, value=pan)), (0, 0, mido.Message("control_change", channel=c, control=91, value=wet))]
        for at, long, p, loud in notes[name]:
            events += [(max(0, at), 2, mido.Message("note_on", channel=c, note=int(p), velocity=loud)), (max(0, at) + max(0.05, long), 1, mido.Message("note_off", channel=c, note=int(p)))]
        track, last = mido.MidiTrack(), 0
        if ch == 0:
            track.append(mido.MetaMessage("set_tempo", tempo=int(BEAT * 1e6)))
        for at, _, m in sorted(events, key=lambda e: (e[0], e[1])):
            now = int(at * tick)
            track.append(m.copy(time=now - last))
            last = now
        mid.tracks.append(track)
    mid.save("/tmp/band.mid")
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.55", "-r", str(SR), "-o", "synth.reverb.room-size=0.42", "-o", "synth.reverb.level=0.55", "-o", "synth.chorus.active=0", "-F", "/tmp/band.wav", "/usr/share/sounds/sf2/FluidR3_GM.sf2", "/tmp/band.mid"], check=True)
    _, a = wavfile.read("/tmp/band.wav")
    return a.astype(np.float64) / 32768


# ------------------------------------------------------------------ the shop

N = int((END + 1) * SR)
shop = np.zeros((N, 2))


def put(at, a, loud=1.0, pan=0.0):
    i = int(at * SR)
    if i < 0 or i >= N:
        return
    a = a[: N - i] * loud
    shop[i : i + len(a), 0] += a * np.cos((pan + 1) * np.pi / 4) * 1.2
    shop[i : i + len(a), 1] += a * np.sin((pan + 1) * np.pi / 4) * 1.2


secs = lambda s: np.arange(int(s * SR)) / SR
hiss = lambda s: rng.normal(0, 1, int(s * SR))
band_pass = lambda a, lo, hi, order=2: sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), a)
low_pass = lambda a, hi, order=2: sosfilt(butter(order, hi, "low", fs=SR, output="sos"), a)


def rattle(long, slats, loud=1.0):
    out = np.zeros(int((long + 0.3) * SR))
    for k in range(slats):
        at = long * (k / slats) ** 0.96 + rng.normal(0, 0.004)
        t = secs(0.09)
        f = rng.uniform(0.9, 1.1)
        tick = band_pass(hiss(0.09), 900 * f, 3800 * f) * np.exp(-t * 62) + 0.5 * np.sin(2 * np.pi * 412 * f * t) * np.exp(-t * 48) + 0.3 * np.sin(2 * np.pi * 1190 * f * t) * np.exp(-t * 70)
        i = max(0, int(at * SR))
        out[i : i + len(tick)] += tick[: len(out) - i] * rng.uniform(0.6, 1)
    t = secs(long + 0.3)
    rumble = low_pass(hiss(long + 0.3), 190) * np.minimum(1, t / 0.1) * np.clip((long + 0.25 - t) / 0.25, 0, 1)
    return (out * 0.4 + rumble * 1.4) * loud


def slam():
    t = secs(1.4)
    boom = np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 26)) / 26 * 6)) * np.exp(-t * 9)
    clang = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * d) for f, a, d in ((187, 0.5, 9), (311, 0.4, 11), (523, 0.32, 13), (873, 0.22, 16), (1460, 0.16, 21), (2480, 0.1, 28)))
    crash = band_pass(hiss(1.4), 700, 5200) * np.exp(-t * 26)
    return boom * 1.0 + clang * 0.5 + crash * 0.42


def shut(at, pan=0.0, loud=1.0):
    fall = rattle(T["SLAM"], 13, 0.55)
    put(at - T["SLAM"], fall * np.linspace(0.4, 1.1, len(fall)), loud * 0.7, pan)
    put(at, slam(), loud, pan)


def bell(f=2093, loud=1.0):
    t = secs(1.3)
    return loud * sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 0.5, 4), (2.01, 0.25, 6), (2.99, 0.12, 9), (4.2, 0.08, 14)))


def till(at, pan=0.2):
    t = secs(0.12)
    put(at, band_pass(hiss(0.12), 500, 2600) * np.exp(-t * 40), 0.5, pan)
    put(at + 0.05, bell(), 0.34, pan)
    put(at + 0.14, low_pass(hiss(0.12), 700) * np.exp(-t * 30), 0.7, pan)


def jingle(at, n=9, loud=0.3, spread=0.5, pan=0.0):
    for k in range(n):
        t = secs(0.5)
        f = rng.uniform(2700, 6200)
        put(at + spread * (k / n) ** 1.2 + rng.uniform(0, 0.03), sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 0.4, 13), (1.52, 0.3, 17), (2.36, 0.2, 24))), loud * rng.uniform(0.5, 1), pan + rng.uniform(-0.2, 0.2))


VOWEL = ((730, 1090), (570, 840), (530, 1840), (390, 1990), (640, 1190), (440, 1020))


def mumble(at, text, pitch, pan=0.0, loud=0.5, boxed=False):
    """People here do not speak. They mumble, one small sound a syllable."""
    words = text.split()
    t0 = at + 0.04
    for w, word in enumerate(words):
        for s in range(max(1, round(len(word) / 3.4))):
            long = rng.uniform(0.075, 0.105)
            t = secs(long)
            f0 = pitch * (1 + 0.1 * np.sin(w * 1.7 + s)) * (1.12 if w == len(words) - 1 and text.endswith("?") else 1) * (1 + 0.05 * np.sin(2 * np.pi * 6 * t))
            saw = 2 * ((np.cumsum(f0) / SR) % 1) - 1
            a, b = VOWEL[rng.integers(len(VOWEL))]
            v = band_pass(saw, a * 0.84, a * 1.18) + 0.55 * band_pass(saw, b * 0.9, b * 1.12)
            if boxed:
                v = band_pass(v, 260, 1500)
            put(t0, v * np.sin(np.pi * np.minimum(1, t / long)) ** 0.7, loud, pan)
            t0 += long + rng.uniform(0.006, 0.02)
        t0 += 0.035


def steps(at, n, pan=0.0, loud=0.24, pace=0.34):
    for k in range(n):
        t = secs(0.09)
        put(at + k * pace, (low_pass(hiss(0.09), 420) * np.exp(-t * 60) + 0.25 * band_pass(hiss(0.09), 1200, 3200) * np.exp(-t * 90)), loud * (0.6 + 0.4 * (k / max(1, n - 1))), pan)


def printing(at):
    for k in range(9):
        t = secs(0.06)
        put(at + 1.05 * k / 9, band_pass(hiss(0.06), 2200, 5200) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 95 * t))) * np.minimum(1, t / 0.004) * np.clip((0.06 - t) / 0.02, 0, 1), 0.26, 0.15)


def whoosh(at, long, loud=0.4):
    t = np.linspace(0, 1, int(long * SR))
    a = hiss(long)
    put(at, (band_pass(a, 200, 900) * np.sin(np.pi * t) ** 2 + 0.5 * band_pass(a, 900, 3200) * np.sin(np.pi * t) ** 5), loud)


def pop(at, high=False, pan=0.0):
    t = secs(0.08)
    f = (620 if high else 440) * (1 + 0.5 * t / 0.08)
    put(at, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 55), 0.3, pan)


# the street itself: air, and a bird or two
t = secs(END + 1)
air = low_pass(hiss(END + 1), 420, 2)
put(0, air * (0.8 + 0.2 * np.sin(t * 0.4)), 0.035, -0.4)
put(0, low_pass(hiss(END + 1), 420, 2), 0.035, 0.4)
for at in (0.6, 1.5, 7.2, 30.4, 50.2, 74.8, 103.8):
    for k in range(rng.integers(2, 5)):
        u = secs(0.07)
        put(at + k * 0.11, np.sin(2 * np.pi * np.cumsum(3400 + 900 * np.sin(np.pi * u / 0.07) + rng.uniform(-200, 200)) / SR) * np.sin(np.pi * u / 0.07), 0.035, rng.uniform(-0.8, 0.8))

for i, at in enumerate(T["rise"]):
    put(at, rattle(T["ROLL"], 26), 0.5, (-0.5, 0, 0.5)[i])
ASK = "This mixer jar is not for me. Can I get my money back?"
steps(T["ask1"] - 1.4, 4), mumble(T["ask1"], ASK, 128, -0.2), mumble(T["say1"], "₹600 is back with you.", 205, 0.15, 0.55, True)
steps(T["ask2"] - 1.2, 4), mumble(T["ask2"], ASK, 128, -0.2), pop(T["look2"], pan=0.3), pop(T["pay2"], True, 0.3), till(T["pay2"] + 0.2), mumble(T["say2"], "₹600 is back with you.", 175, 0.15, 0.55, True)
steps(T["hello"] - 1.5, 4), mumble(T["hello"], "Hello?", 128, -0.2)
for k in range(2):  # fast asleep
    u = secs(1.0)
    put(T["hello"] - 0.9 + k * 1.75, band_pass(hiss(1.0), 180, 620) * np.sin(np.pi * u) ** 1.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 27 * u)), 0.42, 0.2)
printing(T["paper1"]), shut(T["slam1"], -0.3), shut(T["slam3"], 0.3), printing(T["paper2"])
bell_at = T["paper2"] + 1.1
put(bell_at, bell(1568), 0.16)
jingle(T["throw"] + 0.05, 12, 0.24, 0.9), jingle(T["keys"], 9, 0.34, 0.3)
for at, ask, tell, a, b in ((T["askClinic"], "I would like to see Dr Haddad on Mon at 14:00.", "You are booked.", 205, 190), (T["askVan"], "Maple Canteen is waiting on paint cans.", "It is on the van.", 122, 168)):
    mumble(at, ask, a, -0.2, 0.4), pop(at + 1.75, True, 0.3), mumble(at + 2.5, tell, b, 0.15, 0.45, True)
put(T["askClinic"] - 3, rattle(T["ROLL"], 26), 0.2, 0.6), put(T["askVan"] - 3, rattle(T["ROLL"], 26), 0.3, 0.6)
put(T["visit"] + 0.5, rattle(T["ROLL"], 26), 0.5), shut(T["visitOut"], 0, 0.7)
for i, at in enumerate(T["slams"]):
    shut(at, -0.5 + i * 0.1, 0.72)
put(T["train"] + 0.5, rattle(T["ROLL"], 26), 0.5), shut(T["trainOut"], 0, 0.7)
whoosh(T["home"] + 0.4, T["end"] - T["home"] - 0.6, 0.5)
jingle(T["end"] + 0.2, 7, 0.24, 0.5), jingle(T["END"] - 2.0, 9, 0.3, 0.45)

# sounds inside the two pages, at the moments they really happened
try:
    for at, what in json.load(open("film/takes/sounds.json")):
        {"till": till, "keys": lambda x: jingle(x, 9, 0.3, 0.4), "print": printing, "slam": lambda x: shut(x, 0, 0.7), "click": lambda x: pop(x), "ask": lambda x: mumble(x, "Can I get my money back?", rng.uniform(120, 210), -0.2, 0.34), "say": lambda x: mumble(x, "It is back with you.", 180, 0.15, 0.4, True)}[what](at)
except FileNotFoundError:
    print("no page sounds yet")

# one small room for all of it
u = secs(0.5)
room = np.stack([hiss(0.5) * np.exp(-u * 13), hiss(0.5) * np.exp(-u * 13)], 1)
room = np.stack([band_pass(room[:, c], 200, 5000) for c in (0, 1)], 1)
room /= np.sqrt((room**2).sum(0))
wet = np.stack([fftconvolve(shop[:, c], room[:, c])[:N] for c in (0, 1)], 1)
music = band()
mix = np.zeros((N, 2))
n = min(N, len(music))
mix[:n] += music[:n] * 1.0
mix += (shop + wet * 0.3) * 0.5
fade = np.clip((END - np.arange(N) / SR) / 1.2, 0, 1)
mix = np.tanh(mix[: int(END * SR)] * 1.15 * fade[: int(END * SR), None]) / 1.15
wavfile.write("/tmp/mix.wav", SR, (mix / max(1, np.abs(mix).max()) * 32000).astype(np.int16))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", "/tmp/mix.wav", "-af", "loudnorm=I=-15:TP=-1.6:LRA=11", "-ar", str(SR), sys.argv[1]], check=True)
print(subprocess.run(["ffmpeg", "-i", sys.argv[1], "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr[-620:])
rms = lambda a: 20 * np.log10(np.sqrt((a**2).mean()) + 1e-9)
print("music / shop by eight bars (dB):", " ".join(f"{rms(music[int(b * BAR * SR):int((b + 6) * BAR * SR)]):.0f}/{rms(shop[int(b * BAR * SR):int((b + 6) * BAR * SR)] * 0.5):.0f}" for b in range(0, 54, 6)))
