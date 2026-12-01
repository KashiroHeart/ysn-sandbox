// worker.js のメッセージ。Worker の外（Node）で読み込むため、importScripts・addEventListener・postMessage を差し替える
// （self は helpers.js が globalThis にしている）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R } = require('./helpers.js');

const listeners = [];
const posted = [];
globalThis.importScripts = () => {}; // core.js は helpers.js で読み込み済み
globalThis.addEventListener = (type, fn) => { if (type === 'message') listeners.push(fn); };
globalThis.postMessage = (msg) => { posted.push(msg); };
require('../../examples/17/worker.js');
const send = (data) => { listeners.forEach((fn) => fn({ data })); return posted.at(-1); };

test('check を受け取ると、同じ番号と solve の結果を返す', () => {
  const out = send({ check: 7, stage: R.fallbackStage() });
  assert.deepEqual(out, { check: 7, presses: R.solve(R.fallbackStage()) });
});

test('mode を受け取ると、今までどおりその難易度のステージを返す', () => {
  const out = send({ mode: 'easy' });
  assert.equal(out.mode, 'easy');
  assert.equal(out.stage.mode, 'easy');
  assert.equal(out.stage.grid.length, R.COLS * R.ROWS);
});

test('check の solve が例外を投げても、presses: null で返す', () => {
  const out = send({ check: 8, stage: {} }); // grid がなく solve が投げる
  assert.deepEqual(out, { check: 8, presses: null });
});
