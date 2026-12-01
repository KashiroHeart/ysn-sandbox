const test = require('node:test');
const assert = require('node:assert/strict');
const { R, parse } = require('./helpers.js');

// ゴールを鍵穴で囲った部屋（右下）。鍵を全部取らないと入れない
test('鍵穴の先のゴールは、鍵が取れれば届く', () => {
  const s = parse(['...........', '...........', '.......HHH.', 'S..K...HGH.', 'BBBBBBBBBBB']);
  assert.ok(Number.isFinite(R.solve(s)));
});

test('閉じ込められた鍵しか無ければ、鍵穴の先のゴールには届かない', () => {
  const s = parse(['...........', '...........', '..BBB..HHH.', 'S.BKB..HGH.', 'BBBBBBBBBBB']);
  assert.equal(R.solve(s), Infinity);
});

test('取れない鍵があっても、鍵穴を通らずに行けるなら届く', () => {
  const s = parse(['..........', '..........', '..........', '..BBB.....', 'S.BKB...G.', 'BBBBBBBBBB']);
  assert.ok(Number.isFinite(R.solve(s)));
});

test('最後に取ると詰む鍵があれば届かない', () => {
  // 下の鍵は深さ 6 マス（2 段ジャンプの約 5 マスより深い）の穴の底。両方の鍵を取らないと鍵穴は開かない。
  // 「いずれかの鍵からゴールへ」だけを調べる方法では、上の鍵から行けるので誤って Clearable になる
  const rows = [
    '............',
    '............',
    'S..K........',
    'BBBBBBB.BHHH',
    'BBBBBBB.B.G.',
    'BBBBBBB.BBBB',
    'BBBBBBB.BBBB',
    'BBBBBBB.BBBB',
    'BBBBBBBKBBBB',
    'BBBBBBBBBBBB',
  ];
  assert.equal(R.solve(parse(rows)), Infinity);
  // 下の鍵が無ければ、上の鍵だけで届く
  assert.ok(Number.isFinite(R.solve(parse(rows.map((l, r) => (r === 8 ? l.replace('K', 'B') : l))))));
});

test('鍵穴が道中にあって初めて成り立つ配置も届く', () => {
  // 鍵は床からもゴールを囲む鍵穴の上からも、2 段ジャンプで届かない高さ。途中の鍵穴（7 行目）に乗ってから跳ぶと届き、
  // 取ると足場の鍵穴もゴールを囲む鍵穴も消える
  const rows = [
    '............',
    '....K.......',
    '............',
    '............',
    '............',
    '............',
    '............',
    '....H.......',
    '............',
    '..........HH',
    'S.........HG',
    'BBBBBBBBBBBB',
  ];
  assert.ok(Number.isFinite(R.solve(parse(rows))));
  assert.equal(R.solve(parse(rows.map((l, r) => (r === 7 ? l.replace('H', '.') : l)))), Infinity);
});

test('跳べない幅でも、移動プラットフォームに乗れば届く', () => {
  // 床の間は 14 マス。足場は右の床の手前で反転する
  const rows = ['..................', 'S................G', 'BBM.............BB', '..................'];
  assert.ok(Number.isFinite(R.solve(parse(rows, [{ dir: 1, speed: 2 }]))));
  assert.equal(R.solve(parse(rows.map((l) => l.replace('M', '.')))), Infinity);
});

test('鍵が 31 個以上のステージは Too complex（null）', () => {
  const line = 'K'.repeat(31);
  const s = parse(['S' + '.'.repeat(30), line, 'B'.repeat(31)]);
  assert.equal(R.solve(s), null);
});
