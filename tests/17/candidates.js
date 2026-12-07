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
    row((c) => (c < 3 || c >= w - 3 || mid(c) ? '-' : '.')),
  ];
};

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
      '--=.....#----',
    ],
    grid: GRIDS.one,
    note: '縦穴を落ちながら、空中ジャンプで右の横穴（高さ 3）へ入る',
  },
  {
    name: 'notch',
    intent: 'hard',
    turn: false,
    rows: [
      '---##########-',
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
      '---...-...-..---',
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
];
