# Sound for reel 9: a tense opening (pace-clock ticks, rain, a racing heartbeat), near silence for
# "some kudos... that's it", then a drop into a confident beat for how LIMITLINE works, and a lift
# on the end card. If the voiceover (voice.mp3 in this folder) is present, it is placed at VO
# seconds and the music ducks under it. Without it, this writes the music bed alone.
import os, sys, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
from sfx import SR, Mix, kick, hat, clap, snap, whoosh, boom, chime, blip, tick, pad, riser, saw_bass, lp, hp, t_, note  # noqa: E402
import numpy as np
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
DUR, VO = 27.8, 0.3
v = lambda x: x + VO  # voice time -> video time

m = Mix(DUR, seed=909)

# ---- the grind (0 - 5.45 voice time) ----
m.add(pad([note("D1"), note("A1"), note("D2")], v(5.6), 1.0, attack=0.4, release=0.6, dark=0.03), 0.0, 0.6)
for i in range(4):  # pace clock ticks over the pool
    m.add(tick(m, 0.03), v(0.1 + i * 0.5), 0.5, pan=-0.3)
    m.add(blip(2400, 0.04), v(0.1 + i * 0.5), 0.08)
rain = hp(m.noise(1.7), 0.35) * 0.5 + lp(m.noise(1.7), 0.05) * 0.8
rain *= np.minimum(1, t_(1.7) / 0.05) * np.minimum(1, (1.7 - t_(1.7)) / 0.1)
m.add(rain, v(1.9), 0.35)
m.add(boom(m, 0.9), v(1.95), 0.45)  # thunder-ish hit on the cut to the ride
for i in range(6):  # racing heartbeat on the brick run (lub-dub)
    at = v(3.55 + i * 0.34)
    m.add(kick(0.25, 60, 42), at, 0.85); m.add(kick(0.2, 50, 40), at + 0.11, 0.5)
for c in (1.9, 3.5, 5.45):  # a whoosh into each cut
    m.add(whoosh(m, 0.35), v(c) - 0.3, 0.3)
m.add(riser(m, 1.6, 80, 2.0), v(3.85), 0.18)

# ---- "some kudos... that's it" (5.45 - 9.36) ----
m.add(chime(note("E6"), 0.5, 9), v(5.75), 0.18); m.add(chime(note("B5"), 0.5, 9), v(5.83), 0.14)  # notification
m.add(chime(note("C6"), 0.3, 14), v(7.55), 0.1)  # the kudos "tink"
t = t_(1.2); f = 180 * np.exp(-t * 0.8)
womp = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.5)
m.add(womp, v(8.45), 0.35)

# ---- the turn: LIMITLINE pays you back (9.36) ----
m.add(riser(m, 0.8, 150, 2.5), v(8.6), 0.3)
m.add(boom(m, 2.0), v(9.38), 1.0); m.add(snap(m), v(9.38), 0.8)
for i, n in enumerate(("D5", "F#5", "A5", "D6")):
    m.add(chime(note(n), 1.4, 3), v(9.45) + i * 0.05, 0.12)
B = 60 / 118
roots = ["D2", "B1", "G1", "A1"]
k = 0; at = v(9.38)
while at < v(21.5):
    m.add(kick(), at, 0.8)
    if k % 2 == 1: m.add(clap(m), at, 0.28)
    m.add(hat(m, 0.04), at + B / 2, 0.13, pan=0.35)
    if k % 4 == 3: m.add(hat(m, 0.03), at + B * 0.75, 0.08, pan=-0.35)
    m.add(saw_bass(note(roots[(k // 4) % 4]), B * 0.9, 0.04), at, 0.33)
    at += B; k += 1
m.add(pad([note("D3"), note("F#3"), note("A3")], v(21.5) - v(9.4), 0.5, attack=1.0, dark=0.04), v(9.4), 0.35)

# ---- how it works ----
m.add(whoosh(m, 0.4), v(11.15), 0.3, pan=0.5)                     # quest card in
for i in range(8): m.add(tick(m), v(12.25 + i * 0.1), 0.25, pan=0.2)  # distance counting
m.add(blip(1700, 0.06), v(13.72), 0.3)                            # tick
for i, n in enumerate(("A5", "D6", "F#6")): m.add(chime(note(n), 0.6, 7), v(13.85) + i * 0.06, 0.1)  # +10
m.add(whoosh(m, 0.45), v(14.15), 0.3, pan=-0.4)                   # post card up
m.add(boom(m, 0.8), v(16.56), 0.55); m.add(snap(m), v(16.56), 0.6)  # x2 stamp
for i, n in enumerate(("D6", "F#6", "A6", "D7")): m.add(chime(note(n), 0.7, 6), v(16.6) + i * 0.05, 0.09)
for i, g in enumerate((17.95, 18.12, 18.3, 18.45)):             # gear lands
    m.add(kick(0.3, 150, 50), v(g + 0.45), 0.6); m.add(snap(m), v(g + 0.45), 0.35)
for c in (19.12, 19.82): m.add(whoosh(m, 0.4, up=False), v(c) - 0.05, 0.3)  # brand cards drop
m.add(chime(note("A6"), 1.0, 4), v(20.72), 0.12); m.add(chime(note("D7"), 1.0, 4), v(20.76), 0.1)

# ---- end card ----
m.add(whoosh(m, 0.4), v(21.25), 0.35)
m.add(boom(m, 2.2), v(21.55), 0.75)
m.add(pad([note("D2"), note("A2"), note("D3"), note("F#3"), note("A3")], DUR - v(21.5), 1.3, attack=0.6, release=1.2), v(21.5), 0.55)
for i, n in enumerate(("D5", "F#5", "A5", "D6")): m.add(chime(note(n), 1.6, 3), v(21.8) + i * 0.05, 0.1)
m.add(blip(1400, 0.1), v(23.0), 0.25); m.add(chime(note("A5"), 0.8, 5), v(23.02), 0.12)  # waitlist pill
m.add(chime(note("D6"), 0.9, 5), v(24.5), 0.1)                     # link in bio
B2 = 60 / 118; at = v(21.55); k = 0
while at < DUR - 1.0:  # a lighter beat under the end card
    m.add(kick(0.35, 90, 45), at, 0.45)
    m.add(hat(m, 0.03), at + B2 / 2, 0.08, pan=0.3)
    at += B2; k += 1

# ---- mix: music, then the voice on top with the music ducked under it ----
music = np.stack([m.L, m.R], 1)
music /= np.max(np.abs(music)) + 1e-9
music = np.tanh(music * 1.3) / np.tanh(1.3)
n = len(music)
out = music * 0.85
voice_path = next((os.path.join(HERE, f) for f in ("voice.mp3", "voice.wav") if os.path.exists(os.path.join(HERE, f))), None)
if voice_path:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", voice_path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    vo = np.frombuffer(raw, dtype="<f4").astype(np.float64)
    vo /= np.max(np.abs(vo)) + 1e-9
    track = np.zeros(n)
    i = int(VO * SR); j = min(n, i + len(vo)); track[i:j] = vo[: j - i]
    # duck: follow the voice's loudness (smoothed), pull the music down ~11 dB while he talks
    win = int(0.12 * SR)
    env = np.convolve(np.abs(track), np.ones(win) / win, mode="same")
    env = np.minimum(1, env / (np.percentile(env[env > 1e-4], 60) + 1e-9))
    rel = int(0.25 * SR)
    env = np.convolve(env, np.ones(rel) / rel, mode="same")  # slower release so it doesn't pump
    duck = 1 - 0.72 * np.clip(env * 1.6, 0, 1)
    out = music * 0.55 * duck[:, None] + track[:, None] * 0.95
    print("voice mixed:", os.path.basename(voice_path), f"{len(vo) / SR:.2f}s at {VO}s")
else:
    print("no voice.mp3 yet: wrote the music bed only")
fade = np.minimum(1, (DUR - np.arange(n) / SR) / 0.5)[:, None]
out = out * fade
out /= max(1.0, np.max(np.abs(out)) / 0.95)
with wave.open(os.path.join(HERE, "sound.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print("ok")
