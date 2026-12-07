// 区間の型の候補。lab.js が幅・抜け道・RA2. コードを出す。ユーザーが遊んで採ったものだけを core.js の SECTIONS に移し、ここから消す。
// { name, intent（'hard' = 四角と菱型だけ / 'extreme' = 水・静止プラットフォームも使う）, turn（折り返し専用か）, rows（右向き）,
//   grid（幅を測る台本の格子。helpers.js の measure）, note（意図した操作） }
'use strict';

const { range, GRIDS } = require('./helpers.js');

// skip: 低い天井の下に、穴・足場・穴を並べる（穴の幅 a・b）
const skip = (a, b) => {
  const w = 4 + a + 2 + b + 4;
  const row = (f) => Array.from({ length: w }, (_, c) => f(c)).join('');
  const mid = (c) => c === 4 + a || c === 5 + a;
  return [
    '---.' + '#'.repeat(w - 6) + '.-',
    '....' + 'o'.repeat(w - 6) + '..',
    'S...' + 'o'.repeat(w - 6) + '.G',
    row((c) => (c < 4 ? 'E' : c >= w - 4 ? 'X' : mid(c) ? '=' : 'o')),
    row((c) => (c < 3 || c >= w - 3 ? '-' : '.')),
  ];
};

// 水の池: 幅 a・深さ d の池の向こう、入口より 1 段上（xr = -1）の出口へ。head は天井までの空き段数（0 = 天井なし）
const pool = (a, d, head, xr = -1) => {
  const w = 4 + a + 4;
  const rows = [];
  // 天井が無ければ、本体の上の 1 行を空けておく
  rows.push(head ? '---.' + '#'.repeat(a) + '.---' : '---.' + '.'.repeat(a) + '.---');
  for (let i = 0; i < (head || 4); i++) rows.push('....' + 'o'.repeat(a) + '....');
  const stand = rows.length;
  for (let k = 0; k <= d + 1; k++) {
    let line = '';
    for (let c = 0; c < w; c++) {
      if (c < 4) line += k === 0 ? (c === 0 ? 'S' : '.') : k === 1 ? 'E' : c === 3 ? '=' : '-';
      else if (c >= w - 4) line += k === 1 + xr ? 'X' : k < 1 + xr ? '.' : c === w - 4 ? '=' : '-';
      else line += k === 0 ? 'o' : k <= d ? 'w' : '=';
    }
    rows.push(line);
  }
  const g = stand + xr;
  rows[g] = rows[g].slice(0, w - 1) + 'G';
  return rows;
};

// 穴の途中に要素（'~' 水の柱 / 'p' 静止プラットフォーム）を並べ、低い天井で跳ぶ高さを抑える。
// gaps: 入口→要素→…→出口の間隔、head: 天井までの空き段数、xr: 出口の高さ（0 = 入口と同じ、-1 = 1 段上、1 = 1 段下）
const across = (mids, gaps, head, xr, colH = 3) => {
  const inner = gaps.reduce((a, b) => a + b, 0) + mids.length;
  const w = 4 + inner + 4;
  const at = new Map();
  let c0 = 4;
  mids.forEach((m, i) => { c0 += gaps[i]; at.set(c0, m); c0++; });
  const rows = ['---.' + '#'.repeat(inner) + '.-' + '-'.repeat(w - inner - 6)];
  for (let i = 0; i < head; i++) rows.push('....' + 'o'.repeat(inner) + '....');
  const stand = rows.length;
  for (let k = 0; k < colH + 2 + Math.max(0, xr); k++) {
    let line = '';
    for (let c = 0; c < w; c++) {
      if (c < 4) line += k === 0 ? (c === 0 ? 'S' : '.') : k === 1 ? 'E' : c === 3 ? '.' : '-';
      else if (c >= w - 4) line += k === 1 + xr ? 'X' : k < 1 + xr ? '.' : c === w - 4 ? '.' : '-';
      else if (at.get(c) === 'p') line += k === 0 ? 'p' : k <= colH - 1 ? 'o' : '.';
      else if (at.get(c) === '~') line += k <= colH ? '~' : '.';
      else line += k <= colH - 1 + Math.max(0, xr) ? 'o' : '.';
    }
    rows.push(line);
  }
  const g = stand + xr;
  rows[g] = rows[g].slice(0, w - 1) + 'G';
  return rows;
};

// Extreme の候補（水・静止プラットフォーム）。{ name, rows, note }。幅は lab.js が GRIDS.one / two で測る
const extreme = [
  ['pool-3', pool(3, 1, 2), '水の池に入り、水の中の低いジャンプで、低い天井の下の 1 段上の出口へ上がる（1 回）'],
  ['pool-4', pool(4, 1, 2), 'pool の池を 4 マスにしたもの（水に入る前と水の中で 2 回跳ぶ）'],
  ['pool-5', pool(5, 1, 3), 'pool の池を 5 マス、天井を 1 段高くしたもの'],
  ['pool-6', pool(6, 1, 3), 'pool の池を 6 マス、天井を 1 段高くしたもの'],
  ['column-33', across(['~'], [3, 3], 2, -1), '低い天井の下の穴の真ん中に水の柱。水で落ちるのを遅らせ、2 回目のジャンプで 1 段上の出口へ'],
  ['column-23', across(['~'], [2, 3], 2, -1), 'column の柱を入口寄りにしたもの'],
  ['column-43', across(['~'], [4, 3], 2, -1), 'column の穴を広げたもの'],
  ['perch-33', across(['p'], [3, 3], 2, 0), '低い天井の下の穴の真ん中に静止プラットフォーム。小ジャンプで乗り、もう一度小ジャンプで出口へ'],
  ['perch-32', across(['p'], [3, 2], 2, 0), 'perch の出口を近くしたもの'],
  ['perch-33-up', across(['p'], [3, 3], 2, -1), 'perch の出口を 1 段上にしたもの'],
  ['perch-23-up', across(['p'], [2, 3], 2, -1), 'perch-up のプラットフォームを入口寄りにしたもの'],
  ['ledge-33', across(['p'], [3, 3], 2, 1), '静止プラットフォームに乗り、1 段下の出口へ、天井に頭を当てずに跳ぶ'],
  ['ledge-34', across(['p'], [3, 4], 2, 1), 'ledge の出口を遠くしたもの'],
  ['ledge-44', across(['p'], [4, 4], 2, 1), 'ledge の穴を両側とも広げたもの'],
  ['steps-222', across(['p', 'p'], [2, 2, 2], 2, -1), '低い天井の下の静止プラットフォーム 2 つを、小ジャンプで渡って 1 段上の出口へ'],
  ['steps-232', across(['p', 'p'], [2, 3, 2], 3, -1), 'steps の間を広げ、天井を 1 段高くしたもの'],
  ['sink-222', across(['~', 'p'], [2, 2, 2], 2, -1), '水の柱で落ちるのを遅らせてから静止プラットフォームへ、そこから 1 段上の出口へ'],
  // 癒し区間（幅 5〜7）
  ['pond-4', pool(4, 1, 0), '癒し: 天井の無い水の池の向こう、1 段上の出口へ'],
  ['pond-6', pool(6, 1, 0), '癒し: pond の池を 6 マスにしたもの'],
  ['float-33', across(['~'], [3, 3], 2, 1), '癒し: 水の柱で落ちるのを遅らせ、1 段下の出口へ'],
  ['float-34', across(['~'], [3, 4], 2, 1), '癒し: float の出口を遠くしたもの'],
  ['hops-222', across(['p', '~'], [2, 2, 2], 2, -1), '癒し: 静止プラットフォームから水の柱を越えて 1 段上の出口へ'],
].map(([name, rows, note]) => ({
  name, intent: 'extreme', turn: false, rows, note, grid: ['pool-3', 'pond-4'].includes(name) ? GRIDS.one : GRIDS.two,
}));

module.exports = [
  {
    name: 'skip-1-1',
    intent: 'hard',
    turn: false,
    rows: skip(1, 1),
    grid: GRIDS.two,
    note: '低い天井の下で、1 マスの穴を 2 つ、小ジャンプを 2 回続けて越える',
  },
  {
    name: 'skip-1-2',
    intent: 'hard',
    turn: false,
    rows: skip(1, 2),
    grid: GRIDS.two,
    note: 'skip の 2 つ目の穴を 2 マスにしたもの',
  },
  {
    name: 'hole',
    intent: 'hard',
    turn: false,
    rows: [
      '-..........-',
      '-.........G-',
      '###ooo##XXXX',
      'S..ooo......',
      'EEE.........',
    ],
    grid: GRIDS.two,
    note: '菱型の天井にあいた 3 マスの穴を、2 段ジャンプで斜めに抜けて上の足場へ',
  },
  {
    name: 'shaft',
    intent: 'hard',
    turn: false,
    rows: [
      '-.#####------',
      'S..ooo#------',
      'EEEooo#------',
      '--=ooo#######',
      '--=ooooooo...',
      '--=ooooooo..G',
      '--=oooooooXXX',
      '--=.....#..--',
    ],
    grid: GRIDS.one,
    note: '縦穴を落ちながら、空中ジャンプで右の横穴（高さ 3）へ入る',
  },
  {
    name: 'notch',
    intent: 'hard',
    turn: false,
    rows: [
      '--.##########-',
      '...oooooooo...',
      'S..oooooooo..G',
      'EEEEoooooooXXX',
      '---=ooo==oo=--',
      '---=.......=--',
    ],
    grid: GRIDS.two,
    note: '低い天井の下で、1 段下がった足場に降りてから小ジャンプで出口へ上がる',
  },
  {
    name: 'pillar',
    intent: 'hard',
    turn: false,
    rows: [
      '---.##########.-',
      '....oooooooooo..',
      '....oooooooooo..',
      'S...oooooooooo.G',
      'EEEEoo=ooo=oXXXX',
      '---...........--',
    ],
    grid: GRIDS.two,
    note: '天井の下で、1 マスの柱を踏み台にして 2 回跳ぶ（柱の上では止まらない）',
  },
  {
    name: 'window',
    intent: 'hard',
    turn: false,
    rows: [
      '-........-',
      '-.......G-',
      '###..#XXXX',
      'S........-',
      'EEE.......',
    ],
    grid: GRIDS.one,
    note: '菱型の天井にあいた 2 マスの穴を、1 回のジャンプで抜けて上の足場へ（Extreme の癒し区間向け）',
  },
  {
    name: 'stairs',
    intent: 'hard',
    turn: false,
    rows: [
      '------########',
      '--####........',
      '..............',
      '.............G',
      'S.........XXXX',
      'EEEE..==......',
      '---....---....',
    ],
    grid: GRIDS.two,
    note: '段違いの天井の下で、1 段ずつ 2 回上がる（Hard の癒し区間向け）',
  },
  {
    name: 'climb-test',
    intent: 'extreme',
    turn: false,
    rows: [
      '...~~...G',
      '...~~.XXX',
      '...~~....',
      '...~~....',
      '...~~....',
      'S..~~....',
      'EEE~~....',
      '---==----',
    ],
    grid: [range(0, 6, 2), [8], range(8, 12, 2), [16], range(26, 30, 2), [16]],
    note: 'lab.js の動作確認用（水の柱を 3 回跳んで登る）。候補ではない',
  },
  ...extreme,
];
