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
  assert.equal(stand(s, 200).r, 'miss');
});
