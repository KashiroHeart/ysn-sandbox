// RA1. コードの読み込み（custom.js の decode）。書き出しは RA2.（code2.test.js）。形式は設計書（2026-11-29-randactions-custom-design.md）6 章。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, C } = require('./helpers.js');

// 形式を独立に確かめるため、バイト列とコードの変換はテストの中で持つ
const codeOf = (bytes) =>
  'RA1.' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const blank = () => new Uint8Array(144).fill(0, 0, 138).fill(255, 138);

test('RA1. のバイトの並びを読める', async () => {
  const b = blank();
  b[0] = 1 | (2 << 2) | (2 << 6);
  b[137] = 1 << 2;
  b.set([2, 5, 255, 255, 7, 9], 138);
  const d = await C.decode(codeOf(b));
  assert.deepEqual([d.cols, d.rows, d.title], [25, 22, '']);
  assert.deepEqual([d.grid[0], d.grid[1], d.grid[3], d.grid[549]], [R.BLOCK, R.DIAMOND, R.DIAMOND, R.BLOCK]);
  assert.deepEqual([d.start, d.goal, d.test], [{ c: 2, r: 5 }, null, { c: 7, r: 9 }]);
});

test('空白と改行は無視する', async () => {
  const b = blank();
  b.set([3, 3], 140);
  const code = codeOf(b);
  const messy = '  ' + code.slice(0, 50) + '\n' + code.slice(50, 120) + ' \r\n\t' + code.slice(120) + '\n';
  const d = await C.decode(messy);
  assert.deepEqual(d.goal, { c: 3, r: 3 });
});

test('読めない RA1. は null', async () => {
  const good = codeOf(blank());
  const bad = (f) => { const x = blank(); f(x); return codeOf(x); };
  const cases = [
    '', 'RA1.', good.slice(0, -1), good + 'A',
    good.slice(0, -1) + '+', good.slice(0, -1) + '=',
    bad((x) => { x[0] = 3; }),                    // 値 3 のマス
    bad((x) => { x[137] = 1 << 4; }),              // 使わないビット
    bad((x) => { x[138] = 25; x[139] = 0; }),      // 列が範囲外
    bad((x) => { x[138] = 0; x[139] = 22; }),      // 行が範囲外
    bad((x) => { x[138] = 255; x[139] = 3; }),     // 片方だけ 255
    bad((x) => { x.set([4, 4, 4, 4], 138); }),     // スタートとゴールが重なる
    bad((x) => { x[0] = 1; x.set([0, 0], 138); }), // 印のマスが四角
  ];
  for (const code of cases) assert.equal(await C.decode(code), null, code);
  for (const v of [null, undefined, 42, {}]) assert.equal(await C.decode(v), null);
});
