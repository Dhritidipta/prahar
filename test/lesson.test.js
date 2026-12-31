import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centsFrom, createLesson, markSinging } from '../src/lesson.js';
import { detectPitch, loudnessOf, samplesNeeded } from '../src/pitch.js';
import { RAGAS } from '../src/ragas.js';
import { createRandom } from '../src/random.js';
import { frequencyOf, parseSwaras } from '../src/swara.js';

const RATE = 44_100;
const SA = 138.6;

/** A voice-like sound: many overtones, some louder than the note itself. */
function voice(frequency, { noise = 0, seed = 1 } = {}) {
  const random = createRandom(seed);
  const overtones = [0.5, 1, 0.8, 0.4, 0.3, 0.2];
  return Float32Array.from({ length: samplesNeeded(RATE) }, (_, i) => random.between(-noise, noise)
    + 0.1 * overtones.reduce((sum, level, n) => sum + level * Math.sin((2 * Math.PI * frequency * (n + 1) * i) / RATE), 0));
}

/** What a singer who is `cents` off is heard as, 40 ms at a time, at their own speed. */
function sing(text, { cents = 0, looks = 15, octave = 0 } = {}) {
  return parseSwaras(text).flatMap((note) => Array(looks).fill(frequencyOf(note, SA) * 2 ** (cents / 1200 + octave)));
}

test('the pitch of a voice is found to within a few cents, through some noise', () => {
  for (const frequency of [82, 138.6, 220, 415.3, 780]) {
    const found = detectPitch(voice(frequency, { noise: 0.03 }), RATE);
    assert.ok(Math.abs(1200 * Math.log2(found / frequency)) < 6, `${found} for ${frequency}`);
  }
});

test('noise and silence have no pitch', () => {
  const random = createRandom(4);
  assert.equal(detectPitch(new Float32Array(samplesNeeded(RATE)), RATE), null);
  assert.equal(detectPitch(Float32Array.from({ length: samplesNeeded(RATE) }, () => random.between(-1, 1)), RATE), null);
  assert.equal(detectPitch(new Float32Array(10), RATE), null);
  assert.ok(Math.abs(loudnessOf(new Float32Array(100).fill(0.5)) - 0.5) < 1e-6);
});

test('cents are counted from the nearest octave of the note', () => {
  const [ga] = parseSwaras('G');
  assert.ok(Math.abs(centsFrom(ga, frequencyOf(ga, SA) * 4, SA)) < 1e-6);
  assert.ok(Math.abs(centsFrom(ga, (frequencyOf(ga, SA) / 2) * 2 ** (-30 / 1200), SA) + 30) < 1e-6);
});

test('a phrase sung well is right, at any speed and in any octave', () => {
  const notes = parseSwaras('S R G P');
  const allGood = ['good', 'good', 'good', 'good'];
  assert.deepEqual(markSinging(notes, sing('S R G P'), SA), allGood);
  assert.deepEqual(markSinging(notes, sing('S R G P', { looks: 5, octave: 1 }), SA), allGood);
  assert.deepEqual(markSinging(notes, sing('S R G P', { cents: 20, octave: -1 }), SA), allGood);
});

test('notes that are off, wrong or left out are named', () => {
  const notes = parseSwaras('S R G P');
  assert.deepEqual(markSinging(notes, sing('S R G P', { cents: -50 }), SA), ['low', 'low', 'low', 'low']);
  assert.deepEqual(markSinging(notes, sing('S R G P', { cents: 50 }), SA), ['high', 'high', 'high', 'high']);
  assert.deepEqual(markSinging(notes, sing('S R P'), SA), ['good', 'good', 'missed', 'good']);
  assert.deepEqual(markSinging(notes, sing('S R g P'), SA), ['good', 'good', 'missed', 'good']);
  assert.deepEqual(markSinging(notes, [], SA), ['missed', 'missed', 'missed', 'missed']);
});

test('a note that comes back is marked twice', () => {
  assert.deepEqual(markSinging(parseSwaras('G R G S'), sing('G R G S'), SA), ['good', 'good', 'good', 'good']);
  assert.equal(markSinging(parseSwaras('G R G S'), sing('G R S'), SA).filter((mark) => mark === 'good').length, 3);
});

test('a drone on Sa does not pass for a phrase', () => {
  const marks = markSinging(parseSwaras('G m P'), sing('S', { looks: 80 }), SA);
  assert.deepEqual(marks, ['missed', 'missed', 'missed']);
});

test('phrases grow while they go right, and repeat or shrink when they do not', () => {
  for (const raga of RAGAS) {
    const lesson = createLesson(raga, createRandom(5));
    const all = (mark) => lesson.phrase.map(() => mark);
    const lengths = [lesson.phrase.length];
    for (let i = 0; i < 7; i += 1) {
      assert.match(lesson.judge(all('good')), /^Every note/);
      lengths.push(lesson.phrase.length);
    }
    assert.deepEqual(lengths, [3, 4, 5, 6, 7, 8, 8, 8], raga.name);

    const hard = lesson.phrase;
    assert.match(lesson.judge(all('missed')), /^0 of 8 notes\. Once more/);
    lesson.judge(all('low'));
    assert.equal(lesson.phrase, hard);
    assert.match(lesson.judge(all('high')), /different one/);
    assert.equal(lesson.phrase.length, 7);
    assert.deepEqual(lesson.tally, { phrases: 8, right: 7 });
  }
});

test('without a listener every phrase comes twice', () => {
  const lesson = createLesson(RAGAS[0], createRandom(5));
  const first = lesson.phrase;
  assert.equal(lesson.judge(null), '');
  assert.equal(lesson.phrase, first);
  lesson.judge(null);
  assert.notEqual(lesson.phrase, first);
  assert.equal(lesson.tally.phrases, 0);
});
