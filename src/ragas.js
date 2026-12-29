import { parseSwaras } from './swara.js';

// Two ragas for each prahar, the eight three-hour watches of the day. They take
// turns by date. Watches are listed with the raga most people know first.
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
    from: 6, name: 'Ahir Bhairav', script: 'अहीर भैरव', prahar: 'First light',
    mood: 'Devotion with its sleeves rolled up. Bhairav below, something much friendlier above.',
    up: 'S r G m P D n', down: 'S r G m P D n',
    vadi: 'm', samvadi: 'S', rests: 'S r G m P', drone: 'P', sway: 'r',
    pakads: ['D. n. r S', 'S r G m', 'G m G r S', 'G m P D n D P'],
  },
  {
    from: 9, name: 'Todi', script: 'तोड़ी', prahar: 'Late morning',
    mood: 'Concentrated and a little anxious. Good company for hard problems.',
    up: 'S r g M d N', down: 'S r g M P d N',
    vadi: 'd', samvadi: 'g', rests: 'S r g P d', drone: 'P', sway: 'g',
    pakads: ['d. N. S r g', 'r g r S', 'M g r g r S', 'g M d N d P'],
  },
  {
    from: 9, name: 'Jaunpuri', script: 'जौनपुरी', prahar: 'Late morning',
    mood: 'Tender and a little sad, but it still gets everything done before lunch.',
    up: 'S R m P d n', down: 'S R g m P d n',
    vadi: 'd', samvadi: 'g', rests: 'S R P d', drone: 'P', sway: 'g d',
    pakads: ['m P n d P', 'd m P g R S', 'R m P d', 'm P d m P g R S'],
  },
  {
    from: 12, name: 'Brindavani Sarang', script: 'वृंदावनी सारंग', prahar: 'High noon',
    mood: 'Open and shadeless. No third, no sixth, just five notes and a lot of sky.',
    up: 'S R m P N', down: 'S R m P n',
    vadi: 'R', samvadi: 'P', rests: 'S R m P', drone: 'P', sway: '',
    pakads: ['N. S R', 'R m P m R', 'm P n P m R', "P N S' n P"],
  },
  {
    from: 12, name: 'Shuddh Sarang', script: 'शुद्ध सारंग', prahar: 'High noon',
    mood: 'A patch of shade at midday. Two fourths brush past each other on the way down.',
    up: 'S R M P N', down: 'S R m M P D N',
    vadi: 'R', samvadi: 'P', rests: 'S R P N', drone: 'P', sway: '',
    pakads: ['N. S R', 'R M P M m R', 'P M m R S', "M P N S' N D P"],
  },
  {
    from: 15, name: 'Bhimpalasi', script: 'भीमपलासी', prahar: 'Long afternoon',
    mood: 'Warm and wistful. It keeps leaning on the fourth as if on a balcony rail.',
    up: 'S g m P n', down: 'S R g m P D n',
    vadi: 'm', samvadi: 'S', rests: 'S g m P n', drone: 'P', sway: 'g n',
    pakads: ['n. S m', 'm g P m', 'g m g R S', "P n S' n D P"],
  },
  {
    from: 15, name: 'Multani', script: 'मुल्तानी', prahar: 'Long afternoon',
    mood: 'Long shadows and unfinished business. It circles the third and never quite lets go.',
    up: 'S g M P N', down: 'S r g M P d N',
    vadi: 'P', samvadi: 'S', rests: 'S g P N', drone: 'P', sway: 'g',
    pakads: ['N. S M g P', 'M g M g r S', 'P M g M g r S', 'g M P N'],
  },
  {
    from: 18, name: 'Yaman', script: 'यमन', prahar: 'Lamp-lighting',
    mood: 'Calm and generous. Usually the first raga taught, and nobody ever finishes it.',
    up: 'R G M D N', down: 'S R G M P D N',
    vadi: 'G', samvadi: 'N', rests: 'S R G P N', drone: 'P', sway: '',
    pakads: ['N. R G', 'P M G R S', 'N. R S', 'G M D N D P'],
  },
  {
    from: 18, name: 'Puriya Dhanashree', script: 'पूरिया धनाश्री', prahar: 'Lamp-lighting',
    mood: 'The ten minutes when the sky is on fire. Restless, then suddenly at rest on the fifth.',
    up: 'r G M P d N', down: 'S r G M P d N',
    vadi: 'P', samvadi: 'r', rests: 'S r G P', drone: 'P', sway: 'r',
    pakads: ['N. r G M P', 'P M G M r G', 'M G r S', "M d N S'"],
  },
  {
    from: 21, name: 'Bageshri', script: 'बागेश्री', prahar: 'Late evening',
    mood: 'Waiting for someone who is late, and not minding too much.',
    up: 'S g m D n', down: 'S R g m D n',
    vadi: 'm', samvadi: 'S', rests: 'S g m D', drone: 'm', sway: 'g',
    pakads: ['n. D. S m', 'm D n D m', 'm P D m g R S', 'D. n. S m g'],
  },
  {
    from: 21, name: 'Desh', script: 'देश', prahar: 'Late evening',
    mood: 'The first rain, remembered from another city. Sweet, and homesick underneath.',
    up: 'S R m P N', down: 'S R G m P D n',
    vadi: 'R', samvadi: 'P', rests: 'S R P N', drone: 'P', sway: '',
    pakads: ['R m P n D P', 'm G R G N. S', "m P N S'", 'P D m G R'],
  },
  {
    from: 0, name: 'Malkauns', script: 'मालकौंस', prahar: 'Deep night',
    mood: 'Heavy, slow and very old. Five notes, four of them bent toward the dark.',
    up: 'S g m d n', down: 'S g m d n',
    vadi: 'm', samvadi: 'S', rests: 'S g m d', drone: 'm', sway: 'g d',
    pakads: ['m g m g S', 'd. n. S m', 'g m d m', "d n S' n d m"],
  },
  {
    from: 0, name: 'Chandrakauns', script: 'चंद्रकौंस', prahar: 'Deep night',
    mood: 'Malkauns with one lamp lit. The raised seventh keeps glancing up at the moon.',
    up: 'S g m d N', down: 'S g m d N',
    vadi: 'm', samvadi: 'S', rests: 'S g m d N', drone: 'm', sway: 'g d',
    pakads: ['N. S g m', "g m d N S'", 'm g m g S', 'd N d m'],
  },
  {
    from: 3, name: 'Lalit', script: 'ललित', prahar: 'Before dawn',
    mood: 'Both fourths side by side and no fifth to lean on. The hour before the sky decides.',
    up: 'S r G m M d N', down: 'S r G m M d N',
    vadi: 'm', samvadi: 'S', rests: 'S r G m d', drone: 'm', sway: 'r',
    pakads: ['N. r G m', 'M m G', 'M G r S', 'G m M m G'],
  },
  {
    from: 3, name: 'Jogiya', script: 'जोगिया', prahar: 'Before dawn',
    mood: 'A wanderer singing at the edge of the village, already on the way out.',
    up: 'S r m P d', down: 'S r m P d N',
    vadi: 'm', samvadi: 'S', rests: 'S r m P d', drone: 'P', sway: 'r d',
    pakads: ['r m r S', 'P d m r S', 'm P d', "d S' N d P d m"],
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

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

/** The two ragas of the watch that `hour` falls in. */
export function ragasForHour(hour) {
  return RAGAS.filter((raga) => hour >= raga.from && hour < raga.to);
}

/** The raga for a moment on the listener's own clock. The pair of a watch takes turns, day by day. */
export function ragaForMoment(date) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * MINUTE_MS) / DAY_MS);
  return ragasForHour(date.getHours())[day % 2];
}

/** The other raga of the same watch. */
export function partnerOf(raga) {
  return RAGAS.find((other) => other.from === raga.from && other !== raga);
}
