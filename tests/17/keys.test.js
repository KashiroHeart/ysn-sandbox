// Extreme の折り返しに置く鍵と、ゴールを囲む鍵穴（buildSections）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R } = require('./helpers.js');

const build = (mode) => {
  const out = [];
  for (let seed = 1; seed <= 400; seed++) {
    const s = R.buildSections(R.makeRng(seed), R.MODES[mode]);
    if (s) out.push(s);
  }
  return out;
};
const hard = build('hard');
const extreme = build('extreme');
const count = (s, v) => s.grid.reduce((n, g) => n + (g === v), 0);
const neighbors = (s) => {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = s.goal.c + dc;
      const r = s.goal.r + dr;
      if ((dc || dr) && c >= 0 && c < R.COLS && r >= 0 && r < R.ROWS) out.push(r * R.COLS + c);
    }
  }
  return out;
};

test('Hard には鍵も鍵穴も無い', () => {
  hard.forEach((s) => {
    assert.equal(count(s, R.KEY), 0);
    assert.equal(count(s, R.KEYHOLE), 0);
  });
});

test('Extreme の鍵は上限（MODES.extreme.keys）まで、折り返しの数を超えない', () => {
  extreme.forEach((s) => {
    assert.ok(Array.isArray(s.turns));
    assert.ok(R.keysOf(s).length <= Math.min(R.MODES.extreme.keys, s.turns.length), `${R.keysOf(s).length} keys, ${s.turns.length} turns`);
  });
});

test('折り返しのある Extreme には鍵がある', () => {
  const turned = extreme.filter((s) => s.turns.length > 0);
  assert.ok(turned.length > 0);
  const withKey = turned.filter((s) => count(s, R.KEY) > 0).length;
  assert.ok(withKey >= 0.95 * turned.length, `${withKey}/${turned.length}`);
});

test('鍵とゴールは重ならない', () => {
  extreme.forEach((s) => assert.ok(R.keysOf(s).every((i) => i !== s.goal.r * R.COLS + s.goal.c)));
});

test('鍵穴はゴールの 8 近傍の空きを埋め、鍵が無ければ鍵穴も無い', () => {
  extreme.forEach((s) => {
    if (count(s, R.KEY) === 0) {
      assert.equal(count(s, R.KEYHOLE), 0);
      return;
    }
    // 水・静止プラットフォームは鍵穴で埋められず、そこからゴールに触れられる
    assert.ok(neighbors(s).every((i) => ![R.EMPTY, R.WATER, R.PLATFORM].includes(s.grid[i])), 'ゴールの隣に空き・水・静止プラットフォームがある');
    assert.ok(count(s, R.KEYHOLE) > 0);
    // 最後の区間より前の区間の中には鍵穴を置かない（型の形が変わる）
    const earlier = new Set(s.sections.slice(0, -1).flatMap((x) => x.cells));
    assert.ok([...earlier].every((i) => s.grid[i] !== R.KEYHOLE), '前の区間の中に鍵穴がある');
  });
});

test('鍵が無ければゴールに届かない', () => {
  let checked = 0;
  for (const seed of [1, 2, 3, 4]) {
    const s = R.generateStage('extreme', seed, { budgetMs: Infinity });
    if (!s.valid || count(s, R.KEY) === 0) continue;
    checked++;
    assert.ok(Number.isFinite(R.solve(s)), `seed ${seed} 鍵があればクリアできる`);
    const grid = Uint8Array.from(s.grid, (v) => (v === R.KEY ? R.EMPTY : v));
    assert.equal(R.solve({ cols: s.cols, rows: s.rows, grid, start: s.start, goal: s.goal }), Infinity, `seed ${seed}`);
  }
  assert.ok(checked > 0, '鍵のあるステージが無かった');
});
