// The colour of the sky at any hour, blended between hand-picked moments.
// Each row: hour, zenith, middle, horizon, far hills, water.
const MOMENTS = [
  [0, '#070b1c', '#0d1430', '#1a2145', '#0a0f22', '#0b1128'],
  [3.5, '#0a1026', '#17204a', '#33305c', '#0d132b', '#111838'],
  [5.2, '#16275a', '#5b4a7c', '#d98a77', '#1c2148', '#3d3a66'],
  [6.3, '#3e6a9c', '#d9a58f', '#ffc27a', '#35456b', '#8d7f8f'],
  [8.5, '#4c93c4', '#9fcbdc', '#f7e6c4', '#4b7288', '#7fb0c0'],
  [12.5, '#2f86c1', '#7fc0dd', '#dcefea', '#4a7f8c', '#63a6bd'],
  [15.5, '#3f86b3', '#a8c6c4', '#f6dca6', '#567a7c', '#7fa9a8'],
  [17.6, '#3a5a8c', '#d58a63', '#ffb347', '#4a3f5c', '#a26f5e'],
  [18.8, '#1d2a5c', '#8c4a6c', '#f0764a', '#2a2347', '#5c3a5c'],
  [20.2, '#0d1537', '#232a5c', '#4d3b66', '#121736', '#1a2149'],
  [24, '#070b1c', '#0d1430', '#1a2145', '#0a0f22', '#0b1128'],
];

const PARTS = ['zenith', 'middle', 'horizon', 'hills', 'water'];

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(a, b, amount) {
  const [from, to] = [channels(a), channels(b)];
  const blended = from.map((value, i) => Math.round(value + (to[i] - value) * amount));
  return `#${blended.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

export function skyAt(hour) {
  const wrapped = ((hour % 24) + 24) % 24;
  const after = MOMENTS.findIndex(([time]) => time > wrapped);
  const [start, end] = [MOMENTS[after - 1], MOMENTS[after]];
  const amount = (wrapped - start[0]) / (end[0] - start[0]);
  return Object.fromEntries(PARTS.map((part, i) => [part, mix(start[i + 1], end[i + 1], amount)]));
}

/** Where the sun or moon hangs: x across the sky, and height from 0 (horizon) to 1. */
export function lightAt(hour) {
  const isDay = hour >= 6 && hour < 18;
  const progress = isDay ? (hour - 6) / 12 : (((hour - 18) + 24) % 24) / 12;
  return { isDay, x: progress, height: Math.sin(progress * Math.PI) };
}
