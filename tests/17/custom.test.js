// カスタムステージの編集の規則と履歴（custom.js）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, C } = require('./helpers.js');

const at = (d, c, r) => d.grid[r * d.cols + c];
const floor = (d, r) => { for (let c = 0; c < d.cols; c++) C.apply(d, 'block', c, r); };

// ---------- 編集の規則 ----------

test('create は空の盤面と、置いていない 3 つの印を作る', () => {
  const d = C.create();
  assert.equal(d.grid.length, d.cols * d.rows);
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
  for (const [c, r] of [[-1, 0], [d.cols, 0], [0, -1], [0, d.rows]]) {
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
  assert.equal(s.grid[19 * s.cols + 20], R.GOAL);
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

// ---------- 編集の履歴 ----------

const cell = (e, c, r) => e.data.grid[r * e.data.cols + c];

test('begin〜end の 1 回の操作を 1 手として戻す', () => {
  const e = C.createEditor();
  e.begin(); e.paint('block', 1, 1); e.paint('block', 2, 1);
  assert.equal(e.end(), true);
  e.begin(); e.paint('diamond', 5, 5); e.end();
  assert.equal(e.undo(), true);
  assert.equal(cell(e, 5, 5), R.EMPTY);
  assert.equal(cell(e, 2, 1), R.BLOCK);
  assert.equal(e.undo(), true);
  assert.ok(C.same(e.data, C.create()));
  assert.equal(e.undo(), false);
});

test('何も変わらなかった操作は数えない', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.end(), false);
  assert.equal(e.undo(), true);
  assert.equal(e.undo(), false);
});

test('begin の外の paint は 1 回で 1 手', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.paint('block', 2, 1);
  e.undo();
  assert.equal(cell(e, 1, 1), R.BLOCK);
  assert.equal(cell(e, 2, 1), R.EMPTY);
});

test('clear は 1 手で、Undo で戻る', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.paint('start', 3, 3);
  const before = C.clone(e.data);
  assert.equal(e.clear(), true);
  assert.ok(C.same(e.data, C.create()));
  assert.equal(e.clear(), false);
  e.undo();
  assert.ok(C.same(e.data, before));
});

test('履歴は limit 手まで', () => {
  const e = C.createEditor(C.create(), 3);
  for (let c = 0; c < 5; c++) e.paint('block', c, 0);
  let n = 0;
  while (e.undo()) n++;
  assert.equal(n, 3);
  assert.equal(cell(e, 1, 0), R.BLOCK);
  assert.equal(cell(e, 2, 0), R.EMPTY);
});

test('version は中身が変わったときだけ増える', () => {
  const e = C.createEditor();
  const v0 = e.version;
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.version, v0 + 1);
  e.paint('block', 1, 1);
  assert.equal(e.version, v0 + 1);
  e.end();
  e.undo();
  assert.equal(e.version, v0 + 2);
  e.undo();
  assert.equal(e.version, v0 + 2);
});

test('replace は中身を置き換えて履歴を消す', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  const d = C.create();
  C.apply(d, 'goal', 9, 9);
  const v = e.version;
  e.replace(d);
  assert.equal(e.data, d);
  assert.equal(e.version, v + 1);
  assert.equal(e.undo(), false);
});

test('操作の途中で undo すると、その操作を終えてから戻す', () => {
  const e = C.createEditor();
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.undo(), true);
  assert.ok(C.same(e.data, C.create()));
});

// ---------- Randactions 2 の道具・設定・大きさ ----------

test('道具は 11 個で、キーは 1〜0 と E', () => {
  assert.deepEqual(C.TOOLS, ['block', 'diamond', 'platform', 'mover', 'water', 'key', 'keyhole', 'start', 'goal', 'test', 'erase']);
  assert.deepEqual(C.TOOL_KEYS, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'E']);
});

test('移動プラットフォームは Left・Low で置かれ、上書きや消去で設定も消える', () => {
  const d = C.create();
  C.apply(d, 'mover', 3, 3);
  assert.deepEqual(C.optionAt(d, 3, 3), { dir: 0, speed: 0 });
  assert.equal(C.setOption(d, 3, 3, { dir: 1, speed: 2 }), true);
  assert.equal(C.setOption(d, 3, 3, { dir: 1, speed: 2 }), false);
  C.apply(d, 'water', 3, 3);
  assert.equal(C.optionAt(d, 3, 3), null);
  assert.equal(d.opts.size, 0);
});

test('鍵は 30 個まで', () => {
  const d = C.create();
  for (let i = 0; i < 30; i++) assert.equal(C.apply(d, 'key', i % 25, 1 + Math.floor(i / 25)), true);
  assert.equal(C.apply(d, 'key', 10, 10), false);
});

test('resize は左下を基準にし、はみ出したものを消す', () => {
  const d = C.create();
  C.apply(d, 'block', 0, 21);
  C.apply(d, 'mover', 24, 21);
  C.apply(d, 'start', 2, 0);
  assert.equal(C.resize(d, 20, 12), true);
  assert.deepEqual([d.cols, d.rows], [20, 12]);
  assert.equal(d.grid[11 * 20 + 0], R.BLOCK);
  assert.equal(d.opts.size, 0);
  assert.equal(d.start, null);
  assert.equal(C.resize(d, 9, 12), false);
  assert.equal(C.resize(d, 20, 41), false);
  assert.equal(C.resize(d, 20.5, 12), false);
});

test('configure はタイトルと大きさを 1 手で変え、Undo で戻る', () => {
  const ed = C.createEditor();
  C.apply(ed.data, 'mover', 1, 21);
  assert.equal(ed.configure({ title: 'Gate', cols: 30, rows: 22 }), true);
  assert.equal(ed.data.title, 'Gate');
  assert.equal(ed.undo(), true);
  assert.deepEqual([ed.data.title, ed.data.cols], ['', 25]);
  assert.equal(ed.configure({ title: 'x'.repeat(33), cols: 25, rows: 22 }), false);
  assert.equal(ed.configure({ title: 'a\nb', cols: 25, rows: 22 }), false);
  assert.equal(ed.configure({ title: '🔑'.repeat(32), cols: 25, rows: 22 }), true);
});

test('setOption は Undo の 1 手', () => {
  const ed = C.createEditor();
  ed.paint('mover', 2, 2);
  assert.equal(ed.setOption(2, 2, { dir: 1, speed: 1 }), true);
  ed.undo();
  assert.deepEqual(C.optionAt(ed.data, 2, 2), { dir: 0, speed: 0 });
});

test('toStage は大きさ・足場の一覧を持ち、MOVER のマスを空きにする', () => {
  const d = C.create(12, 10);
  C.apply(d, 'mover', 4, 5);
  C.setOption(d, 4, 5, { dir: 1, speed: 1 });
  C.apply(d, 'start', 0, 0);
  C.apply(d, 'goal', 11, 0);
  const s = C.toStage(d);
  assert.deepEqual([s.cols, s.rows], [12, 10]);
  assert.deepEqual(s.movers, [{ c: 4, r: 5, dir: 1, speed: 2 }]);
  assert.equal(s.grid[5 * 12 + 4], R.EMPTY);
  assert.equal(s.grid[11], R.GOAL);
});

test('validSize は大きさの範囲と整数かを見る', () => {
  assert.equal(C.validSize(10, 10), true);
  assert.equal(C.validSize(60, 40), true);
  assert.equal(C.validSize(9, 10), false);
  assert.equal(C.validSize(10, 41), false);
  assert.equal(C.validSize(10.5, 10), false);
  assert.equal(C.validSize(NaN, 10), false);
});
