// 标准条目互相之间的相似度矩阵：这是「误配」的真实风险面。
import { SCALES } from '../src/data/scales.js';
import { textNorm } from '../src/core/text.js';
import { levenshtein, trigrams } from '../src/core/similarity.js';

function s55(a, b) {
  const sc = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  const ga = trigrams(a), gb = trigrams(b);
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter += 1;
  return 0.5 * sc + 0.5 * (inter / (ga.size + gb.size - inter));
}

const all = SCALES.map(s => ({ id: s.scale_id, items: s.items.map(i => ({ no: i.no, norm: textNorm(i.text) })) }));

for (const s of all) {
  let max = 0, pair = null;
  for (const a of s.items) for (const b of s.items) {
    if (a.no === b.no) continue;
    const v = s55(a.norm, b.norm);
    if (v > max) { max = v; pair = `${a.no} vs ${b.no}`; }
  }
  console.log(`${s.id} 组内最大非对角 = ${max.toFixed(3)} (${pair})`);
}

let crossMax = 0, crossPair = null;
for (const a of all[0].items) for (const b of all[1].items) {
  const v = s55(a.norm, b.norm);
  if (v > crossMax) { crossMax = v; crossPair = `phq${a.no} vs gad${b.no}`; }
}
console.log(`跨量表最大 = ${crossMax.toFixed(3)} (${crossPair})`);

console.log('\n--- 组内 top5 干扰对 ---');
const pairs = [];
for (const a of all[0].items) for (const b of all[0].items) {
  if (a.no >= b.no) continue;
  pairs.push({ p: `${a.no}-${b.no}`, v: s55(a.norm, b.norm) });
}
pairs.sort((x, y) => y.v - x.v).slice(0, 5).forEach(x => console.log(`phq ${x.p} = ${x.v.toFixed(3)}`));
