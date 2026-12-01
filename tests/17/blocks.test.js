const test = require('node:test');
const assert = require('node:assert/strict');
const { R, parse } = require('./helpers.js');

const stand = (s, ticks = 60, input = {}) => {
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: false, queue: 0, ...input };
  let r = null;
  for (let i = 0; i < ticks && !r; i++) r = R.step(s, p, inp);
  return { p, r };
};

test('12×10 のステージでは、右の端が 12 マス目で止まる', () => {
  const s = parse([
    '............', '............', '............', '............', '............',
    '............', '............', '............', 'S...........', 'BBBBBBBBBBBB',
  ]);
  assert.equal(s.cols, 12);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.ok(p.x + 27 <= 12 * R.TILE && p.x + 27 > 12 * R.TILE - 4);
});

test('12×10 のステージでは、10 行目の下へ落ちるとミス', () => {
  const s = parse([
    'S...........', '............', '............', '............', '............',
    '............', '............', '............', '............', '............',
  ]);
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: false, queue: 0 };
  let r = null;
  for (let i = 0; i < 200 && !r; i++) r = R.step(s, p, inp);
  assert.equal(r, 'miss');
  // 最初の miss は底辺が 10 行目の下端（10 * TILE）を 1px 以内で越えた位置
  const bottom = p.y + R.HIT_BOTTOM;
  assert.ok(bottom > 10 * R.TILE && bottom <= 10 * R.TILE + 1, `bottom=${bottom}`);
});

const feet = (p) => p.y + R.HIT_BOTTOM;

test('静止プラットフォームには上から乗れる（上から下へは抜けない）', () => {
  const s = parse(['.....', '..S..', '.....', '..P..', '.....', '.....']);
  const { p, r } = stand(s, 90);
  assert.equal(r, null);
  assert.equal(p.grounded, true);
  assert.equal(feet(p), 3 * R.TILE);
  assert.equal(p.jumps, 0);
});

test('静止プラットフォームは横から通り抜ける', () => {
  const s = parse(['......', 'S.P...', 'BBBBBB']);
  const { p } = stand(s, 40, { right: true });
  assert.ok(p.x >= 3 * R.TILE);
});

test('下から跳ぶと通り抜け、通り抜けている間は 2 段ジャンプが戻り、上に乗れる', () => {
  const s = parse(['......', '......', '..P...', '......', '..S...', 'BBBBBB']);
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: true, queue: R.JUMP_BUFFER };
  let resetInside = false;
  let second = false;
  for (let i = 0; i < 200; i++) {
    R.step(s, p, inp);
    if (p.y + 5 < 2 * R.TILE + 16 && feet(p) > 2 * R.TILE && p.jumps === 0) resetInside = true;
    if (!second && resetInside && p.vy >= 0) { second = true; inp.queue = R.JUMP_BUFFER; }
  }
  assert.equal(resetInside, true);
  assert.equal(p.grounded, true);
  assert.equal(feet(p), 2 * R.TILE);
});

test('水の中では落下速度が 2px/tick になる', () => {
  const s = parse(['..S..', '.....', '.....', '..W..', '..W..', '..W..', '..W..', '..W..', '.....']);
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: false, queue: 0 };
  const vys = [];
  for (let i = 0; i < 80; i++) {
    R.step(s, p, inp);
    if (p.y + 5 > 3 * R.TILE + 32 && feet(p) < 8 * R.TILE) vys.push(p.vy); // 確実に水の中
  }
  assert.ok(vys.length > 5);
  assert.ok(vys.every((v) => v === 2));
});

test('水の中のジャンプは高さが 1 マスまでで、水に触れている間は何度でも跳べる', () => {
  assert.ok(Math.abs(R.WATER_JUMP_SPEED - 5.9) < 0.1); // 頂点 32px の初速（二分探索の値 5.909…）
  const s = parse(['WWWWW', 'WWWWW', 'WWWWW', 'WWSWW', 'BBBBB']);
  const p = R.resetPlayer(s, {});
  p.y -= 8; // S のマスは水ではないので、三角形が上の行の水にかかるまで持ち上げる
  const y0 = p.y;
  const inp = { left: false, right: false, jump: true, queue: R.JUMP_BUFFER };
  let minY = y0;
  for (let i = 0; i < 40; i++) { R.step(s, p, inp); minY = Math.min(minY, p.y); }
  assert.ok(y0 - minY <= 32 + 1e-6 && y0 - minY >= 30); // 二分探索の誤差を許す
  const q = R.resetPlayer(s, {});
  const jumpAt = (t) => t % 6 === 0;
  for (let i = 0; i < 60; i++) {
    R.step(s, q, { left: false, right: false, jump: true, queue: jumpAt(i) ? 1 : 0 });
    if (i > 0 && !q.grounded) assert.equal(q.jumps, 0); // 触れている間は tick の終わりに 0
  }
});

test('鍵を取ると消え、最後の鍵で鍵穴が消えて通れる', () => {
  const s = parse(['.........', 'S.K.H..G.', 'BBBBBBBBB']);
  const before = Uint8Array.from(s.grid);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, 'clear');
  assert.equal(p.got, 1);
  assert.equal(p.open, true);
  assert.deepEqual(s.grid, before);
});

test('鍵が残っていれば鍵穴は消えない', () => {
  const s = parse(['..........', 'S.K.H..G.K', 'BBBBBBBBBB']);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.equal(p.open, false);
  assert.ok(p.x + 27 <= 4 * R.TILE);
});

test('鍵の無いステージの鍵穴は壁のまま', () => {
  const s = parse(['.......', 'S...H.G', 'BBBBBBB']);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.ok(p.x + 27 <= 4 * R.TILE);
});

test('鍵の当たり判定はマス中央の 24×24', () => {
  const s = parse(['.....', '..K..', 'BBBBB']);
  const p = R.resetPlayer(Object.assign(s, { start: { c: 0, r: 1 } }), {});
  const still = { left: false, right: false, jump: false, queue: 0 };
  // 三角形の右の辺は、鍵の下端（y = 60）の高さで x + 25.3 にある
  p.x = 40; R.step(s, p, still);
  assert.equal(p.got, 0);
  p.x = 45; R.step(s, p, still);
  assert.equal(p.got, 1);
});

test('resetPlayer で取った鍵と鍵穴が初期状態に戻る', () => {
  const s = parse(['.........', 'S.K.H..G.', 'BBBBBBBBB']);
  const { p } = stand(s, 200, { right: true });
  R.resetPlayer(s, p);
  assert.equal(p.got, 0);
  assert.equal(p.open, false);
});
