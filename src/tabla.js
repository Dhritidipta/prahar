// The two drums of a tabla, as pure functions from a pitch to samples. The small
// right-hand drum is tuned to Sa and rings with clear overtones. The large
// left-hand one swells in pitch as the heel of the hand presses the skin.

const TWO_PI = Math.PI * 2;
const BASS_HERTZ = 84;

// Each voice: how loud, for how long, what rings, and how much is a slap of the skin.
// `rings` holds [multiple of Sa, level, decay per second].
const VOICES = {
  na: { seconds: 0.7, rings: [[1, 0.12, 6], [2, 1, 8], [3, 0.7, 10], [4, 0.3, 15], [5, 0.12, 22]], slap: 0.5, tone: 0.5 },
  tin: { seconds: 0.8, rings: [[1, 1, 5.5], [2, 0.5, 8], [3, 0.16, 13]], slap: 0.18, tone: 0.3 },
  tun: { seconds: 1.1, rings: [[1, 1, 3.6], [2, 0.1, 9]], slap: 0.1, tone: 0.2 },
  ti: { seconds: 0.12, rings: [[2, 0.3, 60], [3.4, 0.25, 70]], slap: 0.8, tone: 0.35 },
  ke: { seconds: 0.14, rings: [[0.6, 0.5, 45]], slap: 0.9, tone: 0.12 },
};

/** What each spoken stroke is made of. The bass drum joins in for the ones said with a "dh" or "g". */
const STROKES = {
  dha: ['na', 'ge'], dhin: ['tin', 'ge'], na: ['na'], tin: ['tin'], tun: ['tun'], ge: ['ge'], ke: ['ke'],
  ti: ['ti'], ra: ['ti'], ki: ['ke'], ta: ['ti'],
};

export const voicesOf = (stroke) => STROKES[stroke];

/** Renders one voice for a drum tuned to `sa` hertz. */
export function tablaVoice(name, sa, sampleRate, random) {
  return name === 'ge' ? bassDrum(sampleRate, random) : trebleDrum(VOICES[name], sa, sampleRate, random);
}

function trebleDrum({ seconds, rings, slap, tone }, sa, sampleRate, random) {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  let skin = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    skin += ((random.next() * 2 - 1) - skin) * tone;
    out[i] = slap * skin * Math.exp(-t * 130);
    for (const [multiple, level, decay] of rings) {
      out[i] += level * Math.exp(-t * decay) * Math.sin(TWO_PI * sa * multiple * t);
    }
  }
  return normalise(out, sampleRate);
}

function bassDrum(sampleRate, random) {
  const out = new Float32Array(Math.round(sampleRate * 0.9));
  let phase = 0;
  let skin = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    const press = 1 - Math.exp(-t * 9);
    phase += (TWO_PI * BASS_HERTZ * (0.86 + 0.34 * press)) / sampleRate;
    skin += ((random.next() * 2 - 1) - skin) * 0.08;
    // The overtones are what a phone's small speaker can still play.
    out[i] = Math.exp(-t * 4.6) * (Math.sin(phase) + 0.34 * Math.sin(2 * phase) + 0.14 * Math.sin(3 * phase))
      + 0.8 * skin * Math.exp(-t * 70);
  }
  return normalise(out, sampleRate);
}

function normalise(out, sampleRate) {
  const loudest = out.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const release = Math.round(sampleRate * 0.02);
  return out.map((value, i) => (value / loudest) * 0.8 * Math.min(1, (out.length - 1 - i) / release));
}
