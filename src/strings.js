// Additive models of two plucked strings. These are pure functions from a
// frequency to samples, so they can be tested without an audio device.

const TWO_PI = Math.PI * 2;

/**
 * Adds one decaying partial to `out`. `levelAt(seconds)` is sampled every 64
 * frames and interpolated; the sine comes from a two-term recurrence, which is
 * many times cheaper than calling Math.sin for every sample.
 */
function addPartial(out, sampleRate, frequency, phase, levelAt) {
  const BLOCK = 64;
  const omega = (TWO_PI * frequency) / sampleRate;
  const coefficient = 2 * Math.cos(omega);
  let previous = Math.sin(phase - omega);
  let sample = Math.sin(phase);
  let level = levelAt(0);
  for (let start = 0; start < out.length; start += BLOCK) {
    const nextLevel = levelAt((start + BLOCK) / sampleRate);
    const slope = (nextLevel - level) / BLOCK;
    const end = Math.min(start + BLOCK, out.length);
    for (let i = start; i < end; i += 1) {
      out[i] += sample * level;
      level += slope;
      const next = coefficient * sample - previous;
      previous = sample;
      sample = next;
    }
    level = nextLevel;
  }
}

function finish(out, sampleRate, peak) {
  let loudest = 0;
  for (const value of out) loudest = Math.max(loudest, Math.abs(value));
  const attack = Math.round(sampleRate * 0.004);
  const release = Math.round(sampleRate * 0.25);
  for (let i = 0; i < out.length; i += 1) {
    const fadeIn = Math.min(1, i / attack);
    const fadeOut = Math.min(1, (out.length - 1 - i) / release);
    out[i] *= (peak / loudest) * fadeIn * fadeOut;
  }
  return out;
}

/**
 * A tanpura string. Its flat bridge (the jawari) grazes the string, which passes
 * energy down through the overtones after the pluck. That is modelled as a
 * bright band of harmonics that starts high and sinks over the length of the note.
 */
export function tanpuraString(frequency, sampleRate, seconds = 7) {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  const harmonics = Math.min(32, Math.floor((sampleRate * 0.45) / frequency));
  for (let k = 1; k <= harmonics; k += 1) {
    const decay = 0.32 + 0.035 * k;
    const place = Math.log2(k);
    addPartial(out, sampleRate, frequency * k, k * 1.7, (t) => {
      const bandCentre = 1.2 + 3.2 * Math.exp(-t * 0.55);
      const band = Math.exp(-((place - bandCentre) ** 2) / 0.5);
      return Math.exp(-decay * t) * (0.5 / k + 0.32 * band * (1 - Math.exp(-t * 9)));
    });
  }
  return finish(out, sampleRate, 0.8);
}

/** A santoor course: struck, bright, three strings slightly out of tune with each other. */
export function santoorString(frequency, sampleRate, seconds = 3.5) {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  const harmonics = Math.min(12, Math.floor((sampleRate * 0.45) / frequency));
  for (const detune of [0.9993, 1, 1.0008]) {
    for (let k = 1; k <= harmonics; k += 1) {
      // Stiff strings push the upper partials slightly sharp.
      const stretched = frequency * detune * k * Math.sqrt(1 + 0.00018 * k * k);
      const level = 1 / k ** 1.25;
      const decay = 1.1 + 0.55 * k;
      addPartial(out, sampleRate, stretched, k * detune, (t) => level * Math.exp(-decay * t));
    }
  }
  return finish(out, sampleRate, 0.8);
}
