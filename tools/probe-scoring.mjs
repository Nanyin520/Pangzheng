// 探查 scanScoring 现有行为：先看清缺陷在哪，再定改法。
import { scanScoring } from '../src/core/rules.js';
import { SCALES } from '../src/data/scales.js';

const phq = SCALES.find(s => s.scale_id === 'phq9');
const line = (n, raw) => ({ line: n, raw });

const std = '0-4分 无  5-9分 轻度  10-14分 中度  15-19分 中重度  20-27分 重度';
const lowered = '0-4分 无  5-8分 轻度  9-13分 中度  14-18分 中重度  19-26分 重度';

const cases = {
  'S1 只有正确分界': [line(1, std)],
  'S2 正确在前、改动在后': [line(1, std), line(2, lowered)],
  'S3 改动在前、正确在后': [line(1, lowered), line(2, std)],
  'S4 引用与改动同一行': [line(1, `参考文献 Kroenke 2001。分界：${lowered}`)],
  'S5 只有引用（不该算改动）': [line(1, '参考文献：Kroenke et al., 2001，原文见文献 3')],
  'S6 两个总分区间': [line(1, '总分 0-27 分'), line(2, '总分 0-30 分')],
  'S7 分数与加粗符号': [line(1, '0–4 分：无；5–9 分：轻度；10–14 分：中度')],
  'S8 分界用了顿号与「分以上」': [line(1, '5分以下无，5分以上轻度，10分以上中度')]
};

for (const [name, lines] of Object.entries(cases)) {
  const out = scanScoring(lines, phq);
  console.log(`\n${name}`);
  console.log('  threshold:', JSON.stringify(out.threshold_change));
  console.log('  range    :', JSON.stringify(out.range_change));
  console.log('  bands    :', out.bands_seen);
}
