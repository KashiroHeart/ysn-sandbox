// カスタムステージのコードの読み書き（custom.js の encode / decode）。形式は設計書（2026-11-29-randactions-custom-design.md）6 章。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, C } = require('./helpers.js');

// 形式を独立に確かめるため、バイト列とコードの変換はテストの中で持つ
const bytesOf = (code) =>
  Uint8Array.from(atob(code.slice(4).replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
const codeOf = (bytes) =>
  'RA1.' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

test('空の盤面のコードは RA1. と base64url 192 文字', () => {
  assert.match(C.encode(C.create()), /^RA1\.[A-Za-z0-9_-]{192}$/);
});

test('バイトの並びは設計書 6 章のとおり', () => {
  const d = C.create();
  C.apply(d, 'block', 0, 0);
  C.apply(d, 'diamond', 1, 0);
  C.apply(d, 'diamond', 3, 0);
  C.apply(d, 'block', 24, 21);   // マス 549
  C.apply(d, 'start', 2, 5);
  C.apply(d, 'test', 7, 9);
  const b = bytesOf(C.encode(d));
  assert.equal(b.length, 144);
  assert.equal(b[0], 1 | (2 << 2) | (2 << 6));
  assert.equal(b[137], 1 << 2);
  assert.deepEqual([...b.slice(138)], [2, 5, 255, 255, 7, 9]);
});

test('読み書きで元に戻る', () => {
  const rng = R.makeRng(5);
  const d = C.create();
  for (let i = 0; i < d.grid.length; i++) d.grid[i] = Math.floor(rng() * 3);
  C.apply(d, 'start', 0, 0);
  C.apply(d, 'goal', 24, 21);
  C.apply(d, 'test', 12, 11);
  assert.ok(C.same(C.decode(C.encode(d)), d));
  assert.ok(C.same(C.decode(C.encode(C.create())), C.create()));
});

test('空白と改行は無視する', () => {
  const d = C.create();
  C.apply(d, 'goal', 3, 3);
  const code = C.encode(d);
  const messy = '  ' + code.slice(0, 50) + '\n' + code.slice(50, 120) + ' \r\n\t' + code.slice(120) + '\n';
  assert.ok(C.same(C.decode(messy), d));
});

test('読めないコードは null', () => {
  const good = C.encode(C.create());
  const b = bytesOf(good);
  const bad = (f) => { const x = Uint8Array.from(b); f(x); return codeOf(x); };
  const cases = [
    '', 'RA1.', 'RA2.' + good.slice(4), good.slice(0, -1), good + 'A',
    good.slice(0, -1) + '+', good.slice(0, -1) + '=',
    bad((x) => { x[0] = 3; }),                    // 値 3 のマス
    bad((x) => { x[137] = 1 << 4; }),              // 使わないビット
    bad((x) => { x[138] = 25; x[139] = 0; }),      // 列が範囲外
    bad((x) => { x[138] = 0; x[139] = 22; }),      // 行が範囲外
    bad((x) => { x[138] = 255; x[139] = 3; }),     // 片方だけ 255
    bad((x) => { x.set([4, 4, 4, 4], 138); }),     // スタートとゴールが重なる
    bad((x) => { x[0] = 1; x.set([0, 0], 138); }), // 印のマスが四角
  ];
  for (const code of cases) assert.equal(C.decode(code), null, code);
  for (const v of [null, undefined, 42, {}]) assert.equal(C.decode(v), null);
});
