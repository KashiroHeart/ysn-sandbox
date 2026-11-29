// カスタムステージの編集の規則と履歴（custom.js）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, C } = require('./helpers.js');

const at = (d, c, r) => d.grid[r * R.COLS + c];
const floor = (d, r) => { for (let c = 0; c < R.COLS; c++) C.apply(d, 'block', c, r); };

// ---------- 編集の規則 ----------

test('create は空の盤面と、置いていない 3 つの印を作る', () => {
  const d = C.create();
  assert.equal(d.grid.length, R.COLS * R.ROWS);
  assert.ok(d.grid.every((v) => v === R.EMPTY));
  assert.deepEqual([d.start, d.goal, d.test], [null, null, null]);
});

test('Block・Diamond はマスを塗り、変わらなければ false を返す', () => {
  const d = C.create();
  assert.equal(C.apply(d, 'block', 3, 4), true);
  assert.equal(at(d, 3, 4), R.BLOCK);
  assert.equal(C.apply(d, 'block', 3, 4), false);
  assert.equal(C.apply(d, 'diamond', 3, 4), true);
  assert.equal(at(d, 3, 4), R.DIAMOND);
});

test('Block・Diamond は印のあるマスを飛ばす', () => {
  const d = C.create();
  C.apply(d, 'start', 2, 2);
  C.apply(d, 'goal', 5, 2);
  C.apply(d, 'test', 8, 2);
  for (const [c, r] of [[2, 2], [5, 2], [8, 2]]) {
    assert.equal(C.apply(d, 'block', c, r), false);
    assert.equal(C.apply(d, 'diamond', c, r), false);
    assert.equal(at(d, c, r), R.EMPTY);
  }
  assert.deepEqual([d.start, d.goal, d.test], [{ c: 2, r: 2 }, { c: 5, r: 2 }, { c: 8, r: 2 }]);
});

test('印は 1 つまでで、置き直すと前の位置から消え、置いたマスの四角・菱型を消す', () => {
  const d = C.create();
  C.apply(d, 'block', 6, 6);
  C.apply(d, 'diamond', 7, 7);
  C.apply(d, 'start', 1, 1);
  assert.equal(C.apply(d, 'start', 6, 6), true);
  assert.deepEqual(d.start, { c: 6, r: 6 });
  assert.equal(at(d, 6, 6), R.EMPTY);
  assert.equal(C.apply(d, 'start', 6, 6), false);
  C.apply(d, 'goal', 7, 7);
  assert.equal(at(d, 7, 7), R.EMPTY);
});

test('印をほかの印のマスに置くと、元の印が消える', () => {
  const d = C.create();
  C.apply(d, 'goal', 4, 4);
  C.apply(d, 'start', 4, 4);
  assert.deepEqual(d.start, { c: 4, r: 4 });
  assert.equal(d.goal, null);
});

test('Eraser はマスと印を消す', () => {
  const d = C.create();
  C.apply(d, 'block', 1, 1);
  C.apply(d, 'test', 2, 1);
  assert.equal(C.apply(d, 'erase', 1, 1), true);
  assert.equal(C.apply(d, 'erase', 2, 1), true);
  assert.equal(C.apply(d, 'erase', 2, 1), false);
  assert.ok(C.same(d, C.create()));
});

test('範囲外は何もしない', () => {
  const d = C.create();
  for (const [c, r] of [[-1, 0], [R.COLS, 0], [0, -1], [0, R.ROWS]]) {
    for (const tool of C.TOOLS) assert.equal(C.apply(d, tool, c, r), false);
  }
  assert.ok(C.same(d, C.create()));
});

test('clearAll は盤面と印を消し、空なら false', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  assert.equal(C.clearAll(d), true);
  assert.ok(C.same(d, C.create()));
  assert.equal(C.clearAll(d), false);
});

test('cellsBetween は両端を含み、隣どうし（斜めも可）でつながる', () => {
  const cells = C.cellsBetween(0, 0, 7, 3);
  assert.equal(cells.length, 8);
  assert.deepEqual(cells[0], [0, 0]);
  assert.deepEqual(cells.at(-1), [7, 3]);
  for (let i = 1; i < cells.length; i++) {
    assert.ok(Math.abs(cells[i][0] - cells[i - 1][0]) <= 1 && Math.abs(cells[i][1] - cells[i - 1][1]) <= 1);
  }
  assert.deepEqual(C.cellsBetween(5, 9, 5, 6), [[5, 9], [5, 8], [5, 7], [5, 6]]);
  assert.deepEqual(C.cellsBetween(2, 2, 2, 2), [[2, 2]]);
});

test('toStage はゴールのマスを GOAL にした盤面の写しを作る', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  C.apply(d, 'goal', 20, 19);
  C.apply(d, 'test', 10, 19);
  const s = C.toStage(d);
  assert.notEqual(s.grid, d.grid);
  assert.equal(s.grid[19 * R.COLS + 20], R.GOAL);
  assert.equal(at(d, 20, 19), R.EMPTY);
  assert.deepEqual([s.start, s.goal, s.mode], [{ c: 2, r: 19 }, { c: 20, r: 19 }, 'custom']);
  assert.deepEqual(C.toStage(d, true).start, { c: 10, r: 19 });
  d.test = null;
  assert.deepEqual(C.toStage(d, true).start, { c: 2, r: 19 });
  d.start = null;
  assert.equal(C.toStage(d), null);
  assert.equal(C.toStage(d, true), null);
  C.apply(d, 'test', 10, 19);
  assert.deepEqual(C.toStage(d, true).start, { c: 10, r: 19 });
  assert.equal(C.toStage(d), null);
});

test('toStage の結果は solve でそのまま調べられる', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  C.apply(d, 'goal', 20, 19);
  assert.equal(R.solve(C.toStage(d)), 0);
});

test('canPlay はスタートとゴール、canTest はスタートかテスト開始位置', () => {
  const d = C.create();
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, false]);
  C.apply(d, 'test', 1, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, true]);
  C.apply(d, 'start', 2, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, true]);
  C.apply(d, 'goal', 3, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [true, true]);
});

test('checkLabel は判定の結果を文言にする', () => {
  assert.equal(C.checkLabel(0), 'Clearable · 0 jumps min');
  assert.equal(C.checkLabel(1), 'Clearable · 1 jump min');
  assert.equal(C.checkLabel(7), 'Clearable · 7 jumps min');
  assert.equal(C.checkLabel(Infinity), 'No route found');
  assert.equal(C.checkLabel(null), 'Too complex to check');
});
