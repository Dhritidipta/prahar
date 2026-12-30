// Finds the pitch of a voice with the YIN method (de Cheveigné and Kawahara,
// 2002): a sung note repeats, so look for the shift at which it best matches itself.

/** From a low male voice to a high female one, in hertz. */
const LOWEST = 70;
const HIGHEST = 1000;
/** How far from a perfect repetition still counts as a clear note. Breath and speech are further. */
const THRESHOLD = 0.15;

/** Samples needed for one look: two of the longest periods. */
export const samplesNeeded = (sampleRate) => 2 * Math.ceil(sampleRate / LOWEST);

/** The pitch of the samples in hertz, or null when there is no clear one. */
export function detectPitch(samples, sampleRate) {
  const longest = Math.ceil(sampleRate / LOWEST);
  const shortest = Math.floor(sampleRate / HIGHEST);
  if (samples.length < 2 * longest) return null;

  const mismatch = new Float32Array(longest + 1);
  mismatch[0] = 1;
  let total = 0;
  for (let shift = 1; shift <= longest; shift += 1) {
    let difference = 0;
    for (let i = 0; i < longest; i += 1) difference += (samples[i] - samples[i + shift]) ** 2;
    total += difference;
    // Compared with the average so far, so that a shift of nearly nothing doesn't win.
    mismatch[shift] = total ? (difference * shift) / total : 1;
  }

  for (let shift = shortest; shift < longest; shift += 1) {
    if (mismatch[shift] >= THRESHOLD) continue;
    // The first good match is the note; later ones are octaves below it.
    while (shift + 1 < longest && mismatch[shift + 1] < mismatch[shift]) shift += 1;
    return sampleRate / (shift + bottomOffset(mismatch[shift - 1], mismatch[shift], mismatch[shift + 1]));
  }
  return null;
}

/** Where a curve through three neighbouring points is lowest, from the middle one. */
function bottomOffset(before, middle, after) {
  const bend = before - 2 * middle + after;
  return bend > 0 ? (before - after) / (2 * bend) : 0;
}

/** How loud the samples are, from 0 to 1. */
export const loudnessOf = (samples) => Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
