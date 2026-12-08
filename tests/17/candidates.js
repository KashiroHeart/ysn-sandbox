// 区間の型の候補。lab.js が幅・抜け道・RA2. コードを出す。ユーザーが遊んで採ったものだけを core.js の SECTIONS に移し、ここから消す。
// { name, intent（'hard' = 四角と菱型だけ / 'extreme' = 水・静止プラットフォームも使う）, turn（折り返し専用か）, rows（右向き）,
//   grid（幅を測る台本の格子。helpers.js の measure）, note（意図した操作）, hops（登る型を 1 段ずつ測る区切り。lab.js の measureHops） }
'use strict';

const { range, GRIDS } = require('./helpers.js');

// 静止プラットフォーム n 枚の天井の下を渡る（ユーザーのサンプル図 Platform Skywalk）
const skywalk = (n) => [
  '..' + '#'.repeat(n + 2) + '..',
  '..o' + 'p'.repeat(n) + 'o..',
  '..' + 'o'.repeat(n + 2) + '..',
  '..' + 'o'.repeat(n + 2) + '..',
  'S.' + '#'.repeat(n + 2) + '.G',
  'EE' + '.'.repeat(n + 2) + 'XX',
  '--' + '.'.repeat(n + 2) + '--',
];

// 2 回目: ユーザーのサンプル図（2026-12-08）をもとにした型。hops は登る型を 1 段ずつ測るための区切り
// （{ s: [行, 列], g: [行, 列], dir: 最初に押す向き }。各段の幅の最小を型の幅とする）
const round2 = [
  { name: 'wall-3x2', intent: 'hard', grid: GRIDS.two, note: 'サンプル図 Diamond Wall 3x2: 高さ 3・幅 2 の菱型の壁を跳び越える（想定 Hard 癒し）', rows: [
    '......',
    '..oo..',
    '..oo..',
    '..##..',
    '..##..',
    'S.##.G',
    'EE..XX',
    '--..--',
  ] },
  { name: 'wall-4x2', intent: 'hard', grid: GRIDS.two, note: 'サンプル図 Diamond Wall 4x2: 壁を高さ 4 にしたもの（想定 Hard 難・Extreme 癒し）', rows: [
    '......',
    '..oo..',
    '..oo..',
    '..##..',
    '..##..',
    '..##..',
    'S.##.G',
    'EE..XX',
    '--..--',
  ] },
  { name: 'slit-3', intent: 'hard', grid: GRIDS.one, note: 'サンプル図 Diamond Gate 2x3: 上下の菱型の間の高さ 3 の隙間を抜ける（想定 Hard 難・Extreme 癒し）', rows: [
    '------',
    '..##..',
    '..oo..',
    '..oo..',
    '..oo..',
    'S.##.G',
    'EE..XX',
    '--..--',
  ] },
  { name: 'slit-2', intent: 'hard', grid: GRIDS.one, note: 'サンプル図 Diamond Gate 2x2: 隙間を高さ 2 にしたもの。小ジャンプが要る（想定 Extreme 難）', rows: [
    '------',
    '..##..',
    '..##..',
    '..oo..',
    '..oo..',
    'S.##.G',
    'EE..XX',
    '--..--',
  ] },
  { name: 'skywalk-3', intent: 'extreme', grid: GRIDS.two, note: 'サンプル図 Platform Skywalk を 3 枚にしたもの', rows: skywalk(3) },
  { name: 'skywalk-4', intent: 'extreme', grid: GRIDS.two, note: 'サンプル図 Platform Skywalk を 4 枚にしたもの', rows: skywalk(4) },
  { name: 'skywalk-5', intent: 'extreme', grid: GRIDS.two, note: 'サンプル図 Platform Skywalk: 菱型の天井の下の静止プラットフォーム 5 枚を渡る（想定 Extreme 難）', rows: skywalk(5) },
  { name: 'vjump', intent: 'hard', grid: GRIDS.two, note: 'サンプル図 V Jump: 菱型の柱の下の V 字の窪みへ降り、底の四角から斜めに抜ける（想定 Extreme 難）', rows: [
    '.........',
    '...###...',
    '...###...',
    '....#....',
    'S.oo#oo.G',
    'EE.ooo.XX',
    '--#ooo#--',
    '--#.=.#--',
  ] },
  { name: 'rise', intent: 'hard', grid: GRIDS.turn, note: 'サンプル図 Rise Up: 左右の壁の間を、交互にあいた穴から 3 段登る（想定 Hard 癒し）。入口を左に移し、入った向きのまま右へ抜ける', rows: [
    '#....',
    '=oooG',
    '=o#XX',
    '=ooo=',
    '=ooo=',
    '==#o=',
    '=ooo=',
    '=ooo=',
    '=o#==',
    '.ooo.',
    'Sooo.',
    'EEEE.',
  ], hops: [{ s: [10, 3], g: [7, 3], dir: -1 }, { s: [7, 3], g: [4, 1], dir: 1 }, { s: [4, 1], g: [1, 4], dir: -1 }] },
  { name: 'rise-p', intent: 'extreme', grid: GRIDS.turn, note: 'サンプル図 Rise Up (Platform): 静止プラットフォームを下からすり抜けて乗り、3 段登る（想定 Extreme 癒し〜難）。入口を左に移したもの', rows: [
    '#.....',
    '=#oooG',
    '=oopXX',
    '=oo#=-',
    '=poo=-',
    '=#oo=-',
    '=oop=-',
    '.oo#.-',
    'Sooo.-',
    'EEEE.-',
  ], hops: [{ s: [8, 0], g: [5, 3], dir: 1 }, { s: [5, 3], g: [3, 1], dir: 1 }, { s: [3, 1], g: [1, 5], dir: -1 }] },
  // ネズミ返し（折り返し専用）。出口 X は、正規の経路の反対側の壁の上に置く（出口の足場が L の字になる）。
  // X は入口より 5 段以上高くする（4 段だと、型の左の外を 2 段ジャンプで登って X に届く）
  { name: 'overhang-1x1', intent: 'extreme', turn: true, grid: GRIDS.turn, note: 'サンプル図 Overhang +1x1: 頭上 1 マスのネズミ返し（想定 Extreme 癒し〜難）。壁は四角だけで作り、上に X（返しの 3 段上、2 段ジャンプで乗る）。四角の上に菱型を重ねると、菱型の脇の四角の角に立てて X へ届くので重ねない。X が型の左端だと外から届くので、入口を 2 マス左へ延ばした', rows: [
    '........',
    '..X.....',
    '..=.....',
    '..=Goo..',
    '..===o..',
    'S...oo..',
    'EEEE....',
    '........',
  ] },
  { name: 'overhang-1x2', intent: 'extreme', turn: true, grid: GRIDS.turn, note: 'サンプル図 Overhang +1x2: 頭上 2 マスのネズミ返し（想定 Extreme 癒し）。今の overhang とほぼ同じ形', rows: [
    '......',
    'X.....',
    '=Goo..',
    '===o..',
    '..oo..',
    'S.oo..',
    'EE....',
    '......',
  ] },
  { name: 'overhang-1x2d', intent: 'extreme', turn: true, grid: GRIDS.turn, note: 'サンプル図 Overhang +1x2 Diamond: 返しの先端を菱型にして寄りかかれなくしたもの（想定 Extreme 難）', rows: [
    '.......',
    'X......',
    '=G.oo..',
    '===#o..',
    '...oo..',
    '.S.oo..',
    '=EE....',
    '.......',
  ] },
].map((k) => ({ turn: false, ...k }));

module.exports = [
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
  ...round2,
];
