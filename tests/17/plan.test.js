// Hard / Extreme の区間の並び（planSections）と、変形の段階を引く variantsFor。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, checkComposition } = require('./helpers.js');

const H = (kind) => ({ tier: 'hard', kind });
const L = (kind) => ({ tier: 'relief', kind });

test('checkComposition は規則を破った並びを見つける', () => {
  const m = R.MODES.hard;
  assert.deepEqual(checkComposition([H('drop'), L('gate'), H('hop'), H('capped')], m), []);
  assert.deepEqual(checkComposition([H('drop'), H('hop'), H('capped'), L('gate'), H('drop')], m), ['hard-run']);
  assert.deepEqual(checkComposition([H('drop'), L('gate'), L('roomy'), H('hop'), H('drop')], m), ['relief-run']);
  assert.deepEqual(checkComposition([H('drop'), L('gate'), H('hop'), L('roomy')], m), ['hard-count', 'last-not-hard']);
  assert.deepEqual(checkComposition([H('drop'), H('drop'), L('gate'), H('hop')], m), ['same-kind']);
  assert.deepEqual(checkComposition([H('drop'), H('hop'), H('capped')], m), ['relief-count', 'hard-run']);
  assert.deepEqual(checkComposition([H('drop'), L('gate'), H('overhang'), H('hop')], m), ['turn-count']);
});

test('checkComposition は run: 3 なら難配置 3 連続を許し、4 連続を hard-run にする', () => {
  const m = R.MODES.extreme;
  assert.equal(m.run, 3);
  assert.deepEqual(checkComposition([H('drop'), H('hop'), H('capped'), L('hop'), H('drop')], m), []);
  assert.deepEqual(checkComposition([H('drop'), H('hop'), H('capped'), H('drop'), L('hop'), H('capped')], m), ['hard-run']);
});

test('variantsFor は変形の tiers の、難易度の文字で段階を引く', () => {
  assert.deepEqual(R.variantsFor('hop', 'hard', R.MODES.hard), [0, 1, 2]);
  assert.deepEqual(R.variantsFor('hop', 'hard', R.MODES.extreme), [0, 1]);
  assert.deepEqual(R.variantsFor('hop', 'relief', R.MODES.extreme), [2]);
  assert.deepEqual(R.variantsFor('hole', 'hard', R.MODES.hard), []);
  assert.deepEqual(R.variantsFor('hole', 'hard', R.MODES.extreme), [0]);
  assert.deepEqual(R.variantsFor('gate', 'relief', R.MODES.hard), [0, 1, 2]);
  assert.deepEqual(R.variantsFor('gate', 'relief', R.MODES.extreme), []);
  // 折り返し専用の型にも段階がある（overhang の頭上 2 マスは Extreme の癒し区間）
  assert.deepEqual(R.variantsFor('overhang', 'relief', R.MODES.extreme), [0]);
  assert.deepEqual(R.variantsFor('overhang', 'hard', R.MODES.extreme), [1, 2]);
  assert.deepEqual(R.variantsFor('overhang', 'hard', R.MODES.hard), []);
});

const turnKinds = Object.keys(R.SECTIONS).filter((k) => R.SECTIONS[k].turn);

for (const mode of ['hard', 'extreme']) {
  const m = R.MODES[mode];
  const plans = [];
  for (let seed = 1; seed <= 2000; seed++) plans.push(R.planSections(R.makeRng(seed), m));

  test(`${mode}: 並びはいつも規則を満たし、折り返し専用の型を含まない`, () => {
    plans.forEach((plan, i) => {
      assert.deepEqual(checkComposition(plan, { ...m, maxTurns: 0 }), [], `seed ${i + 1}`);
      assert.ok(plan.every((x) => !turnKinds.includes(x.kind)), `seed ${i + 1}`);
      // 種類はその段階の変形を持つ
      assert.ok(plan.every((x) => R.variantsFor(x.kind, x.tier, m).length > 0), `seed ${i + 1}`);
    });
  });

  test(`${mode}: 数と種類が偏らない`, () => {
    const hard = new Set();
    const relief = new Set();
    const kinds = { hard: new Set(), relief: new Set() };
    plans.forEach((plan) => {
      hard.add(plan.filter((x) => x.tier === 'hard').length);
      relief.add(plan.filter((x) => x.tier === 'relief').length);
      plan.forEach((x) => kinds[x.tier].add(x.kind));
    });
    const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    assert.deepEqual([...hard].sort(), range(m.hard[0], m.hard[1]));
    assert.deepEqual([...relief].sort(), range(m.relief[0], m.relief[1]));
    const expect = {
      hard: {
        hard: ['capped', 'drop', 'hop', 'notch', 'pillar', 'shaft', 'skip', 'slit', 'wall'],
        relief: ['gate', 'rise', 'roomy', 'stairs', 'wall'],
      },
      extreme: {
        hard: ['capped', 'column', 'drop', 'hole', 'hop', 'shaft', 'skip', 'skywalk', 'slit', 'vjump'],
        relief: ['float', 'hop', 'hops', 'notch', 'perch', 'pillar', 'rise', 'slit', 'wall', 'window'],
      },
    }[mode];
    assert.deepEqual([...kinds.hard].sort(), expect.hard);
    assert.deepEqual([...kinds.relief].sort(), expect.relief);
  });
}
