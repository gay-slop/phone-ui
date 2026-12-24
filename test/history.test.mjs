import assert from 'node:assert/strict';
import test from 'node:test';
import { tabHistory } from '../src/history.js';

test('each tab keeps its own trail', () => {
  const [a, b, deep, deeper] = [{}, {}, {}, {}];
  let changes = 0;
  const h = tabHistory({ a: [a], b: [b] }, 'a', () => { changes += 1; });
  h.push(deep);
  h.push(deeper);
  assert.equal(h.current, deeper);
  assert.equal(h.previous, deep);
  h.select('b');
  assert.equal(h.depth, 0);
  assert.equal(h.pop(), false);
  assert.equal(h.current, b);
  h.select('a');
  assert.equal(h.current, deeper);
  assert.equal(h.pop(9), true);
  assert.equal(h.current, a);
  assert.equal(changes, 5);
});

test('replace, reset and popping another tab', () => {
  const h = tabHistory({ a: [1], b: [2, 3] });
  h.push(4);
  const before = h.trail();
  h.replace(5);
  assert.deepEqual(before, [1, 4]);
  assert.deepEqual(h.trail(), [1, 5]);
  assert.equal(h.pop(1, 'b'), true);
  assert.deepEqual(h.trail('b'), [2]);
  h.push(6, 'b');
  h.replace(7, 'b');
  assert.deepEqual(h.trail('b'), [2, 7]);
  assert.equal(h.current, 5);
  h.reset();
  assert.deepEqual(h.trail(), [1]);
  assert.throws(() => h.reset('a', []));
  assert.throws(() => h.select('c'));
});
