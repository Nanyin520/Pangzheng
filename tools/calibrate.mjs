// 校准脚本：实测「改写/机翻」类输入落在哪个区间，用来定权重与 fixtures。
// 用法：node tools/calibrate.mjs
import { textNorm } from '../src/core/text.js';
import { levenshtein, trigrams } from '../src/core/similarity.js';

const PAIRS = [
  ['食欲不振或吃太多', '食欲不振或吃很多'],
  ['食欲不振或吃太多', '食欲不振，或者吃太多'],
  ['食欲不振或吃太多', '胃口不好，或者吃得很多'],
  ['对事物专注有困难，例如阅读报纸或看电视时', '对事物专注有困难，比如阅读报纸或看电视的时候'],
  ['对事物专注有困难，例如阅读报纸或看电视时', '很难专心做事，比如看报纸或者电视的时候'],
  ['感到心情低落、沮丧或绝望', '觉得心情很低落、沮丧，或者绝望'],
  ['做事时提不起劲或没有兴趣', '做事情的时候提不起劲，或者没有兴趣'],
  ['入睡困难、睡不安稳或睡眠过多', '入睡很难、睡得不安稳，或者睡得太多'],
  ['感觉疲倦或没有活力', '感觉很累，或者没有活力'],
  ['觉得自己很糟，或觉得自己很失败，或让自己或家人失望', '觉得自己很糟糕，或者很失败，或者让家人失望'],
  ['有不如死掉或用某种方式伤害自己的念头', '有不想活，或者想伤害自己的念头'],
  ['感到紧张、焦虑或急切', '感到紧张、焦虑，或者心里很急'],
  ['很难放松下来', '很难让自己放松下来'],
  ['变得容易烦恼或急躁', '变得容易烦躁，或者容易急'],
  ['由于不安而无法静坐', '因为不安，坐着都坐不住']
];

function stats(a, b) {
  const sc = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  const ga = trigrams(a), gb = trigrams(b);
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter += 1;
  const sg = inter / (ga.size + gb.size - inter);
  return { sc, sg };
}

const pad = (s, n) => s + ' '.repeat(Math.max(0, n - [...s].length * 2));

console.log(pad('标准条目', 26) + pad('改写输入', 34) + 'char   gram   s55    s73    s64');
for (const [x, y] of PAIRS) {
  const a = textNorm(x), b = textNorm(y);
  const { sc, sg } = stats(a, b);
  const s55 = 0.5 * sc + 0.5 * sg;
  const s73 = 0.7 * sc + 0.3 * sg;
  const s64 = 0.6 * sc + 0.4 * sg;
  const fmt = v => v.toFixed(3);
  console.log(pad(x.slice(0, 12), 26) + pad(y.slice(0, 16), 34) + fmt(sc) + '  ' + fmt(sg) + '  ' + fmt(s55) + '  ' + fmt(s73) + '  ' + fmt(s64));
}
