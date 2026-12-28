// Rain and room, both made from noise.

/** A loop of steady rain with separate drops. The end is folded into the start so it repeats cleanly. */
export function rainLoop(sampleRate, random, seconds = 11) {
  const overlap = sampleRate;
  const length = Math.round(sampleRate * seconds);
  const raw = new Float32Array(length + overlap);
  let low = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const white = random.next() * 2 - 1;
    low += (white - low) * 0.16;
    raw[i] = low * 0.35 + white * 0.025;
  }
  for (let drop = 0; drop < seconds * 26; drop += 1) addDrop(raw, sampleRate, random);

  const loop = raw.slice(0, length);
  for (let i = 0; i < overlap; i += 1) {
    const amount = i / overlap;
    loop[i] = raw[i] * Math.sqrt(amount) + raw[length + i] * Math.sqrt(1 - amount);
  }
  return loop;
}

function addDrop(raw, sampleRate, random) {
  const length = Math.round(sampleRate * 0.05);
  const start = Math.floor(random.next() * (raw.length - length));
  const pitch = random.between(900, 4200);
  const level = random.between(0.02, 0.13) * random.next();
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    // A drop's pitch rises slightly as its air bubble closes.
    raw[start + i] += level * Math.sin(2 * Math.PI * pitch * (t + 4 * t * t)) * Math.exp(-t * 95);
  }
}

/** Impulse response of a stone courtyard: decaying noise that gets duller as it fades. */
export function roomResponse(sampleRate, random, seconds = 3.2) {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  let smooth = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    const openness = 0.75 * Math.exp(-t * 1.5) + 0.06;
    smooth += ((random.next() * 2 - 1) - smooth) * openness;
    out[i] = smooth * Math.exp(-t * 2.1);
  }
  return out;
}
