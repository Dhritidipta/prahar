import { makeNote, semitoneOf } from './swara.js';

const LOWEST_STEP = -5;
const HIGHEST_STEP = 16;
const PHRASES_PER_ARC = 14;

/** All notes of one direction of the raga inside the playable range, low to high. */
function ladder(names) {
  const notes = [];
  for (let octave = -1; octave <= 1; octave += 1) {
    for (const name of names) notes.push(makeNote(name, octave));
  }
  return notes
    .filter((note) => note.step >= LOWEST_STEP && note.step <= HIGHEST_STEP)
    .sort((a, b) => a.step - b.step);
}

/**
 * The notes strictly after `from`, up to and including `to`, using the ascending
 * notes on the way up and the descending notes on the way down.
 */
export function walk(raga, from, to) {
  if (to.step > from.step) {
    return ladder(raga.up).filter((n) => n.step > from.step && n.step <= to.step);
  }
  return ladder(raga.down).filter((n) => n.step < from.step && n.step >= to.step).reverse();
}

/**
 * How high the music may climb. An alap opens around Sa, takes in more of the
 * scale phrase by phrase, touches the upper octave, then comes home.
 */
export function ceilingAt(phraseIndex) {
  const position = (phraseIndex % PHRASES_PER_ARC) / (PHRASES_PER_ARC - 1);
  const lift = Math.sin(Math.min(position / 0.85, 1) * Math.PI * 0.75);
  return Math.round(4 + lift * (HIGHEST_STEP - 4));
}

/** An endless, repeatable stream of phrases in one raga. */
export function createMelody(raga, random) {
  let current = makeNote('S', 0);
  let index = 0;
  let sincePakad = 0;

  function weightOf(note) {
    if (note.name === raga.vadi) return 4;
    if (note.name === raga.samvadi) return 2.5;
    return note.name === 'S' ? 2 : 1;
  }

  function chooseTarget(ceiling) {
    const reachable = (names, isAhead) => ladder(names)
      .filter((note) => raga.rests.includes(note.name) && isAhead(note));
    const above = reachable(raga.up, (n) => n.step > current.step && n.step <= ceiling);
    const below = reachable(raga.down, (n) => n.step < current.step);
    // Long leaps are rare, so the weight falls off with distance.
    const nearness = (note) => 1 / (1 + Math.abs(note.step - current.step) / 5);
    return random.weighted([...above, ...below], (note) => weightOf(note) * nearness(note));
  }

  function sound(note, seconds, { held = false } = {}) {
    current = note;
    return {
      ...note,
      seconds,
      held,
      sway: held && raga.sway.includes(note.name),
      glide: random.chance(held ? 0.6 : 0.25),
    };
  }

  const passing = () => random.between(0.32, 0.62);
  const resting = () => random.between(1.6, 3.4);

  function moveTo(target) {
    const path = walk(raga, current, target);
    return path.map((note, i) => (i === path.length - 1
      ? sound(note, resting(), { held: true })
      : sound(note, passing())));
  }

  /** The raga's signature phrase, joined to where the melody is now by a legal path. */
  function quotePakad() {
    const pakad = random.weighted(raga.pakads, () => 1);
    const approach = walk(raga, current, pakad[0]).slice(0, -1).map((n) => sound(n, passing()));
    const quote = pakad.map((note, i) => {
      const last = i === pakad.length - 1;
      return sound(note, last ? resting() : random.between(0.5, 1), { held: last });
    });
    return [...approach, ...quote];
  }

  function nextPhrase() {
    const isLastOfArc = index % PHRASES_PER_ARC === PHRASES_PER_ARC - 1;
    let notes;
    if (isLastOfArc) {
      notes = homecoming();
    } else if (sincePakad >= 2 && random.chance(0.45)) {
      notes = quotePakad();
      sincePakad = 0;
    } else {
      sincePakad += 1;
      const targets = random.chance(0.4) ? 2 : 1;
      notes = [];
      for (let i = 0; i < targets; i += 1) notes.push(...moveTo(chooseTarget(ceilingAt(index))));
    }
    index += 1;
    return { notes, silence: random.between(1.2, isLastOfArc ? 6 : 3.6) };
  }

  /** Walks back to the middle Sa, which is where every sitting ends. */
  function homecoming() {
    const sa = makeNote('S', 0);
    if (current.step === sa.step) return [sound(sa, 4, { held: true })];
    // Sa can be missing from the ascent (as in Yaman), so land on it explicitly.
    const path = walk(raga, current, sa).filter((note) => note.step !== semitoneOf('S'));
    return [...path.map((note) => sound(note, passing())), sound(sa, 4, { held: true })];
  }

  return { nextPhrase, homecoming };
}
