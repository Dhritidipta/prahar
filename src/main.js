import { createRandom } from './random.js';
import { RAGAS, notesOf, ragaForHour } from './ragas.js';
import { createScene } from './scene.js';
import { loadSettings, saveSettings } from './settings.js';
import { skyAt } from './sky.js';
import { createStage } from './stage.js';
import { openStorage } from './storage.js';
import { PITCHES, devanagariOf } from './swara.js';

const $ = (id) => document.getElementById(id);
const storage = openStorage();
const settings = loadSettings(storage);
const scene = createScene($('scene'), {
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
});

let stage = null;
let playing = false;
let followingClock = true;
let raga = ragaForHour(clockHour());
let shownHour = clockHour();
let endsAt = null;
let remainingMs = null;
let suspendTimer = null;
let wakeLock = null;

function clockHour() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

function clockLabel(hour) {
  const suffix = hour % 24 < 12 ? 'am' : 'pm';
  return `${hour % 12 || 12} ${suffix}`;
}

function showRaga() {
  $('script').textContent = raga.script;
  $('name').textContent = raga.name;
  $('mood').textContent = raga.mood;
  $('watch').textContent = `${raga.prahar}, ${clockLabel(raga.from)} to ${clockLabel(raga.to)}`;
  $('scale').replaceChildren(...notesOf(raga).map((name) => {
    const item = document.createElement('li');
    item.lang = 'hi';
    item.dataset.note = name;
    item.textContent = devanagariOf(name);
    return item;
  }));
  for (const button of $('prahars').children) {
    button.setAttribute('aria-pressed', String(button.dataset.raga === raga.name));
  }
  $('now').hidden = followingClock;
  document.title = `${raga.name} · Prahar`;
}

function choose(next, { follow }) {
  followingClock = follow;
  const changed = next !== raga;
  raga = next;
  showRaga();
  if (changed && playing) stage.begin(raga);
}

function openStage() {
  const context = new AudioContext({ latencyHint: 'playback' });
  stage = createStage(context, createRandom(Date.now()));
  stage.setSa(PITCHES[settings.pitch]);
  stage.setInstrument(settings.instrument);
  for (const name of ['drone', 'melody', 'rain']) stage.setLevel(name, settings[name]);
}

function setPlaying(value, message) {
  playing = value;
  $('play').setAttribute('aria-pressed', String(value));
  $('play-label').textContent = value ? 'Pause' : 'Begin';
  $('status').textContent = message;
  keepAwake();
}

/** A phone that locks itself would cut the music off, so ask it not to while playing. */
async function keepAwake() {
  if (!playing) {
    wakeLock?.release();
    wakeLock = null;
  } else if (!wakeLock || wakeLock.released) {
    wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
    if (!playing) keepAwake();
  }
}

/** Coming back to the page: the phone drops the wake lock, and sometimes the sound too. */
function comeBack() {
  if (document.hidden || !playing) return;
  keepAwake();
  stage.context.resume();
}

function showDesk(visible) {
  $('desk').hidden = !visible;
  $('desk-toggle').setAttribute('aria-expanded', String(visible));
  $('desk-toggle').textContent = visible ? 'Hide controls' : 'Show controls';
}

async function toggleDesk() {
  const hide = !$('desk').hidden;
  showDesk(!hide);
  // Full screen is a nicety that previews and some browsers refuse.
  if (hide) await document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) await document.exitFullscreen();
}

async function play() {
  clearTimeout(suspendTimer);
  if (!stage) openStage();
  setPlaying(true, `Playing raga ${raga.name}`);
  await stage.context.resume();
  if (!playing) return;
  stage.begin(raga);
  if (remainingMs === null) startSitting();
  else endsAt = Date.now() + remainingMs;
}

function pause(message = 'Paused') {
  setPlaying(false, message);
  if (endsAt !== null) remainingMs = Math.max(0, endsAt - Date.now());
  endsAt = null;
  stage.hush();
  suspendTimer = setTimeout(() => stage.context.suspend(), 1500);
}

function startSitting() {
  const minutes = Number($('sitting').value);
  endsAt = minutes ? Date.now() + minutes * 60_000 : null;
  remainingMs = null;
  showRemaining();
}

function showRemaining() {
  const left = endsAt === null ? remainingMs : endsAt - Date.now();
  if (left === null) {
    $('remaining').textContent = '';
    return;
  }
  const seconds = Math.max(0, Math.ceil(left / 1000));
  $('remaining').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The clock ran out: let the melody resolve, then stop. */
function endSitting() {
  endsAt = null;
  remainingMs = null;
  const seconds = stage.finish();
  const finished = raga;
  setTimeout(() => {
    if (playing && raga === finished && endsAt === null) pause('Your sitting is over');
  }, seconds * 1000);
}

function everyQuarterSecond() {
  if (followingClock) {
    const current = ragaForHour(clockHour());
    if (current !== raga) choose(current, { follow: true });
  }
  if (!playing) return;
  stage.tick();
  if (endsAt !== null && Date.now() >= endsAt) endSitting();
  showRemaining();
}

function lightUp(note) {
  const item = $('scale').querySelector(`[data-note="${note.name}"]`);
  if (!item) return;
  item.classList.add('sounding');
  clearTimeout(item.fade);
  item.fade = setTimeout(() => item.classList.remove('sounding'), note.seconds * 800);
}

function frame(milliseconds) {
  const seconds = milliseconds / 1000;
  const wanted = followingClock ? clockHour() : (raga.from + 1.5);
  // Travel the short way around midnight.
  const distance = ((wanted - shownHour + 36) % 24) - 12;
  shownHour = (shownHour + distance * 0.035 + 24) % 24;
  if (playing) {
    for (const note of stage.takeSoundedNotes()) {
      scene.addLamp(note, seconds);
      lightUp(note);
    }
  }
  scene.draw(shownHour, seconds);
  requestAnimationFrame(frame);
}

function buildPraharButtons() {
  const fromDawn = [...RAGAS].sort((a, b) => ((a.from + 18) % 24) - ((b.from + 18) % 24));
  $('prahars').append(...fromDawn.map((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.raga = item.name;
    button.setAttribute('aria-label', `${clockLabel(item.from)} ${item.name}, until ${clockLabel(item.to)}`);
    const sky = document.createElement('span');
    sky.className = 'sky';
    const colours = [0, 1, 2, 3].map((h) => skyAt(item.from + h).horizon);
    sky.style.background = `linear-gradient(90deg, ${colours.join(', ')})`;
    const time = document.createElement('span');
    time.textContent = clockLabel(item.from);
    const name = document.createElement('span');
    name.className = 'raga';
    name.textContent = ` ${item.name}`;
    button.append(sky, time, name);
    button.addEventListener('click', () => choose(item, { follow: false }));
    return button;
  }));
}

function bindControls() {
  $('play').addEventListener('click', () => (playing ? pause() : play()));
  $('now').addEventListener('click', () => choose(ragaForHour(clockHour()), { follow: true }));
  $('sitting').addEventListener('change', () => {
    remainingMs = null;
    if (playing) startSitting();
  });
  $('desk-toggle').addEventListener('click', toggleDesk);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) showDesk(true); });
  document.addEventListener('visibilitychange', comeBack);
  $('pitch').append(...Object.keys(PITCHES).map((name) => new Option(name, name)));
  $('pitch').value = settings.pitch;
  $('pitch').addEventListener('change', () => {
    settings.pitch = $('pitch').value;
    saveSettings(storage, settings);
    stage?.setSa(PITCHES[settings.pitch]);
    if (playing) stage.begin(raga);
  });
  for (const input of document.querySelectorAll('[name="instrument"]')) {
    input.checked = input.value === settings.instrument;
    input.addEventListener('change', () => {
      settings.instrument = input.value;
      stage?.setInstrument(input.value);
      saveSettings(storage, settings);
    });
  }
  for (const name of ['drone', 'melody', 'rain']) {
    const slider = $(`level-${name}`);
    slider.value = settings[name];
    slider.addEventListener('input', () => {
      settings[name] = Number(slider.value);
      stage?.setLevel(name, settings[name]);
      saveSettings(storage, settings);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest('button, select, input')) return;
    if (event.key === ' ') {
      event.preventDefault();
      $('play').click();
    } else if (/^[1-8]$/.test(event.key)) {
      $('prahars').children[event.key - 1].click();
    }
  });
}

buildPraharButtons();
bindControls();
showRaga();
scene.resize();
new ResizeObserver(scene.resize).observe($('scene'));
setInterval(everyQuarterSecond, 250);
requestAnimationFrame(frame);
