/**
 * Synthesises the bundled, royalty-free soundscapes used by the Audio Studio,
 * Guided Meditations and Mind Movie. Every loop is stereo, runs through a light
 * reverb, and is crossfaded so it repeats seamlessly with `player.loop = true`.
 *
 * Usage: npm run generate:audio
 * Requires ffmpeg on PATH (encodes AAC .m4a). Writes to assets/audio/.
 *
 * Every file is loudness-matched to TARGET_LUFS (EBU R128) and limited well below 0 dBFS
 * (about -2 dBTP after encoding). Phones resample and mix audio; files mastered right up to
 * 0 dBFS overshoot between samples there and crackle.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Full-band 48 kHz: 32 kHz cut the top off every sound and added encoder artefacts. */
const SR = 48000;
const LOOP_SECONDS = 60;
const FADE_SECONDS = 3;
/** 160 kbps AAC is near-transparent for these pads and noise beds (96 kbps swirled on rain and reverb tails). */
const BITRATE = '160k';
/** Integrated loudness of every bundled track (-14 LUFS: the streaming norm, with headroom for calm beds). */
const TARGET_LUFS = -14;
/** Sample-peak ceiling for the limiter (-3 dBFS), leaving room for AAC and resampling overshoot. */
const PEAK_LIMIT = 0.708;
/** Extra per-track shaping. Rain is filtered noise; its top end reads as hiss/static on phone speakers. */
const TRACK_FILTERS = {
  'soft-rain': 'lowpass=f=6500:poles=2,',
  'ocean-waves': 'lowpass=f=9000:poles=2,',
};
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'audio');
const TAU = Math.PI * 2;

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Deterministic PRNG so the generated files are identical on every run. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function onePole(cutoffHz) {
  const a = Math.exp((-TAU * cutoffHz) / SR);
  let y = 0;
  return (x) => (y = (1 - a) * x + a * y);
}

/** Two-pole resonant band-pass (RBJ cookbook). */
function bandPass(hz, q) {
  const w = (TAU * hz) / SR;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b2 = -alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/** Freeverb-style stereo reverb (parallel combs + series all-passes per channel). */
function reverb({ room = 0.84, damp = 0.3, wet = 0.3 } = {}) {
  const scale = SR / 44100;
  const combL = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => Math.round(d * scale));
  const combR = combL.map((d) => d + Math.round(23 * scale));
  const apL = [556, 441, 341].map((d) => Math.round(d * scale));
  const apR = apL.map((d) => d + Math.round(23 * scale));
  const mkComb = (len) => {
    const buf = new Float32Array(len);
    let i = 0, store = 0;
    return (x) => {
      const out = buf[i];
      store = out * (1 - damp) + store * damp;
      buf[i] = x + store * room;
      i = (i + 1) % len;
      return out;
    };
  };
  const mkAp = (len) => {
    const buf = new Float32Array(len);
    let i = 0;
    return (x) => {
      const b = buf[i];
      buf[i] = x + b * 0.5;
      i = (i + 1) % len;
      return b - x;
    };
  };
  const cl = combL.map(mkComb), cr = combR.map(mkComb);
  const al = apL.map(mkAp), ar = apR.map(mkAp);
  return (l, r) => {
    const input = (l + r) * 0.015;
    let ol = 0, or = 0;
    for (const c of cl) ol += c(input);
    for (const c of cr) or += c(input);
    for (const a of al) ol = a(ol);
    for (const a of ar) or = a(or);
    return [l * (1 - wet * 0.5) + ol * wet, r * (1 - wet * 0.5) + or * wet];
  };
}

/**
 * Renders `seconds + fade` of stereo audio and folds the tail over the head,
 * so the loop point is seamless. `fn(t, i)` returns [left, right].
 */
function renderLoop(seconds, fn, fx) {
  const n = Math.round(seconds * SR);
  const f = Math.round(FADE_SECONDS * SR);
  const L = new Float32Array(n + f), R = new Float32Array(n + f);
  // Pre-roll the reverb so the head already carries a tail.
  if (fx) for (let i = 0; i < SR * 2; i += 1) fx(0, 0);
  for (let i = 0; i < n + f; i += 1) {
    let [l, r] = fn(i / SR, i);
    if (fx) [l, r] = fx(l, r);
    L[i] = l; R[i] = r;
  }
  const outL = new Float32Array(n), outR = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    if (i < f) {
      const w = i / f, a = Math.sqrt(w), b = Math.sqrt(1 - w);
      outL[i] = L[i] * a + L[n + i] * b;
      outR[i] = R[i] * a + R[n + i] * b;
    } else {
      outL[i] = L[i]; outR[i] = R[i];
    }
  }
  return [outL, outR];
}

function renderOneShot(seconds, fn, fx) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    let [l, r] = fn(i / SR, i);
    if (fx) [l, r] = fx(l, r);
    L[i] = l; R[i] = r;
  }
  return [L, R];
}

function normalize([L, R], peak = 0.8) {
  let max = 0;
  for (let i = 0; i < L.length; i += 1) max = Math.max(max, Math.abs(L[i]), Math.abs(R[i]));
  const g = max > 0 ? peak / max : 1;
  for (let i = 0; i < L.length; i += 1) { L[i] *= g; R[i] *= g; }
  return [L, R];
}

/** 32-bit float WAV, so quiet reverb tails are not quantised before the encoder. */
function toWav([L, R]) {
  const bytes = L.length * 8;
  const buf = Buffer.alloc(44 + bytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + bytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34);
  buf.write('data', 36); buf.writeUInt32LE(bytes, 40);
  for (let i = 0; i < L.length; i += 1) {
    buf.writeFloatLE(L[i], 44 + i * 8);
    buf.writeFloatLE(R[i], 48 + i * 8);
  }
  return buf;
}

const pan = (x, p) => [x * Math.cos((p + 1) * Math.PI / 4), x * Math.sin((p + 1) * Math.PI / 4)];
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Note events scheduled on a fixed grid; `voice(tLocal, note)` renders one note. */
function sequencer(events, voice, maxLen) {
  return (t) => {
    let l = 0, r = 0;
    for (const e of events) {
      const dt = t - e.at;
      if (dt < 0 || dt > maxLen) continue;
      const s = voice(dt, e);
      // Fade the last 25% of a note's window so the cut-off never clicks.
      const tail = Math.min(1, (maxLen - dt) / (maxLen * 0.25));
      l += s[0] * tail; r += s[1] * tail;
    }
    return [l, r];
  };
}

// ─── Instruments ─────────────────────────────────────────────────────────────

/** Soft felt-piano tone: a few slightly stretched partials with a gentle hammer. */
function pianoVoice(dt, e) {
  const hz = midi(e.note);
  const att = Math.min(1, dt / 0.006);
  let s = 0;
  const partials = [[1, 1], [2.003, 0.42], [3.01, 0.18], [4.02, 0.08], [5.04, 0.03]];
  for (const [k, a] of partials) s += a * Math.sin(TAU * hz * k * dt) * Math.exp(-dt * (0.55 + k * 0.45));
  return pan(s * att * e.vel * 0.32, e.pan);
}

/** Plucked-harp tone: bright attack, fast upper-partial decay. */
function harpVoice(dt, e) {
  const hz = midi(e.note);
  const att = Math.min(1, dt / 0.003);
  let s = 0;
  for (let k = 1; k <= 6; k += 1) s += (1 / k) * Math.sin(TAU * hz * k * dt) * Math.exp(-dt * (0.9 + k * 1.1));
  return pan(s * att * e.vel * 0.3, e.pan);
}

/** Singing bowl: inharmonic partials with slow beating and a very long decay. */
function bowlVoice(dt, e) {
  const hz = e.hz;
  const att = Math.min(1, dt / 0.02);
  const parts = [[1, 1, 0.12], [2.71, 0.5, 0.2], [5.15, 0.28, 0.33], [8.43, 0.12, 0.5]];
  let s = 0;
  for (const [k, a, d] of parts) {
    const beat = 1 + 0.35 * Math.sin(TAU * (0.6 + k * 0.17) * dt);
    s += a * beat * Math.sin(TAU * hz * k * dt) * Math.exp(-dt * d);
  }
  return pan(s * att * e.vel * 0.22, e.pan);
}

/** Warm pad chord: detuned sine stacks with slow swell, spread across the field. */
function padChord(t, notes, swellHz = 0.05) {
  let l = 0, r = 0;
  notes.forEach((m, idx) => {
    const hz = midi(m);
    const p = ((idx % 2 === 0 ? -1 : 1) * (0.3 + 0.15 * idx)) % 1;
    for (const det of [-0.0035, 0, 0.0035]) {
      const v = Math.sin(TAU * hz * (1 + det) * t + det * 900) + 0.18 * Math.sin(TAU * hz * 2 * (1 + det) * t);
      const [a, b] = pan(v, p + det * 60);
      l += a; r += b;
    }
  });
  const breathe = 0.8 + 0.2 * Math.sin(TAU * swellHz * t);
  return [l * breathe * 0.06, r * breathe * 0.06];
}

/** Crossfades between chords every `span` seconds. */
function chordProgression(t, chords, span) {
  const idx = Math.floor(t / span);
  const local = t - idx * span;
  const xf = Math.min(1, local / 3);
  const cur = padChord(t, chords[idx % chords.length]);
  if (xf >= 1) return cur;
  const prev = padChord(t, chords[(idx - 1 + chords.length) % chords.length]);
  return [cur[0] * xf + prev[0] * (1 - xf), cur[1] * xf + prev[1] * (1 - xf)];
}

// ─── Tracks ──────────────────────────────────────────────────────────────────

/** Healing-frequency pad: the tone, its sub-octave and a soft fifth over a quiet chord bed. */
function frequencyPad(hz) {
  const lfoPhase = hz % 7;
  return renderLoop(LOOP_SECONDS, (t) => {
    const breath = 0.72 + 0.28 * Math.sin(TAU * 0.1 * t + lfoPhase);
    const tone = (det) =>
      0.55 * Math.sin(TAU * hz * (1 + det) * t) +
      0.3 * Math.sin(TAU * (hz / 2) * t) +
      0.09 * Math.sin(TAU * hz * 1.5 * (1 + det) * t) +
      0.04 * Math.sin(TAU * hz * 2 * t);
    const l = tone(-0.0012) * breath;
    const r = tone(0.0012) * breath;
    return [l * 0.6, r * 0.6];
  }, reverb({ room: 0.86, wet: 0.35 }));
}

function softRain() {
  const rndL = mulberry32(7), rndR = mulberry32(8), rnd = mulberry32(9);
  const lpL = onePole(5200), lpR = onePole(5200), hpL = onePole(250), hpR = onePole(250);
  const bodyL = onePole(600), bodyR = onePole(600);
  const drops = [];
  return renderLoop(LOOP_SECONDS, (t) => {
    const wl = rndL() * 2 - 1, wr = rndR() * 2 - 1;
    const al = lpL(wl), ar = lpR(wr);
    let l = (al - hpL(al)) * 0.7 + bodyL(wl) * 0.5;
    let r = (ar - hpR(ar)) * 0.7 + bodyR(wr) * 0.5;
    if (rnd() < 0.0014) drops.push({ t0: t, hz: 1500 + rnd() * 2800, a: 0.15 + rnd() * 0.25, p: rnd() * 2 - 1 });
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const d = drops[i], dt = t - d.t0;
      if (dt > 0.08) { drops.splice(i, 1); continue; }
      const [dl, dr] = pan(d.a * Math.sin(TAU * d.hz * dt * (1 - dt * 3)) * Math.exp(-dt * 60), d.p);
      l += dl; r += dr;
    }
    return [l, r];
  }, reverb({ room: 0.7, wet: 0.15 }));
}

function oceanWaves() {
  const rndL = mulberry32(21), rndR = mulberry32(22);
  const lpL = onePole(700), lpR = onePole(700), fL = onePole(2400), fR = onePole(2400);
  return renderLoop(LOOP_SECONDS, (t) => {
    const swell = (ph) => Math.pow(0.5 + 0.5 * Math.sin(TAU * (1 / 12) * t + ph), 2.4);
    const sl = swell(-Math.PI / 2), sr = swell(-Math.PI / 2 + 0.9);
    const l = lpL(rndL() * 2 - 1) * (0.25 + sl) * 1.6 + fL(rndL() * 2 - 1) * sl * 0.35;
    const r = lpR(rndR() * 2 - 1) * (0.25 + sr) * 1.6 + fR(rndR() * 2 - 1) * sr * 0.35;
    return [l, r];
  }, reverb({ room: 0.75, wet: 0.2 }));
}

function lofiAmbient() {
  const rnd = mulberry32(99);
  const tape = onePole(900);
  const chords = [[48, 55, 59, 64, 71], [45, 52, 55, 60, 67], [41, 48, 52, 57, 64], [43, 50, 55, 59, 62]];
  // Gentle piano melody on top, one note every 1.5s.
  const scale = [72, 74, 76, 79, 81, 84];
  const r2 = mulberry32(5);
  const events = [];
  for (let at = 0.5; at < LOOP_SECONDS + FADE_SECONDS; at += 1.5) {
    if (r2() < 0.7) events.push({ at, note: scale[Math.floor(r2() * scale.length)], vel: 0.5 + r2() * 0.3, pan: r2() * 1.2 - 0.6 });
  }
  const mel = sequencer(events, pianoVoice, 6);
  return renderLoop(LOOP_SECONDS, (t) => {
    const [pl, pr] = chordProgression(t, chords, 15);
    const [ml, mr] = mel(t);
    // A whisper of tape warmth only: the old vinyl crackle read as noise on phone speakers.
    const hiss = tape(rnd() * 2 - 1) * 0.008;
    return [pl * 0.9 + ml + hiss, pr * 0.9 + mr + hiss];
  }, reverb({ room: 0.82, wet: 0.3 }));
}

function deepSleepDrone() {
  const rnd = mulberry32(55);
  // Two poles so the rumble stays a low hum instead of leaking hiss.
  const lp1 = onePole(160), lp2 = onePole(160);
  const lp = (x) => lp2(lp1(x)) * 1.6;
  return renderLoop(LOOP_SECONDS, (t) => {
    const slow = 0.7 + 0.3 * Math.sin(TAU * (1 / 20) * t);
    const base = (det) => 0.5 * Math.sin(TAU * 110 * (1 + det) * t) + 0.35 * Math.sin(TAU * 55 * t) + 0.05 * Math.sin(TAU * 165 * t);
    const rumble = lp(rnd() * 2 - 1) * 0.45;
    // 2 Hz difference between ears: a gentle delta-range pulse.
    return [(base(0) + rumble) * slow * 0.5, (base(2 / 110) + rumble) * slow * 0.5];
  }, reverb({ room: 0.9, wet: 0.35, damp: 0.5 }));
}

function celestialPads() {
  const chords = [[48, 55, 62, 64, 71], [45, 52, 59, 60, 67], [41, 48, 55, 57, 64], [43, 50, 57, 59, 66]];
  const rnd = mulberry32(31);
  const sparkles = [];
  for (let at = 1; at < LOOP_SECONDS + FADE_SECONDS; at += 2.5) {
    if (rnd() < 0.55) sparkles.push({ at, note: [84, 86, 88, 91, 93][Math.floor(rnd() * 5)], vel: 0.25 + rnd() * 0.2, pan: rnd() * 2 - 1 });
  }
  const sp = sequencer(sparkles, harpVoice, 5);
  return renderLoop(LOOP_SECONDS, (t) => {
    const [pl, pr] = chordProgression(t, chords, 15);
    const [sl, sr] = sp(t);
    return [pl + sl, pr + sr];
  }, reverb({ room: 0.92, wet: 0.45, damp: 0.25 }));
}

function gentlePiano() {
  // Slow arpeggios over a I–vi–IV–V progression in C, one chord per 7.5s.
  const prog = [[48, 55, 60, 64, 67, 72], [45, 52, 57, 60, 64, 69], [41, 48, 53, 57, 60, 65], [43, 50, 55, 59, 62, 67]];
  const rnd = mulberry32(12);
  const events = [];
  const total = LOOP_SECONDS + FADE_SECONDS;
  for (let bar = 0; bar * 7.5 < total; bar += 1) {
    const chord = prog[bar % prog.length];
    events.push({ at: bar * 7.5, note: chord[0] - 12, vel: 0.7, pan: -0.2 });
    const order = [1, 2, 3, 4, 5, 4, 3, 2];
    order.forEach((k, i) => {
      const at = bar * 7.5 + 0.35 + i * 0.85 + (rnd() - 0.5) * 0.04;
      events.push({ at, note: chord[k], vel: 0.45 + rnd() * 0.25, pan: -0.4 + (k / 5) * 0.8 });
    });
  }
  const seq = sequencer(events, pianoVoice, 7);
  return renderLoop(LOOP_SECONDS, (t) => seq(t), reverb({ room: 0.86, wet: 0.38 }));
}

function crystalHarp() {
  const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81];
  const rnd = mulberry32(44);
  const events = [];
  let i = 0;
  for (let at = 0.3; at < LOOP_SECONDS + FADE_SECONDS; at += 0.42) {
    const step = Math.floor(i / 8) % 2 === 0 ? i % 8 : 8 - (i % 8);
    if (rnd() < 0.85) events.push({ at, note: scale[step], vel: 0.35 + rnd() * 0.3, pan: (step / 8) * 1.4 - 0.7 });
    i += 1;
  }
  const seq = sequencer(events, harpVoice, 4);
  const bed = (t) => padChord(t, [50, 57, 62], 0.04);
  return renderLoop(LOOP_SECONDS, (t) => {
    const [a, b] = seq(t), [c, d] = bed(t);
    return [a + c * 0.6, b + d * 0.6];
  }, reverb({ room: 0.9, wet: 0.42 }));
}

function singingBowls() {
  const rnd = mulberry32(64);
  const pitches = [196, 220, 261.6, 293.7, 329.6];
  const events = [];
  for (let at = 0; at < LOOP_SECONDS + FADE_SECONDS; ) {
    events.push({ at, hz: pitches[Math.floor(rnd() * pitches.length)], vel: 0.6 + rnd() * 0.4, pan: rnd() * 1.4 - 0.7 });
    at += 6 + rnd() * 5;
  }
  const seq = sequencer(events, bowlVoice, 22);
  return renderLoop(LOOP_SECONDS, (t) => seq(t), reverb({ room: 0.9, wet: 0.4, damp: 0.2 }));
}

function forestDawn() {
  const rnd = mulberry32(77), rl = mulberry32(78), rr = mulberry32(79);
  const windL = onePole(350), windR = onePole(350);
  const streamL = bandPass(1800, 0.8), streamR = bandPass(2100, 0.8);
  const birds = [];
  return renderLoop(LOOP_SECONDS, (t) => {
    const gust = 0.5 + 0.5 * Math.sin(TAU * (1 / 15) * t) * Math.sin(TAU * (1 / 6) * t);
    let l = windL(rl() * 2 - 1) * (0.5 + gust) * 0.8 + streamL(rl() * 2 - 1) * 0.12;
    let r = windR(rr() * 2 - 1) * (0.5 + gust) * 0.8 + streamR(rr() * 2 - 1) * 0.12;
    if (rnd() < 0.000012) {
      const notes = 2 + Math.floor(rnd() * 4);
      const base = 2400 + rnd() * 2200;
      const p = rnd() * 1.6 - 0.8;
      for (let k = 0; k < notes; k += 1) birds.push({ t0: t + k * (0.11 + rnd() * 0.05), f: base * (1 + (rnd() - 0.4) * 0.25), up: rnd() < 0.5, p });
    }
    for (let i = birds.length - 1; i >= 0; i -= 1) {
      const b = birds[i], dt = t - b.t0;
      if (dt < 0) continue;
      if (dt > 0.09) { birds.splice(i, 1); continue; }
      const sweep = b.up ? 1 + dt * 6 : 1.4 - dt * 5;
      const env = Math.sin(Math.PI * (dt / 0.09));
      const [a, c] = pan(Math.sin(TAU * b.f * sweep * dt) * env * 0.18, b.p);
      l += a; r += c;
    }
    return [l, r];
  }, reverb({ room: 0.8, wet: 0.25 }));
}

function nightCrickets() {
  const rnd = mulberry32(88), rl = mulberry32(89), rr = mulberry32(90);
  const airL = onePole(250), airR = onePole(250);
  const crickets = [
    { hz: 4300, rate: 2.1, p: -0.6, ph: 0 },
    { hz: 4700, rate: 1.7, p: 0.5, ph: 1.3 },
    { hz: 3900, rate: 2.6, p: 0.1, ph: 2.1 },
  ];
  return renderLoop(LOOP_SECONDS, (t) => {
    let l = airL(rl() * 2 - 1) * 0.5, r = airR(rr() * 2 - 1) * 0.5;
    for (const c of crickets) {
      const cycle = (t * c.rate + c.ph) % 1;
      const pulse = cycle < 0.35 ? Math.pow(Math.sin(TAU * 30 * t), 2) * Math.sin(Math.PI * (cycle / 0.35)) : 0;
      const [a, b] = pan(Math.sin(TAU * c.hz * t) * pulse * 0.09, c.p);
      l += a; r += b;
    }
    const owl = (t % 23) < 0.6 ? Math.sin(TAU * 380 * t) * Math.sin(Math.PI * ((t % 23) / 0.6)) * 0.05 * (rnd() * 0.2 + 0.9) : 0;
    return [l + owl * 0.4, r + owl];
  }, reverb({ room: 0.85, wet: 0.3 }));
}

function thetaBinaural() {
  // 200 Hz left, 206 Hz right → 6 Hz theta beat (best with headphones), over a soft pad.
  return renderLoop(LOOP_SECONDS, (t) => {
    const [pl, pr] = padChord(t, [43, 50, 55], 0.05);
    return [Math.sin(TAU * 200 * t) * 0.22 + pl * 0.7, Math.sin(TAU * 206 * t) * 0.22 + pr * 0.7];
  }, reverb({ room: 0.8, wet: 0.2 }));
}

function brownNoise() {
  const rl = mulberry32(101), rr = mulberry32(102);
  let bl = 0, br = 0;
  const hpL = onePole(20), hpR = onePole(20);
  return renderLoop(LOOP_SECONDS, () => {
    bl = (bl + (rl() * 2 - 1) * 0.02) * 0.998;
    br = (br + (rr() * 2 - 1) * 0.02) * 0.998;
    return [(bl - hpL(bl)) * 3, (br - hpR(br)) * 3];
  });
}

function chime() {
  const partials = [[880, 1], [1760, 0.45], [2637, 0.25], [3520, 0.12]];
  return renderOneShot(5, (t) => {
    const attack = Math.min(1, t / 0.008);
    let s = 0;
    for (const [hz, amp] of partials) s += amp * Math.sin(TAU * hz * t) * Math.exp(-t * (1.1 + hz / 2000));
    return pan(s * attack, 0);
  }, reverb({ room: 0.8, wet: 0.3 }));
}

const tracks = {
  'freq-432': () => frequencyPad(432),
  'freq-528': () => frequencyPad(528),
  'freq-396': () => frequencyPad(396),
  'freq-639': () => frequencyPad(639),
  'soft-rain': softRain,
  'ocean-waves': oceanWaves,
  'lofi-ambient': lofiAmbient,
  'deep-sleep': deepSleepDrone,
  'celestial-pads': celestialPads,
  'gentle-piano': gentlePiano,
  'crystal-harp': crystalHarp,
  'singing-bowls': singingBowls,
  'forest-dawn': forestDawn,
  'night-crickets': nightCrickets,
  'theta-binaural': thetaBinaural,
  'brown-noise': brownNoise,
  chime,
};

/** EBU R128 integrated loudness (LUFS) of an audio file, measured by ffmpeg. */
function integratedLoudness(path) {
  // ffmpeg prints the ebur128 summary on stderr.
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  return parseLoudness(stderr);
}

function parseLoudness(text) {
  const matches = [...text.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  if (matches.length === 0) throw new Error('Could not measure loudness');
  return Number(matches[matches.length - 1][1]);
}

const only = process.argv.slice(2);
mkdirSync(OUT_DIR, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'manifest-audio-'));
try {
  for (const [name, make] of Object.entries(tracks)) {
    if (only.length && !only.includes(name)) continue;
    const wavPath = join(tmp, `${name}.wav`);
    const outPath = join(OUT_DIR, `${name}.m4a`);
    writeFileSync(wavPath, toWav(normalize(make())));
    const gain = TARGET_LUFS - integratedLoudness(wavPath);
    // Slow attack/release: catches the few loud peaks without the pumping and grit of a fast limiter.
    const filter = `${TRACK_FILTERS[name] ?? ''}volume=${gain.toFixed(2)}dB,alimiter=limit=${PEAK_LIMIT}:attack=12:release=400:level=false`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-af', filter, '-c:a', 'aac', '-aac_coder', 'twoloop', '-b:a', BITRATE, '-ar', String(SR), '-movflags', '+faststart', outPath]);
    console.log(`✓ ${name}.m4a (${(statSync(outPath).size / 1024).toFixed(0)} KB, ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB → ${integratedLoudness(outPath).toFixed(1)} LUFS)`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
