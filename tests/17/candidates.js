// 区間の型の候補。lab.js が幅・抜け道・RA2. コードを出す。ユーザーが遊んで採ったものだけを core.js の SECTIONS に移し、ここから消す。
// { name, intent（'hard' = 四角と菱型だけ / 'extreme' = 水・静止プラットフォームも使う）, turn（折り返し専用か）, rows（右向き）,
//   grid（幅を測る台本の格子。helpers.js の measure）, note（意図した操作）, hops（登る型を 1 段ずつ測る区切り。lab.js の measureHops） }
'use strict';

const { range } = require('./helpers.js');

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
];
