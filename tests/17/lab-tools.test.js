// 型の候補を測る道具（helpers.js の stageFromRows・runPlan・measure と、lab.js のコード出力）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { R, C, stageFromRows, mirrorRows, runPlan, measure, GRIDS } = require('./helpers.js');

// 水の柱を 3 回跳んで登り、右上の出口へ抜ける小さな型（押下 3 回の台本の確かめ用）
const CLIMB = [
  '...~~...G',
  '...~~.XXX',
  '...~~....',
  '...~~....',
  '...~~....',
  'S..~~....',
  'EEE~~....',
  '---==----',
];
const CLIMB_PLAN = [0, 8, 10, 16, 28, 16]; // 押下 3 回（solve の最少回数も 3）

test('stageFromRows は水・静止プラットフォームの記号を置き、w を本体にする', () => {
  const s = stageFromRows(['S.~wp', 'EEEEE', '..G..'], 0, 0);
  assert.equal(s.grid[2], R.WATER);
  assert.equal(s.grid[3], R.WATER);
  assert.equal(s.grid[4], R.PLATFORM);
  assert.deepEqual(s.body, [3]);
  const cut = stageFromRows(['S.~wp', 'EEEEE', '..G..'], 0, 0, { cut: true });
  assert.equal(cut.grid[3], R.DIAMOND);
  assert.equal(cut.grid[2], R.WATER);
});

test('runPlan は押下 3 回の台本（偶数長 6）で水の柱を登ってクリアする', () => {
  const s = stageFromRows(CLIMB, 6, 6);
  assert.equal(R.solve(s), 3);
  assert.equal(runPlan(s, CLIMB_PLAN, 1), 'clear');
  assert.notEqual(runPlan(s, CLIMB_PLAN.slice(0, 4), 1), 'clear'); // 2 回では届かない
});

test('runPlan の 2・4・5 要素の台本は今までどおり（drop・capped・overhang）', () => {
  const at = (rows) => stageFromRows(rows, Math.floor((R.COLS - rows[0].length) / 2), 6);
  assert.equal(runPlan(at(R.SECTIONS.drop.variants[0]), [43, 5], 1), 'clear');
  assert.equal(runPlan(at(R.SECTIONS.capped.variants[0]), [28, 6, 8, 16], 1), 'clear');
  assert.equal(runPlan(at(R.SECTIONS.overhang.variants[0]), [12, 4, 22, 16, 30], 1), 'clear');
});

test('runPlan の { jumps, moves } の台本は、止まってから動ける（wall）', () => {
  const at = (rows) => stageFromRows(rows, Math.floor((R.COLS - rows[0].length) / 2), 6);
  const wall = at(R.SECTIONS.wall.variants[0]);
  assert.equal(runPlan(wall, { first: 0, jumps: [4, 12, 22, 12], moves: [18, 1] }, 1), 'clear');
  assert.notEqual(runPlan(wall, { jumps: [4, 12, 22, 12], moves: [] }, 1), 'clear'); // 押し続けると菱型に当たる
  // 左向きは moves の向きも反転する
  assert.equal(runPlan(at(mirrorRows(R.SECTIONS.wall.variants[0])), { first: 0, jumps: [4, 12, 22, 12], moves: [18, 1] }, -1), 'clear');
});

test('measure は drop で幅 3、gate で幅 9 を返す', { timeout: 600000 }, () => {
  assert.equal(measure(R.SECTIONS.drop.variants[0], GRIDS.one).width, 3);
  assert.equal(measure(R.SECTIONS.gate.variants[0], GRIDS.one).width, 9);
});

test('lab.js は候補ごとに幅と読み戻せる RA2. コードを出す', { timeout: 600000 }, async () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'lab.js'), 'climb-test'], { encoding: 'utf8' });
  const line = out.trim().split('\n').find((l) => l.startsWith('climb-test'));
  assert.ok(line, out);
  assert.match(line, /width \d+/);
  const code = line.match(/RA2\.[A-Za-z0-9_-]+/)[0];
  const d = await C.decode(code);
  assert.ok(d);
  assert.equal(d.title, 'cand climb-test');
  assert.equal(d.cols, R.COLS);
  assert.equal(d.rows, R.ROWS);
  assert.ok(d.start && d.goal);
  assert.ok(d.grid.includes(R.WATER));
});

