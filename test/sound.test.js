import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lightAt, mix, skyAt } from '../src/sky.js';
import { santoorString, tanpuraString } from '../src/strings.js';

const RATE = 22050;

/** Strength of one frequency in a slice of samples (a single DFT bin). */
function strength(samples, frequency, from, seconds) {
  const start = Math.round(from * RATE);
  const length = Math.round(seconds * RATE);
  let real = 0;
  let imaginary = 0;
  for (let i = 0; i < length; i += 1) {
    const angle = (2 * Math.PI * frequency * i) / RATE;
    real += samples[start + i] * Math.cos(angle);
    imaginary += samples[start + i] * Math.sin(angle);
  }
  return Math.hypot(real, imaginary) / length;
}

for (const [name, pluck] of [['tanpura', tanpuraString], ['santoor', santoorString]]) {
  test(`${name} is in tune, never clips, and fades to silence`, () => {
    const samples = pluck(220, RATE);
    assert.ok(samples.every((value) => Number.isFinite(value) && Math.abs(value) <= 0.81));
    const inTune = strength(samples, 220, 0.1, 1);
    assert.ok(inTune > 4 * strength(samples, 233, 0.1, 1));
    assert.ok(inTune > 4 * strength(samples, 208, 0.1, 1));
    assert.ok(Math.abs(samples.at(-1)) < 1e-6);
  });
}

test('the tanpura shimmer sinks from high overtones to low ones', () => {
  const samples = tanpuraString(130, RATE);
  const highToLow = (at) => strength(samples, 130 * 10, at, 0.5) / strength(samples, 130 * 3, at, 0.5);
  assert.ok(highToLow(0.3) > 2 * highToLow(3));
});

test('the sky is a valid colour at every minute and has no jump at midnight', () => {
  for (let minute = 0; minute < 1440; minute += 1) {
    for (const colour of Object.values(skyAt(minute / 60))) assert.match(colour, /^#[0-9a-f]{6}$/);
  }
  assert.deepEqual(skyAt(0), skyAt(24));
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});

test('the sun is highest at noon and the moon at midnight', () => {
  assert.deepEqual(lightAt(12), { isDay: true, x: 0.5, height: 1 });
  assert.equal(lightAt(0).isDay, false);
  assert.equal(lightAt(0).height, 1);
});
