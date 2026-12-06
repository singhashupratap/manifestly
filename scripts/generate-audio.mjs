/**
 * Synthesises the bundled, royalty-free soundscapes used by the Audio Studio,
 * Guided Meditations and Mind Movie. Every loop is crossfaded so it repeats
 * seamlessly when played with `player.loop = true`.
 *
 * Usage: npm run generate:audio   (writes to assets/audio/*.wav)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 16000;
const LOOP_SECONDS = 20;
const FADE_SECONDS = 1.5;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'audio');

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

const TAU = Math.PI * 2;

/** Renders `seconds + fade` of audio and folds the tail over the head for a click-free loop. */
function renderLoop(seconds, sampleFn) {
  const n = Math.round(seconds * SAMPLE_RATE);
  const f = Math.round(FADE_SECONDS * SAMPLE_RATE);
  const raw = new Float32Array(n + f);
  for (let i = 0; i < n + f; i += 1) raw[i] = sampleFn(i / SAMPLE_RATE, i);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    if (i < f) {
      const w = i / f;
      out[i] = raw[i] * Math.sqrt(w) + raw[n + i] * Math.sqrt(1 - w);
    } else {
      out[i] = raw[i];
    }
  }
  return out;
}

/** Renders a one-shot (non-looping) sound with no crossfade. */
function renderOneShot(seconds, sampleFn) {
  const n = Math.round(seconds * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) out[i] = sampleFn(i / SAMPLE_RATE, i);
  return out;
}

function normalize(samples, peak = 0.85) {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  const gain = max > 0 ? peak / max : 1;
  for (let i = 0; i < samples.length; i += 1) samples[i] *= gain;
  return samples;
}

function toWav(samples) {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

/** A warm "healing frequency" pad: fundamental, sub-octave and a quiet fifth, gently breathing. */
function frequencyPad(hz) {
  return renderLoop(LOOP_SECONDS, (t) => {
    const breath = 0.75 + 0.25 * Math.sin(TAU * 0.1 * t);
    const shimmer = 1 + 0.003 * Math.sin(TAU * 0.25 * t);
    return (
      breath *
      (0.6 * Math.sin(TAU * hz * shimmer * t) +
        0.3 * Math.sin(TAU * (hz / 2) * t) +
        0.08 * Math.sin(TAU * hz * 1.5 * t) +
        0.04 * Math.sin(TAU * hz * 2 * t))
    );
  });
}

function onePole(cutoffHz) {
  const a = Math.exp((-TAU * cutoffHz) / SAMPLE_RATE);
  let y = 0;
  return (x) => {
    y = (1 - a) * x + a * y;
    return y;
  };
}

function softRain() {
  const rnd = mulberry32(7);
  const lp = onePole(2600);
  const hp = onePole(180);
  let dropEnv = 0;
  let dropFreq = 0;
  return renderLoop(LOOP_SECONDS, (t) => {
    const white = rnd() * 2 - 1;
    const low = lp(white);
    const hiss = low - hp(low);
    if (rnd() < 0.0009) {
      dropEnv = 0.6 + rnd() * 0.4;
      dropFreq = 1800 + rnd() * 2200;
    }
    dropEnv *= 0.9965;
    const drop = dropEnv * Math.sin(TAU * dropFreq * t) * 0.25;
    return hiss * 0.9 + drop;
  });
}

function oceanWaves() {
  const rnd = mulberry32(21);
  const lp = onePole(500);
  const lp2 = onePole(900);
  return renderLoop(LOOP_SECONDS, (t) => {
    const swell = Math.pow(0.5 + 0.5 * Math.sin(TAU * 0.1 * t - Math.PI / 2), 2.2);
    const brown = lp(rnd() * 2 - 1);
    const foam = lp2(rnd() * 2 - 1) * swell * 0.5;
    return brown * (0.25 + swell) + foam;
  });
}

function lofiAmbient() {
  const rnd = mulberry32(99);
  const lp = onePole(1200);
  const chords = [
    [130.81, 164.81, 196.0, 246.94], // Cmaj7
    [110.0, 130.81, 164.81, 196.0], // Am7
  ];
  return renderLoop(LOOP_SECONDS, (t) => {
    const idx = Math.floor(t / 10) % 2;
    const local = t % 10;
    const env = Math.min(1, local / 1.2) * Math.min(1, (10 - local) / 1.2);
    let pad = 0;
    for (const hz of chords[idx]) {
      pad += Math.sin(TAU * hz * t + 0.4 * Math.sin(TAU * 0.3 * t)) * 0.22;
      pad += Math.sin(TAU * hz * 2.001 * t) * 0.04;
    }
    const crackle = rnd() < 0.0012 ? (rnd() * 2 - 1) * 0.5 : 0;
    const tape = lp(rnd() * 2 - 1) * 0.12;
    return pad * (0.35 + 0.65 * env) + crackle + tape;
  });
}

function deepSleepDrone() {
  return renderLoop(LOOP_SECONDS, (t) => {
    const slow = 0.7 + 0.3 * Math.sin(TAU * 0.05 * t);
    return (
      slow *
      (0.55 * Math.sin(TAU * 110 * t) +
        0.35 * Math.sin(TAU * 55 * t) +
        0.18 * Math.sin(TAU * 112 * t) + // 2 Hz beat ≈ delta-range pulse
        0.06 * Math.sin(TAU * 220 * t))
    );
  });
}

function chime() {
  const partials = [
    [880, 1],
    [1760, 0.45],
    [2637, 0.25],
    [3520, 0.12],
  ];
  return renderOneShot(4, (t) => {
    const attack = Math.min(1, t / 0.008);
    let s = 0;
    for (const [hz, amp] of partials) s += amp * Math.sin(TAU * hz * t) * Math.exp(-t * (1.1 + hz / 2000));
    return s * attack;
  });
}

const tracks = {
  'freq-432.wav': () => frequencyPad(432),
  'freq-528.wav': () => frequencyPad(528),
  'freq-396.wav': () => frequencyPad(396),
  'freq-639.wav': () => frequencyPad(639),
  'soft-rain.wav': softRain,
  'ocean-waves.wav': oceanWaves,
  'lofi-ambient.wav': lofiAmbient,
  'deep-sleep.wav': deepSleepDrone,
  'chime.wav': chime,
};

mkdirSync(OUT_DIR, { recursive: true });
for (const [file, make] of Object.entries(tracks)) {
  const wav = toWav(normalize(make()));
  writeFileSync(join(OUT_DIR, file), wav);
  console.log(`✓ ${file} (${(wav.length / 1024).toFixed(0)} KB)`);
}
