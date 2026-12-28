import { PITCHES, USUAL_PITCH } from './swara.js';

const KEY = 'prahar.settings';
const DEFAULTS = { instrument: 'bansuri', pitch: USUAL_PITCH, drone: 0.5, melody: 0.5, rain: 0.15 };

/** Storage can be blocked or hold anything, so every value is checked on the way in. */
export function loadSettings(storage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(KEY)) ?? {};
  } catch {
    // Unreadable settings are the same as none.
  }
  const level = (name) => (saved[name] >= 0 && saved[name] <= 1 ? Number(saved[name]) : DEFAULTS[name]);
  return {
    instrument: saved.instrument === 'santoor' ? 'santoor' : DEFAULTS.instrument,
    pitch: Object.hasOwn(PITCHES, saved.pitch) ? saved.pitch : DEFAULTS.pitch,
    drone: level('drone'),
    melody: level('melody'),
    rain: level('rain'),
  };
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Playing matters more than remembering the volume.
  }
}
