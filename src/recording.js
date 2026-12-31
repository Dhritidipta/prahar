import { createRandom } from './random.js';
import { createStage } from './stage.js';
import { encodeWav } from './wav.js';

const SAMPLE_RATE = 44_100;
/** Room for the melody to find its way home after the time is up. */
const CODA_SECONDS = 40;
const FADE_SECONDS = 3;

/**
 * Plays a new performance much faster than real time and returns it as a WAV file.
 * `prepare` sets the stage up like the one that is playing now.
 */
export async function recordPerformance(raga, { seconds, seed, prepare }) {
  const context = new OfflineAudioContext(2, SAMPLE_RATE * (seconds + CODA_SECONDS), SAMPLE_RATE);
  const stage = createStage(context, createRandom(seed));
  prepare(stage);
  stage.begin(raga);
  stage.tick(seconds);
  const end = Math.min(seconds + CODA_SECONDS, stage.finish() + FADE_SECONDS);
  stage.tick(end);
  const buffer = await context.startRendering();
  const channels = [0, 1].map((i) => fadeEnd(buffer.getChannelData(i).subarray(0, Math.round(end * SAMPLE_RATE))));
  return new Blob([encodeWav(channels, SAMPLE_RATE)], { type: 'audio/wav' });
}

function fadeEnd(samples) {
  const length = FADE_SECONDS * SAMPLE_RATE;
  for (let i = 0; i < length; i += 1) samples[samples.length - 1 - i] *= i / length;
  return samples;
}
