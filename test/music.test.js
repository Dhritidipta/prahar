import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMelody, ceilingAt, walk } from '../src/melody.js';
import { RAGAS, notesOf, partnerOf, ragaForMoment, ragasForHour } from '../src/ragas.js';
import { createRandom } from '../src/random.js';
import { frequencyOf, parseSwaras } from '../src/swara.js';
import { loadSettings } from '../src/settings.js';

function phrases(raga, count, seed = 7) {
  const melody = createMelody(raga, createRandom(seed));
  return Array.from({ length: count }, () => melody.nextPhrase());
}

test('swara notation covers three octaves and rejects unknown notes', () => {
  assert.deepEqual(parseSwaras("N. S M P'").map((n) => n.step), [-1, 0, 6, 19]);
  assert.throws(() => parseSwaras('S X'), /Unknown swara "X"/);
});

test('tuning is just intonation', () => {
  const [pa, upperSa] = parseSwaras("P S'");
  assert.equal(frequencyOf(pa, 200), 300);
  assert.equal(frequencyOf(upperSa, 200), 400);
});

test('every hour has two ragas, which are partners', () => {
  for (let hour = 0; hour < 24; hour += 1) {
    const [first, second, ...rest] = ragasForHour(hour);
    assert.equal(rest.length, 0);
    assert.equal(partnerOf(first), second);
    assert.equal(partnerOf(second), first);
  }
  assert.deepEqual(ragasForHour(6.5).map((r) => r.name), ['Bhairav', 'Ahir Bhairav']);
  assert.equal(new Set(RAGAS.map((r) => r.name)).size, RAGAS.length);
});

test('the ragas of a watch take turns by date, on the local clock', () => {
  const evening = (day, hour = 23, minute = 59) => ragaForMoment(new Date(2027, 0, day, hour, minute)).name;
  assert.notEqual(evening(1), evening(2));
  assert.equal(evening(1), evening(3));
  assert.equal(evening(1), evening(1, 21, 0));
});

test('a walk climbs by the ascent and falls by the descent', () => {
  const bhimpalasi = RAGAS.find((r) => r.name === 'Bhimpalasi');
  const [sa, upperSa] = parseSwaras("S S'");
  const spell = (notes) => notes.map((n) => n.name).join(' ');
  assert.equal(spell(walk(bhimpalasi, sa, upperSa)), 'g m P n S');
  assert.equal(spell(walk(bhimpalasi, upperSa, sa)), 'n D P m g R S');
});

for (const raga of RAGAS) {
  test(`${raga.name} stays inside its own grammar for 300 phrases`, () => {
    const allowed = new Set(notesOf(raga).concat(raga.pakads.flat().map((n) => n.name)));
    for (const { notes, silence } of phrases(raga, 300)) {
      assert.ok(notes.length > 0);
      assert.ok(silence > 0);
      for (const note of notes) {
        assert.ok(allowed.has(note.name), `${note.name} is not in ${raga.name}`);
        assert.ok(note.step >= -5 && note.step <= 16, `step ${note.step} out of range`);
      }
      assert.ok(notes.at(-1).held, 'a phrase ends on a held note');
    }
  });
}

test('a sitting returns to Sa at the end of each arc', () => {
  for (const raga of RAGAS) {
    assert.equal(phrases(raga, 14).at(-1).notes.at(-1).step, 0);
  }
});

test('the range opens up and then closes again', () => {
  assert.ok(ceilingAt(0) < ceilingAt(4));
  assert.ok(ceilingAt(7) > ceilingAt(13));
});

test('a seed always gives the same music, and a new seed gives new music', () => {
  assert.deepEqual(phrases(RAGAS[0], 20, 1), phrases(RAGAS[0], 20, 1));
  assert.notDeepEqual(phrases(RAGAS[0], 20, 1), phrases(RAGAS[0], 20, 2));
});

test('settings remember a pitch, and ignore one that does not exist', () => {
  const holding = (value) => ({ getItem: () => JSON.stringify(value) });
  assert.equal(loadSettings(holding({ pitch: 'F' })).pitch, 'F');
  assert.equal(loadSettings(holding({ pitch: 'constructor' })).pitch, 'C#');
});
