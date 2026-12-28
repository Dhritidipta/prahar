import { parseSwaras } from './swara.js';

// One raga for each prahar, the eight three-hour watches of the day.
// `rests` are the notes a phrase may settle on. `drone` is what the first
// tanpura string is tuned to: Pa normally, Ma where the raga has no Pa.
const DEFINITIONS = [
  {
    from: 6, name: 'Bhairav', script: 'भैरव', prahar: 'First light',
    mood: 'Grave and still. The second and sixth sway slowly, like someone not quite awake.',
    up: 'S r G m P d N', down: 'S r G m P d N',
    vadi: 'd', samvadi: 'r', rests: 'S r G m P d', drone: 'P', sway: 'r d',
    pakads: ['G m d d P', 'G m r r S', 'S r G m P', "N. S r S"],
  },
  {
    from: 9, name: 'Todi', script: 'तोड़ी', prahar: 'Late morning',
    mood: 'Concentrated and a little anxious. Good company for hard problems.',
    up: 'S r g M d N', down: 'S r g M P d N',
    vadi: 'd', samvadi: 'g', rests: 'S r g P d', drone: 'P', sway: 'g',
    pakads: ['d. N. S r g', 'r g r S', 'M g r g r S', 'g M d N d P'],
  },
  {
    from: 12, name: 'Brindavani Sarang', script: 'वृंदावनी सारंग', prahar: 'High noon',
    mood: 'Open and shadeless. No third, no sixth, just five notes and a lot of sky.',
    up: 'S R m P N', down: 'S R m P n',
    vadi: 'R', samvadi: 'P', rests: 'S R m P', drone: 'P', sway: '',
    pakads: ['N. S R', 'R m P m R', 'm P n P m R', "P N S' n P"],
  },
  {
    from: 15, name: 'Bhimpalasi', script: 'भीमपलासी', prahar: 'Long afternoon',
    mood: 'Warm and wistful. It keeps leaning on the fourth as if on a balcony rail.',
    up: 'S g m P n', down: 'S R g m P D n',
    vadi: 'm', samvadi: 'S', rests: 'S g m P n', drone: 'P', sway: 'g n',
    pakads: ['n. S m', 'm g P m', 'g m g R S', "P n S' n D P"],
  },
  {
    from: 18, name: 'Yaman', script: 'यमन', prahar: 'Lamp-lighting',
    mood: 'Calm and generous. Usually the first raga taught, and nobody ever finishes it.',
    up: 'R G M D N', down: 'S R G M P D N',
    vadi: 'G', samvadi: 'N', rests: 'S R G P N', drone: 'P', sway: '',
    pakads: ['N. R G', 'P M G R S', 'N. R S', 'G M D N D P'],
  },
  {
    from: 21, name: 'Bageshri', script: 'बागेश्री', prahar: 'Late evening',
    mood: 'Waiting for someone who is late, and not minding too much.',
    up: 'S g m D n', down: 'S R g m D n',
    vadi: 'm', samvadi: 'S', rests: 'S g m D', drone: 'm', sway: 'g',
    pakads: ['n. D. S m', 'm D n D m', 'm P D m g R S', 'D. n. S m g'],
  },
  {
    from: 0, name: 'Malkauns', script: 'मालकौंस', prahar: 'Deep night',
    mood: 'Heavy, slow and very old. Five notes, four of them bent toward the dark.',
    up: 'S g m d n', down: 'S g m d n',
    vadi: 'm', samvadi: 'S', rests: 'S g m d', drone: 'm', sway: 'g d',
    pakads: ['m g m g S', 'd. n. S m', 'g m d m', "d n S' n d m"],
  },
  {
    from: 3, name: 'Lalit', script: 'ललित', prahar: 'Before dawn',
    mood: 'Both fourths side by side and no fifth to lean on. The hour before the sky decides.',
    up: 'S r G m M d N', down: 'S r G m M d N',
    vadi: 'm', samvadi: 'S', rests: 'S r G m d', drone: 'm', sway: 'r',
    pakads: ['N. r G m', 'M m G', 'M G r S', 'G m M m G'],
  },
];

const names = (text) => (text ? text.split(' ') : []);

export const RAGAS = DEFINITIONS.map((definition) => ({
  ...definition,
  to: definition.from + 3,
  up: names(definition.up),
  down: names(definition.down),
  rests: names(definition.rests),
  sway: names(definition.sway),
  pakads: definition.pakads.map(parseSwaras),
}));

/** Every note the raga uses, low to high. */
export function notesOf(raga) {
  return [...new Set(raga.down.concat(raga.up))];
}

export function ragaForHour(hour) {
  return RAGAS.find((raga) => hour >= raga.from && hour < raga.to);
}
