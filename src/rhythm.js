// Taals, the repeating cycles of beats that a tabla keeps, and the art of
// arriving on them. A cycle's first beat is its sam, where everybody meets.

/**
 * `beat` is the length of one beat in seconds. In `theka`, the basic pattern,
 * `|` separates the sections and `.` joins strokes that share a beat.
 */
const DEFINITIONS = {
  teentaal: {
    label: 'Teentaal, 16 beats', beat: 0.75,
    theka: 'dha dhin dhin dha | dha dhin dhin dha | dha tin tin na | na dhin dhin dha',
  },
  ektaal: {
    label: 'Ektaal, 12 beats', beat: 0.9,
    theka: 'dhin dhin | dha.ge ti.ra.ki.ta | tun na | ke na | dha.ge ti.ra.ki.ta | dhin na',
  },
  jhaptaal: { label: 'Jhaptaal, 10 beats', beat: 0.7, theka: 'dhin na | dhin dhin na | tin na | dhin dhin na' },
  keherwa: { label: 'Keherwa, 8 beats', beat: 0.55, theka: 'dha ge na ti | na ke dhin na' },
  rupak: { label: 'Rupak, 7 beats', beat: 0.7, theka: 'tin tin na | dhin na | dhin na' },
};

/** The longest wait for sam, in beats, when a nearer section would do. */
const PATIENCE = 3;

/** Three times the same figure, the last stroke falling on sam. Offsets are in half beats before it. */
const TIHAI = [-10, -9, -8, -6, -5, -4, -2, -1, 0].map((halves, i) => ({
  halves, stroke: ['dha', 'tin', 'dha'][i % 3],
}));
const TIHAI_BEATS = 5;

function readTaal(id, { label, beat, theka }) {
  const sections = theka.split('|').map((section) => section.trim().split(' ').map((strokes) => strokes.split('.')));
  let count = 0;
  const landings = sections.map((section) => {
    const start = count;
    count += section.length;
    return start;
  });
  return { id, label, beat, beats: sections.flat(), landings, length: count * beat };
}

export const TAALS = Object.fromEntries(
  Object.entries(DEFINITIONS).map(([id, definition]) => [id, readTaal(id, definition)]),
);

/** The first sam at or after `time`, in a performance whose first sam was at `samAt`. */
export function nextSam(taal, samAt, time) {
  // The small allowance keeps a time that is on sam, give or take rounding, from skipping a cycle.
  return samAt + Math.max(0, Math.ceil((time - samAt) / taal.length - 1e-6)) * taal.length;
}

/** The first beat at or after `time` where a phrase may settle: the start of a section, or sam if it is near. */
export function nextLanding(taal, samAt, time) {
  const sam = nextSam(taal, samAt, time);
  if (sam - time <= PATIENCE * taal.beat) return sam;
  const cycle = sam - taal.length;
  const beat = taal.landings.find((start) => cycle + start * taal.beat >= time - 1e-6);
  return beat === undefined ? sam : cycle + beat * taal.beat;
}

/**
 * Puts a free phrase in time: every note becomes a whole number of half beats,
 * and the start is delayed so that the last note arrives where `landOn` says.
 * Returns { startsAt, landsAt, notes }.
 */
export function fitToTaal(notes, { taal, earliest, landOn }) {
  const half = taal.beat / 2;
  const fitted = notes.map((note) => {
    const [least, most] = note.held ? [2, 8] : [1, 2];
    const halves = Math.min(most, Math.max(least, Math.round(note.seconds / half)));
    return { ...note, seconds: halves * half };
  });
  const approach = fitted.slice(0, -1).reduce((sum, note) => sum + note.seconds, 0);
  const landsAt = landOn(earliest + approach);
  return { startsAt: landsAt - approach, landsAt, notes: fitted };
}

/** The strokes that close a performance, as { at, stroke }, ending exactly on `samAt`. */
export function tihaiBefore(taal, samAt) {
  return TIHAI.map(({ halves, stroke }) => ({ at: samAt + (halves * taal.beat) / 2, stroke }));
}

export const tihaiSeconds = (taal) => TIHAI_BEATS * taal.beat;
