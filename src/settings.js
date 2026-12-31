import { TAALS } from './rhythm.js';
import { PITCHES, USUAL_PITCH } from './swara.js';

const KEY = 'prahar.settings';
export const LEVELS = ['drone', 'melody', 'tabla', 'rain'];
const DEFAULTS = {
  instrument: 'bansuri', pitch: USUAL_PITCH, taal: 'none', drone: 0.5, melody: 0.5, tabla: 0.5, rain: 0.15,
};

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
    ...Object.fromEntries(LEVELS.map((name) => [name, level(name)])),
    instrument: saved.instrument === 'santoor' ? 'santoor' : DEFAULTS.instrument,
    pitch: Object.hasOwn(PITCHES, saved.pitch) ? saved.pitch : DEFAULTS.pitch,
    taal: Object.hasOwn(TAALS, saved.taal) ? saved.taal : DEFAULTS.taal,
  };
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Playing matters more than remembering the volume.
  }
}
