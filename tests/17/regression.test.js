// Easy は今までの Hard、タイトルのデモは今までの Easy と、同じシードなら同じステージを作る。
// 基準値（fixtures/easy-demo.json）は、Hard / Extreme を作り直す前の Hard・Easy の生成結果を写したもの。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { snapshot } = require('./helpers.js');

test('Easy とデモは基準値と同じステージを作る', () => {
  assert.deepEqual(snapshot(), require('./fixtures/easy-demo.json'));
});
