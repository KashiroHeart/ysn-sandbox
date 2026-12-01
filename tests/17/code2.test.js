// カスタムステージのコード RA2.（custom.js の encode / decode）。形式は設計書（2026-12-01-randactions2-design.md）8 章。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, C } = require('./helpers.js');
const sample = () => {
  const d = C.create(12, 10);
  d.title = 'Key gate';
  C.apply(d, 'block', 0, 9);
  C.apply(d, 'mover', 3, 6);
  C.setOption(d, 3, 6, { dir: 1, speed: 2 });
  C.apply(d, 'key', 5, 5);
  C.apply(d, 'start', 0, 8);
  C.apply(d, 'goal', 11, 2);
  return d;
};
const inflate = async (code) => {
  const b64 = code.slice(4).replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return JSON.parse(out);
};
const pack = async (obj) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
  return 'RA2.' + btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

test('RA2. の中身は設計書 8 章の形', async () => {
  const code = await C.encode(sample());
  assert.match(code, /^RA2\.[A-Za-z0-9_-]+$/);
  const p = await inflate(code);
  assert.equal(p.title, 'Key gate');
  assert.deepEqual([p.w, p.h, p.rows.length, p.rows[0].length], [12, 10, 10, 12]);
  assert.deepEqual(p.rows[6][3], [5, 1, 2]);
  assert.equal(p.rows[9][0], R.BLOCK);
  assert.deepEqual([p.start, p.goal, p.test], [[0, 8], [11, 2], null]);
});

test('読み書きで元に戻る（空白と改行は無視する）', async () => {
  const d = sample();
  const code = await C.encode(d);
  const back = await C.decode(`  ${code.slice(0, 20)}\n${code.slice(20)} `);
  assert.ok(C.same(back, d));
});

test('壊れたコードは null', async () => {
  const good = await inflate(await C.encode(sample()));
  const bad = [
    { ...good, w: 9 }, { ...good, h: 41 }, { ...good, rows: good.rows.slice(1) },
    { ...good, rows: good.rows.map((r, i) => (i ? r : [...r, 0])) },
    { ...good, rows: good.rows.map((r, i) => (i ? r : [3, ...r.slice(1)])) },
    { ...good, rows: good.rows.map((r, i) => (i !== 6 ? r : r.map((v) => (Array.isArray(v) ? [5, 2, 0] : v)))) },
    { ...good, title: 'x'.repeat(33) }, { ...good, start: [11, 2] }, { ...good, start: [12, 0] },
  ];
  for (const obj of bad) assert.equal(await C.decode(await pack(obj)), null);
  for (const text of ['', 'RA2.', 'RA2.@@@', 'RA2.AAAA', 'RA3.' + (await C.encode(sample())).slice(4), null]) {
    assert.equal(await C.decode(text), null);
  }
});

test('RA1. は 25×22・タイトル空で読める', async () => {
  const rows = new Uint8Array(144);
  rows[0] = 1; // (0, 0) が四角
  rows.set([2, 5, 255, 255, 255, 255], 138);
  const code = 'RA1.' + btoa(String.fromCharCode(...rows)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const d = await C.decode(code);
  assert.deepEqual([d.title, d.cols, d.rows], ['', 25, 22]);
  assert.equal(d.grid[0], R.BLOCK);
  assert.deepEqual(d.start, { c: 2, r: 5 });
});
