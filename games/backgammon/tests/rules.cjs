const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = ['assets', 'engine', 'brain']
  .map((k) => fs.readFileSync(path.join(__dirname, '..', k + '.js'), 'utf8'))
  .join('\n');
const { E, brain, next } = new Function(
  source + ';const E=createEngine(ASSETS);return {E,brain:createBrain(E),next:nextCrawford}',
)();
const position = (me, them = {}) =>
  Int8Array.from([me, them].flatMap((x) => Object.assign(Array(26).fill(0), x)));
test('bar entry comes first and a closed board forces a pass', () => {
  const p = position({ 25: 1, 6: 14 }, { 1: 2, 2: 2, 3: 11 });
  assert.equal(E.maxUse(p, [1, 2]), 0);
  assert.deepEqual(
    E.legalSteps(p, [4, 1]).map((s) => s.from),
    [25],
  );
});
test('forced higher die when only one can be used', () => {
  const p = position({ 1: 1, 0: 14 }, { 5: 15 });
  assert.deepEqual(
    E.legalSteps(p, [1, 6]).map((s) => s.die),
    [6],
  );
});
test('cannot waste a die by moving in the wrong order', () => {
  const p = position({ 25: 1, 0: 14 }, { 3: 2, 6: 13 });
  assert.deepEqual(
    E.legalSteps(p, [3, 2]).map((s) => s.die),
    [2],
  );
});
test('bear off exactly or overshoot only the rearmost checker', () => {
  const p = position({ 2: 2, 4: 2, 0: 11 }, { 4: 15 });
  assert.deepEqual(
    E.legalSteps(p, [6]).map((s) => s.from),
    [4],
  );
  assert.equal(E.dest(p, 2, 2, 4), 0);
  assert.equal(E.dest(p, 2, 2, 7), -1);
});
test('doubles use four moves in the generator and incremental play', () => {
  const p = E.start(),
    g = E.makeGen();
  g.gen(p, 3, 3);
  assert.equal(g.best, 4);
  assert.equal(E.maxUse(p, [3, 3, 3, 3]), 4);
  for (let i = 0; i < g.n; i++) assert.equal(g.moves(i).length, 4);
});
test('Crawford disables the cube once, post-Crawford re-enables it', () => {
  const ctx = { cubeOn: true, me: 3, cube: 1, owner: 0 };
  assert.equal(next(0, 5, 3), 0);
  assert.equal(next(0, 5, 4), 1);
  assert.equal(E.canDouble({ ...ctx, crawford: true }), false);
  assert.equal(next(1, 5, 3), 2);
  assert.equal(next(2, 5, 4), 2);
  assert.equal(E.canDouble({ ...ctx, crawford: false }), true);
  assert.equal(E.canDouble({ ...ctx, owner: -1 }), false);
});
test('all opening rolls have consistent generator and interactive moves', () => {
  const p = E.start(),
    g = E.makeGen();
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      g.gen(p, a, b);
      const dice = a === b ? [a, a, a, a] : [a, b];
      assert.equal(g.best, E.maxUse(p, dice));
      for (let i = 0; i < g.n; i++) {
        let cur = p,
          rest = dice;
        for (const [from, to] of g.moves(i)) {
          const step = E.legalSteps(cur, rest).find((s) => s.from === from && s.to === to);
          assert.ok(step);
          cur = step.pos;
          rest = step.rest;
        }
        assert.deepEqual([...cur], [...g.pos(i)]);
      }
    }
});
test('hint after a partial double preserves all three remaining dice', () => {
  const p = E.legalSteps(E.start(), [2, 2, 2, 2])[0].pos;
  const b = Array.from(p, (n) => n.toString(36)).join('');
  const x = { me: 1, op: 1, cube: 1, owner: 0, cubeOn: false };
  const { c } = brain.hint({ b, x, remaining: [2, 2, 2], depth: 1 });
  assert.ok(c.length);
  assert.ok(c.every((item) => item.mv.length === 3 && Number.isFinite(item.eq)));
});
