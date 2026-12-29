import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMelody } from '../src/melody.js';
import { RAGAS } from '../src/ragas.js';
import { createRandom } from '../src/random.js';
import { TAALS, fitToTaal, nextLanding, nextSam, tihaiBefore, tihaiSeconds } from '../src/rhythm.js';
import { voicesOf } from '../src/tabla.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const { teentaal, rupak } = TAALS;

test('every taal has its traditional number of beats, and only strokes the tabla knows', () => {
  const lengths = Object.fromEntries(Object.values(TAALS).map((taal) => [taal.id, taal.beats.length]));
  assert.deepEqual(lengths, { teentaal: 16, ektaal: 12, jhaptaal: 10, keherwa: 8, rupak: 7 });
  for (const { label, beats, landings } of Object.values(TAALS)) {
    assert.ok(label.includes(`${beats.length} beats`));
    assert.equal(landings[0], 0);
    for (const stroke of beats.flat()) assert.ok(voicesOf(stroke), stroke);
  }
  assert.deepEqual(rupak.landings, [0, 3, 5]);
});

test('sam comes round once a cycle, and a time that is on sam stays there', () => {
  near(nextSam(teentaal, 5, 5), 5);
  near(nextSam(teentaal, 5, 5.01), 5 + teentaal.length);
  near(nextSam(teentaal, 5, 5 + teentaal.length * 3), 5 + teentaal.length * 3);
  near(nextSam(teentaal, 5, 1), 5);
});

test('a phrase lands on the next section, or waits a little for sam', () => {
  const { beat, length } = teentaal;
  near(nextLanding(teentaal, 0, beat * 1), beat * 4);
  near(nextLanding(teentaal, 0, beat * 4), beat * 4);
  near(nextLanding(teentaal, 0, beat * 9), beat * 12);
  near(nextLanding(teentaal, 0, beat * 12.5), length);
});

for (const taal of Object.values(TAALS)) {
  test(`melody and ${taal.id} stay together for 200 phrases`, () => {
    const melody = createMelody(RAGAS[0], createRandom(3));
    const samAt = 5.4;
    let earliest = samAt;
    for (let i = 0; i < 200; i += 1) {
      const { notes, silence } = melody.nextPhrase();
      const fitted = fitToTaal(notes, { taal, earliest, landOn: (time) => nextLanding(taal, samAt, time) });
      assert.ok(fitted.startsAt >= earliest - 1e-6);
      assert.deepEqual(fitted.notes.map((n) => n.step), notes.map((n) => n.step));
      const lead = fitted.notes.slice(0, -1).reduce((sum, note) => sum + note.seconds, 0);
      near(fitted.startsAt + lead, fitted.landsAt);
      const beat = ((fitted.landsAt - samAt) / taal.beat) % taal.beats.length;
      assert.ok(taal.landings.includes(Math.round(beat) % taal.beats.length), `beat ${beat}`);
      near(beat, Math.round(beat));
      earliest = fitted.landsAt + fitted.notes.at(-1).seconds + silence;
    }
  });
}

test('a tihai says the same thing three times and ends on sam', () => {
  const strokes = tihaiBefore(teentaal, 100);
  assert.equal(strokes.length, 9);
  near(strokes.at(-1).at, 100);
  near(strokes[0].at, 100 - tihaiSeconds(teentaal));
  const figure = (i) => strokes.slice(i, i + 3).map(({ at, stroke }) => [(at - strokes[i].at).toFixed(4), stroke]);
  assert.deepEqual(figure(0), figure(3));
  assert.deepEqual(figure(3), figure(6));
});
