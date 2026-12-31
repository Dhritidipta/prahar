import { makeInstallable } from './install.js';
import { createPractice } from './practice.js';
import { createRandom } from './random.js';
import { notesOf, partnerOf, ragaForMoment } from './ragas.js';
import { recordPerformance } from './recording.js';
import { TAALS } from './rhythm.js';
import { createScene } from './scene.js';
import { LEVELS, loadSettings, saveSettings } from './settings.js';
import { createStage } from './stage.js';
import { openStorage } from './storage.js';
import { PITCHES, devanagariOf } from './swara.js';
import { clockFace, createTimer } from './timer.js';
import { clockLabel, createWatchStrip } from './watches.js';

const RECORDING_SECONDS = 180;
/** A note that sounded longer ago than this no longer lights up in the scale. */
const FRESH_SECONDS = 0.5;
const SAVE_LABEL = 'Save 3 minutes as audio';

const $ = (id) => document.getElementById(id);
const storage = openStorage();
const settings = loadSettings(storage);
const scene = createScene($('scene'), {
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
});

const timer = createTimer();
const practice = createPractice({ list: $('phrase'), message: $('teacher') });
const watches = createWatchStrip($('prahars'), (chosen) => choose(chosen, { follow: false }));

let stage = null;
let playing = false;
let followingClock = true;
let raga = ragaForMoment(new Date());
let shownHour = clockHour();
let suspendTimer = null;
/** Set while the melody is finding its way home at the end of a sitting. */
let homecoming = null;
let wakeLock = null;

function clockHour() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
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
  $('partner').textContent = `Play ${partnerOf(raga).name} instead`;
  watches.show(raga);
  $('now').hidden = followingClock;
  document.title = `${raga.name} · Prahar`;
}

function choose(next, { follow }) {
  followingClock = follow;
  const changed = next !== raga;
  raga = next;
  showRaga();
  if (changed) restart();
}

/** Some changes, such as another raga or pitch, need the music to start afresh. */
function restart() {
  if (!playing) return;
  // Choosing something new during the last notes means the listener wants to go on.
  cancelHomecoming();
  beginMusic();
}

/** Starts the raga, or a lesson in it. */
function beginMusic() {
  const isLesson = $('practise').getAttribute('aria-pressed') === 'true';
  stage.begin(raga, { isLesson });
  if (isLesson) practice.start(stage, raga, createRandom(Date.now()));
  $('scale').hidden = isLesson;
}

function setPractising(value) {
  $('practise').setAttribute('aria-pressed', String(value));
  if (!value) endPractice();
  if (playing) restart();
  else if (value) play();
}

/** Closes the microphone and brings the scale back. */
function endPractice() {
  const tally = practice.stop();
  $('scale').hidden = false;
  if (tally?.phrases) $('teacher').textContent = `You sang ${tally.right} of ${tally.phrases} phrases right.`;
}

function openStage() {
  const context = new AudioContext({ latencyHint: 'playback' });
  stage = createStage(context, createRandom(Date.now()));
  applySettings(stage);
}

function applySettings(target) {
  target.setSa(PITCHES[settings.pitch]);
  target.setTaal(settings.taal);
  target.setInstrument(settings.instrument);
  for (const name of LEVELS) target.setLevel(name, settings[name]);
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
  beginMusic();
  if (timer.left(Date.now()) === null) startSitting();
  else timer.resume(Date.now());
}

function pause(message = 'Paused') {
  cancelHomecoming();
  endPractice();
  setPlaying(false, message);
  timer.pause(Date.now());
  stage.hush();
  suspendTimer = setTimeout(() => stage.context.suspend(), 1500);
}

function startSitting() {
  timer.start(Number($('sitting').value), Date.now());
  showRemaining();
}

function showRemaining() {
  const left = timer.left(Date.now());
  $('remaining').textContent = left === null ? '' : clockFace(left);
}

/** The clock ran out: let the melody resolve, then stop. */
function endSitting() {
  timer.clear();
  endPractice();
  homecoming = setTimeout(() => pause('Your sitting is over'), stage.finish() * 1000);
}

function cancelHomecoming() {
  clearTimeout(homecoming);
  homecoming = null;
}

/** Moves on when a new watch begins, and leaves the listener's choice within a watch alone. */
function followClock() {
  const current = ragaForMoment(new Date());
  if (current.from !== raga.from) choose(current, { follow: true });
}

function everyQuarterSecond() {
  // A new watch can wait until the last notes of a sitting are over.
  if (followingClock && !homecoming) followClock();
  if (!playing) return;
  stage.tick();
  if (timer.isOver(Date.now())) endSitting();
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
    for (const { note, ago } of stage.takeSoundedNotes()) {
      // Coming back to a hidden page, the lamps are where they would have drifted to.
      scene.addLamp(note, seconds - ago);
      if (ago < FRESH_SECONDS) lightUp(note);
    }
  }
  scene.draw(shownHour, seconds);
  requestAnimationFrame(frame);
}

/** Makes a fresh performance as a file, for an alarm tone or a video. */
async function saveRecording() {
  const button = $('save');
  const chosen = raga;
  button.disabled = true;
  $('status').textContent = button.textContent = `Making ${chosen.name}…`;
  try {
    const file = await recordPerformance(chosen, { seconds: RECORDING_SECONDS, seed: Date.now(), prepare: applySettings });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${chosen.name}.wav`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    $('status').textContent = 'Saved to your downloads';
    button.textContent = SAVE_LABEL;
  } catch {
    $('status').textContent = button.textContent = 'This browser can\'t record';
  } finally {
    button.disabled = false;
  }
}

/** A choice that is remembered, and heard once the music starts afresh. */
function bindSelect(name, apply) {
  $(name).value = settings[name];
  $(name).addEventListener('change', () => {
    settings[name] = $(name).value;
    saveSettings(storage, settings);
    apply(settings[name]);
    restart();
  });
}

function showTablaLevel() {
  $('tabla-mix').hidden = !(settings.taal in TAALS);
}

function bindControls() {
  $('play').addEventListener('click', () => (playing ? pause() : play()));
  $('practise').addEventListener('click', () => setPractising($('practise').getAttribute('aria-pressed') !== 'true'));
  $('now').addEventListener('click', () => choose(ragaForMoment(new Date()), { follow: true }));
  $('partner').addEventListener('click', () => choose(partnerOf(raga), { follow: followingClock }));
  $('save').addEventListener('click', saveRecording);
  $('sitting').addEventListener('change', () => {
    timer.clear();
    if (homecoming) restart();
    if (playing) startSitting();
  });
  $('desk-toggle').addEventListener('click', toggleDesk);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) showDesk(true); });
  document.addEventListener('visibilitychange', comeBack);
  $('pitch').append(...Object.keys(PITCHES).map((name) => new Option(name, name)));
  bindSelect('pitch', (value) => stage?.setSa(PITCHES[value]));
  $('taal').append(...Object.values(TAALS).map(({ id, label }) => new Option(label, id)));
  showTablaLevel();
  bindSelect('taal', (value) => {
    stage?.setTaal(value);
    showTablaLevel();
  });
  for (const input of document.querySelectorAll('[name="instrument"]')) {
    input.checked = input.value === settings.instrument;
    input.addEventListener('change', () => {
      settings.instrument = input.value;
      stage?.setInstrument(input.value);
      saveSettings(storage, settings);
    });
  }
  for (const name of LEVELS) {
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

$('save').textContent = SAVE_LABEL;
bindControls();
showRaga();
scene.resize();
new ResizeObserver(scene.resize).observe($('scene'));
setInterval(everyQuarterSecond, 250);
requestAnimationFrame(frame);
makeInstallable();
