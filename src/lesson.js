import { createMelody } from './melody.js';
import { frequencyOf } from './swara.js';

const PASSING_SECONDS = 0.7;
const HELD_SECONDS = 1.6;

const SHORTEST_PHRASE = 3;
const LONGEST_PHRASE = 8;
/** Comfortable for most voices: from the Pa below to the Ga above. */
const LOWEST_STEP = -5;
const HIGHEST_STEP = 16;
const TIMES_TO_TRY = 3;
/** Without a microphone nobody can judge, so every phrase simply comes twice. */
const TIMES_UNHEARD = 2;
const SHARE_TO_PASS = 0.75;

/** How far off a sung note may be, in cents (hundredths of a semitone). */
const IN_TUNE = 35;
const NEARLY = 60;
/** Slides between notes are nobody's fault, so being further off costs no more than this. */
const MOST_CENTS = 150;
const LOOKS_TO_COUNT = 3;

/**
 * A teacher for one raga. It has a phrase to sing back, repeats it when it went
 * wrong, and makes the phrases longer as they go right.
 */
export function createLesson(raga, random) {
  const melody = createMelody(raga, random);
  let length = SHORTEST_PHRASE;
  let phrase = compose();
  let tries = 0;
  const tally = { phrases: 0, right: 0 };

  function compose() {
    for (;;) {
      const notes = withoutRepeats(melody.nextPhrase().notes)
        .filter(({ step }) => step >= LOWEST_STEP && step <= HIGHEST_STEP)
        .slice(-length);
      if (notes.length === length) return notes.map(plainly);
    }
  }

  function moveOn(change) {
    length = Math.min(LONGEST_PHRASE, Math.max(SHORTEST_PHRASE, length + change));
    phrase = compose();
    tries = 0;
  }

  return {
    get phrase() { return phrase; },
    tally,

    /** Takes the marks of an answer, or null if nobody listened. Returns what to say about it. */
    judge(marks) {
      tries += 1;
      if (!marks) {
        if (tries >= TIMES_UNHEARD) moveOn(1);
        return '';
      }
      const good = marks.filter((mark) => mark === 'good').length;
      const passed = good >= marks.length * SHARE_TO_PASS;
      const score = good === marks.length ? 'Every note.' : `${good} of ${marks.length} notes.`;
      if (passed) {
        tally.phrases += 1;
        tally.right += 1;
        moveOn(1);
        return `${score} Here is another.`;
      }
      if (tries < TIMES_TO_TRY) return `${score} Once more.`;
      tally.phrases += 1;
      moveOn(-1);
      return `${score} Let's try a different one.`;
    },
  };
}

const withoutRepeats = (notes) => notes.filter((note, i) => note.step !== notes[i - 1]?.step);

/** A phrase to copy has an even pace and no ornaments. */
function plainly(note, i, notes) {
  const held = i === notes.length - 1;
  return { ...note, held, seconds: held ? HELD_SECONDS : PASSING_SECONDS, sway: false, glide: false };
}

/** How far `frequency` is above a note in cents, in whatever octave is nearest. */
export function centsFrom(note, frequency, sa) {
  const cents = 1200 * Math.log2(frequency / frequencyOf(note, sa));
  return ((((cents + 600) % 1200) + 1200) % 1200) - 600;
}

/**
 * Marks how well a phrase was sung: 'good', 'low', 'high' or 'missed' for each note.
 * `heard` are the pitches in hertz, in the order they were sung, at an even pace.
 * People sing faster or slower than they are shown, so the pitches are shared out
 * over the notes, in order, in the way that suits the singer best.
 */
export function markSinging(notes, heard, sa) {
  const offsets = heard.map((frequency) => notes.map((note) => centsFrom(note, frequency, sa)));
  return shareOut(offsets, notes.length).map((cents) => {
    const own = cents.filter((off) => Math.abs(off) < MOST_CENTS).sort((a, b) => a - b);
    if (own.length < LOOKS_TO_COUNT) return 'missed';
    const middle = own[Math.floor(own.length / 2)];
    if (Math.abs(middle) <= IN_TUNE) return 'good';
    if (Math.abs(middle) > NEARLY) return 'missed';
    return middle < 0 ? 'low' : 'high';
  });
}

/** Gives every pitch to one note, never going back, with the least total distance. */
function shareOut(offsets, count) {
  const costs = [];
  const cameFrom = [];
  offsets.forEach((cents, i) => {
    let from = 0;
    costs.push([]);
    cameFrom.push([]);
    for (let note = 0; note < count; note += 1) {
      const before = (n) => (i ? costs[i - 1][n] : 0);
      if (before(note) <= before(from)) from = note;
      cameFrom[i].push(from);
      costs[i].push(before(from) + Math.min(MOST_CENTS, Math.abs(cents[note])));
    }
  });

  const shares = Array.from({ length: count }, () => []);
  if (!offsets.length) return shares;
  let note = costs.at(-1).indexOf(Math.min(...costs.at(-1)));
  for (let i = offsets.length - 1; i >= 0; i -= 1) {
    shares[note].push(offsets[i][note]);
    note = cameFrom[i][note];
  }
  return shares;
}
