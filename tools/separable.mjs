// 手写一套「真实改写版」样本，与标准条目做全矩阵对照，找可分离的门槛。
import { SCALES } from '../src/data/scales.js';
import { textNorm } from '../src/core/text.js';
import { levenshtein, trigrams } from '../src/core/similarity.js';

const PARAPHRASE = {
  phq9: [
    '做事情的时候提不起劲，或者没有兴趣',
    '觉得心情很低落、沮丧，或者绝望',
    '入睡很难、睡得不安稳，或者睡得太多',
    '感觉很累，或者没有活力',
    '胃口不好，或者吃得很多',
    '觉得自己很糟糕，或者很失败，或者让家人失望',
    '很难专心做事，比如看报纸或者电视的时候',
    '动作变慢，别人都能看出来，或者反过来，烦躁坐不住、动来动去比平时多',
    '有不想活，或者想伤害自己的念头'
  ],
  gad7: [
    '感到紧张、焦虑，或者心里很急',
    '没办法停止，也控制不住担心',
    '对各种事情都担心太多',
    '很难让自己放松下来',
    '因为不安，坐着都坐不住',
    '变得容易烦躁，或者容易急',
    '觉得好像有可怕的事情要发生，很害怕'
  ]
};

function s55(a, b) {
  const sc = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  const ga = trigrams(a), gb = trigrams(b);
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter += 1;
  return 0.5 * sc + 0.5 * (inter / (ga.size + gb.size - inter));
}

for (const scale of SCALES) {
  const std = scale.items.map(i => ({ no: i.no, norm: textNorm(i.text) }));
  const mine = PARAPHRASE[scale.scale_id].map(textNorm);
  console.log(`\n=== ${scale.scale_id} 自身对照（行=改写，列=标准）===`);
  let selfMin = 1, bestWrong = 0, bestWrongPair = null;
  for (let r = 0; r < mine.length; r++) {
    const row = std.map(s => s55(mine[r], s.norm));
    const best = row.indexOf(Math.max(...row));
    row.forEach((v, c) => {
      if (c === r) selfMin = Math.min(selfMin, v);
      else if (v > bestWrong) { bestWrong = v; bestWrongPair = `第${r + 1}题 → 第${c + 1}题`; }
    });
    const flag = best === r ? '' : `  <-- 最佳命中错到第 ${best + 1} 题`;
    console.log(`改写${r + 1} -> 自身 ${row[r].toFixed(3)} | 最高误配 ${Math.max(...row.filter((_, i) => i !== r)).toFixed(3)}${flag}`);
  }
  console.log(`自身最低 ${selfMin.toFixed(3)} | 最大误配 ${bestWrong.toFixed(3)} (${bestWrongPair})`);
}
