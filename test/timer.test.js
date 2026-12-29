import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clockFace, createTimer } from '../src/timer.js';

const MINUTE = 60_000;

test('a sitting counts down, and a pause stops the count', () => {
  const timer = createTimer();
  timer.start(25, 0);
  assert.equal(timer.left(5 * MINUTE), 20 * MINUTE);
  timer.pause(5 * MINUTE);
  assert.equal(timer.left(90 * MINUTE), 20 * MINUTE);
  timer.resume(90 * MINUTE);
  assert.ok(!timer.isOver(109 * MINUTE));
  assert.ok(timer.isOver(110 * MINUTE));
  timer.clear();
  assert.equal(timer.left(0), null);
  assert.ok(!timer.isOver(Infinity));
});

test('without a limit there is nothing to count, paused or not', () => {
  const timer = createTimer();
  timer.start(0, 0);
  timer.pause(MINUTE);
  timer.resume(2 * MINUTE);
  assert.equal(timer.left(3 * MINUTE), null);
  assert.ok(!timer.isOver(3 * MINUTE));
});

test('the clock face rounds up, so it reaches zero only at the end', () => {
  assert.equal(clockFace(25 * MINUTE), '25:00');
  assert.equal(clockFace(61_001), '1:02');
  assert.equal(clockFace(1), '0:01');
  assert.equal(clockFace(-5), '0:00');
});
