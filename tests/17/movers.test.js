const test = require('node:test');
const assert = require('node:assert/strict');
const { R, parse } = require('./helpers.js');
const still = () => ({ left: false, right: false, jump: false, queue: 0 });
const run = (s, p, n, inp = still()) => { for (let i = 0; i < n; i++) R.step(s, p, inp); };

test('右向き Low は 1px/tick で進み、四角の手前で 1 tick 止まって反転する', () => {
  const s = parse(['S.....', 'B.M..B', 'BBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 64);
  assert.deepEqual([...p.mv], [128, 1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [128, -1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [127, -1]);
});

test('High は 4px/tick で、ステージの端でも反転する', () => {
  const s = parse(['S...', '..M.', 'BBBB'], [{ dir: 1, speed: 4 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 8);
  assert.deepEqual([...p.mv], [96, 1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [96, -1]);
});

test('1 マスの隙間では動かない', () => {
  const s = parse(['S..', 'BMB', 'BBB'], [{ dir: 1, speed: 4 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 30);
  assert.equal(p.mv[0], 32);
});

test('静止プラットフォーム・菱形・水・鍵はすり抜ける', () => {
  const s = parse(['S.......', '.MPDWK..', 'BBBBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 160);
  assert.equal(p.mv[0], 32 + 160);
});

test('閉じた鍵穴では反転し、開いた鍵穴は通り抜ける', () => {
  const s = parse(['S......', '.M..H..', 'BBBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 70);
  assert.ok(p.mv[0] <= 96);
  R.resetPlayer(s, p);
  p.open = true;
  run(s, p, 100);
  assert.equal(p.mv[0], 132);
});

test('乗っている自機を運び、壁に当たると自機だけ止まる', () => {
  // 自機は足場の上面（y = 96）に立って始まる。壁は自機と同じ行の 6 列目
  const s = parse([
    '........', '........', '.S....B.', '.M......', '........', '........',
  ], [{ dir: 1, speed: 2 }]);
  const p = R.resetPlayer(s, {});
  assert.equal(p.grounded, true);
  run(s, p, 30);
  const x0 = p.x;
  run(s, p, 10);
  assert.equal(p.x, x0 + 20);
  run(s, p, 30); // 70 tick 目: 足場は x = 172、自機は壁の手前（x = 165）で止まっている
  assert.ok(p.x + 27 <= 6 * R.TILE && p.x + 27 > 6 * R.TILE - 4);
  assert.ok(p.mv[0] > p.x); // 足場は先へ進んだ
});

test('resetPlayer で足場が初期位置に戻る', () => {
  const s = parse(['S.....', '..M...', 'BBBBBB'], [{ dir: 1, speed: 2 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 20);
  R.resetPlayer(s, p);
  assert.deepEqual([...p.mv], [64, 1]);
});
