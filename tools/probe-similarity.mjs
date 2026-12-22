// 通用误配探针：按量表逐份打印「组内最大非对角相似度」与最容易混的三对。
// 用途：新录量表前先看这个数字，再决定能不能直接沿用 0.90/0.45/0.28。
import { SCALES, THRESHOLDS } from '../src/data/scales.js';
import { textNorm } from '../src/core/text.js';
import { sim } from '../src/core/similarity.js';

for (const s of SCALES) {
  const items = s.items.map(i => ({ no: i.no, norm: textNorm(i.text) }));
  const pairs = [];
  for (const a of items) for (const b of items) {
    if (a.no >= b.no) continue;
    pairs.push({ p: `${a.no}-${b.no}`, v: sim(a.norm, b.norm) });
  }
  pairs.sort((x, y) => y.v - x.v);
  const max = pairs[0] || { p: '-', v: 0 };
  console.log(`${s.scale_id.padEnd(5)} 组内最大非对角 = ${max.v.toFixed(3)} (${max.p})  前 3：${pairs.slice(0, 3).map(x => `${x.p}=${x.v.toFixed(3)}`).join('  ')}`);
}

console.log(`\n阈值：exact ${THRESHOLDS.exact} / paraphrase ${THRESHOLDS.paraphrase} / suspect ${THRESHOLDS.suspect}`);

// 跨量表：不同量表的条目被误配成一对，会造成 D 档误判，必须单独看。
let cross = { p: '-', v: 0 };
for (let i = 0; i < SCALES.length; i++) {
  for (let j = i + 1; j < SCALES.length; j++) {
    const A = SCALES[i], B = SCALES[j];
    for (const a of A.items) for (const b of B.items) {
      const v = sim(textNorm(a.text), textNorm(b.text));
      if (v > cross.v) cross = { p: `${A.scale_id}${a.no} vs ${B.scale_id}${b.no}`, v };
    }
  }
}
console.log(`跨量表最大 = ${cross.v.toFixed(3)} (${cross.p})`);
