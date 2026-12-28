// Swara notation: S r R g G m M P d D n N, where lower case is komal (flat),
// except that `m` is the natural fourth and `M` the sharp (tivra) one.
// A trailing `.` means the lower octave and a trailing `'` the upper one.

const SWARAS = {
  S: { semitone: 0, ratio: 1, devanagari: 'सा' },
  r: { semitone: 1, ratio: 16 / 15, devanagari: 'रे॒' },
  R: { semitone: 2, ratio: 9 / 8, devanagari: 'रे' },
  g: { semitone: 3, ratio: 6 / 5, devanagari: 'ग॒' },
  G: { semitone: 4, ratio: 5 / 4, devanagari: 'ग' },
  m: { semitone: 5, ratio: 4 / 3, devanagari: 'म' },
  M: { semitone: 6, ratio: 45 / 32, devanagari: 'म॑' },
  P: { semitone: 7, ratio: 3 / 2, devanagari: 'प' },
  d: { semitone: 8, ratio: 8 / 5, devanagari: 'ध॒' },
  D: { semitone: 9, ratio: 5 / 3, devanagari: 'ध' },
  n: { semitone: 10, ratio: 9 / 5, devanagari: 'नि॒' },
  N: { semitone: 11, ratio: 15 / 8, devanagari: 'नि' },
};

const OCTAVE_MARKS = { '.': -1, '': 0, "'": 1 };

/** Turns "S g m P" into notes: { name, octave, step }, with step in semitones from Sa. */
export function parseSwaras(text) {
  return text.trim().split(/\s+/).map((token) => {
    const match = /^([SrRgGmMPdDnN])([.']?)$/.exec(token);
    if (!match) throw new Error(`Unknown swara "${token}"`);
    return makeNote(match[1], OCTAVE_MARKS[match[2]]);
  });
}

export function makeNote(name, octave) {
  return { name, octave, step: SWARAS[name].semitone + 12 * octave };
}

/** Just intonation, not equal temperament: the drone makes the difference audible. */
export function frequencyOf(note, sa) {
  return sa * SWARAS[note.name].ratio * 2 ** note.octave;
}

export const devanagariOf = (name) => SWARAS[name].devanagari;
export const semitoneOf = (name) => SWARAS[name].semitone;

/** The pitches Sa can be tuned to, from a low voice to a high one, in hertz. */
export const PITCHES = {
  G: 98, A: 110, 'A#': 116.5, B: 123.5, C: 130.8, 'C#': 138.6, D: 146.8, E: 164.8, F: 174.6,
};
export const USUAL_PITCH = 'C#';
