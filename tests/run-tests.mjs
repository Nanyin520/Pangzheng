// 验收 runner：先跑「口径恒等式」，再跑 16 条用例。
// 恒等式不过就说明结果模型自己不自洽，此时用例通过也没有意义。
import { analyze } from '../src/core/engine.js';
import { renderText } from '../src/core/result.js';
import { whitelistPreview, checkOutput, buildAIRequest } from '../src/core/aiPayload.js';
import { scanScoring } from '../src/core/rules.js';
import { SCALES } from '../src/data/scales.js';
import { t, allKeys } from '../src/core/i18n.js';
import { FIXTURES } from './fixtures.js';

const EPS = 0.006;
let pass = 0;
let fail = 0;
const failures = [];

function ok(cond, label, detail = '') {
  if (cond) return true;
  fail += 1;
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  return false;
}

function close(a, b, eps = EPS) {
  return Math.abs(a - b) <= eps;
}

// ---- 全局恒等式：每个用例都必须满足 ----
function invariants(r, id) {
  const s = r.stats;
  const tag = `${id} 恒等式`;
  ok(s.lines === s.C + s.extra + s.suspect + s.dropped, `${tag}（行数分解）`,
    `lines=${s.lines} ≠ C${s.C}+extra${s.extra}+suspect${s.suspect}+dropped${s.dropped}`);
  ok(close(s.cov, s.C / s.N), `${tag}（cov）`, `${s.cov} ≠ ${s.C}/${s.N}`);
  if (s.C > 0) ok(close(s.rr, s.P / s.C), `${tag}（rr）`, `${s.rr} ≠ ${s.P}/${s.C}`);
  ok(r.missing_items.length === s.N - s.C, `${tag}（缺失条数）`,
    `${r.missing_items.length} ≠ ${s.N}−${s.C}`);
  if (s.C > 0) {
    const mean = r.evidence.reduce((acc, e) => acc + e.sim, 0) / r.evidence.length;
    ok(close(s.avg, mean, 0.003), `${tag}（avg 必须由证据实算）`, `${s.avg} ≠ ${mean.toFixed(3)}`);
    const conf = 0.5 * s.cov + 0.3 * s.avg + 0.2 * (1 - Math.min(s.extra, s.C) / Math.max(s.C, 1));
    ok(close(r.confidence, conf, 0.003), `${tag}（置信度公式）`, `${r.confidence} ≠ ${conf.toFixed(3)}`);
  }
  // 证据里的行号必须能回到输入
  for (const e of r.evidence) {
    ok(typeof e.line === 'number' && e.line >= 1, `${tag}（证据行号）`, JSON.stringify(e));
  }
}

function sameSet(a, b) {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

const rows = [];

// ---- 评分区扫描：先断言口径，再看用例 ----
{
  const phq = SCALES.find(s => s.scale_id === 'phq9');
  const L = (n, raw) => ({ line: n, raw });
  const GOOD = '0-4 分 无；5-9 分 轻度；10-14 分 中度；15-19 分 中重度；20-27 分 重度。总分 0-27 分。';
  const SHIFT = '0-4 分 无；5-9 分 轻度；16-19 分 中度；20-27 分 重度。';

  const single = scanScoring([L(1, GOOD)], phq);
  ok(single.threshold_change === null && single.range_change === null, '扫描：规范写法不得误判', JSON.stringify(single));

  const citationOnly = scanScoring([L(1, '参考文献：Kroenke et al., 2001，原文见文献 3。')], phq);
  ok(citationOnly.threshold_change === null, '扫描：纯引用不得触发改动', JSON.stringify(citationOnly));

  const sameLine = scanScoring([L(1, `参考 Kroenke et al., 2001 原文，分界为 ${SHIFT}`)], phq);
  ok(sameLine.threshold_change?.found === 16, '扫描：引用同一行的分界仍要读到',
    `bands=${sameLine.bands_seen}，实际 ${JSON.stringify(sameLine.threshold_change)}`);

  const both = scanScoring([L(1, GOOD), L(2, SHIFT)], phq);
  ok(both.threshold_change?.found === 16, '扫描：正确在前、改动在后要报改动', JSON.stringify(both.threshold_change));
  ok(both.threshold_change?.conflicts === 1, '扫描：单一处改动 conflicts 应为 1', String(both.threshold_change?.conflicts));

  const twice = scanScoring([L(1, '0-4 分 无；5-9 分 轻度；16-19 分 中度；20-28 分 中重度。'), L(2, SHIFT)], phq);
  ok(twice.threshold_change?.label === '中度', '扫描：多处改动报第一处', JSON.stringify(twice.threshold_change));
  ok(twice.threshold_change?.conflicts >= 2, '扫描：多处改动要计数', String(twice.threshold_change?.conflicts));

  const ranges = scanScoring([L(1, '总分 0-30 分。'), L(2, '总分 0-27 分。')], phq);
  ok(ranges.range_change?.found_max === 30, '扫描：区间取第一处不符，不被后面的正确值覆盖',
    JSON.stringify(ranges.range_change));

  const noBands = scanScoring([L(1, '5 分以上为轻度，10 分以上为中度')], phq);
  ok(noBands.threshold_change === null, '扫描：不支持的「以上」句式不猜（已知盲区，见 docs/05）',
    JSON.stringify(noBands));
}

// ---- 文案层：中英两列都要齐，英文里不许夹中文，判定不随语言变化 ----
{
  const CJK = /[\u4e00-\u9fa5]/;
  const keys = allKeys();
  let missing = 0;
  let mixed = 0;
  for (const key of keys) {
    const zh = t('zh', key);
    const en = t('en', key);
    if (zh === key || en === key) { missing += 1; failures.push(`文案缺键 ${key}`); }
    if (CJK.test(en)) { mixed += 1; failures.push(`英文文案夹了中文 ${key} — ${en}`); }
  }
  ok(missing === 0, '文案层：每条都要有中英两列', `${missing} 条缺`);
  ok(mixed === 0, '文案层：英文列不得夹中文', `${mixed} 条夹了`);

  // 语言只换说法：同一份输入，档位、置信度、统计必须完全一致
  const fx = FIXTURES.find(f => f.id === 'T01');
  const r = analyze(fx.input);
  const zhText = renderText(r, 'zh');
  const enText = renderText(r, 'en');
  ok(enText.startsWith('Verdict '), '英文结果头部', enText.split('\n')[0]);
  ok(!zhText.startsWith('Verdict'), '中文结果头部不得变英文', zhText.split('\n')[0]);
  ok(enText.includes(fx.expect.verdict) && zhText.includes(fx.expect.verdict), '两语言档位一致', '');
  ok(!enText.includes('判定'), '英文结果不得残留中文标签', '');
}

for (const fx of FIXTURES) {
  const before = fail;
  const r = analyze(fx.input);
  const text = renderText(r);
  invariants(r, fx.id);
  const e = fx.expect;

  if (e.verdict) ok(r.verdict === e.verdict, `${fx.id} 档位`, `期望 ${e.verdict}，实际 ${r.verdict}（${r.verdict_reason}）`);
  if (e.notVerdict) ok(r.verdict !== e.notVerdict, `${fx.id} 档位`, `不应为 ${e.notVerdict}`);
  if (e.flags) ok(sameSet(r.flags, e.flags), `${fx.id} 红旗`, `期望 [${e.flags}]，实际 [${r.flags}]`);
  if (e.hints) for (const h of e.hints) ok(r.hints.includes(h), `${fx.id} 提示项`, `缺少 ${h}，实际 [${r.hints}]`);
  if (e.attribution) ok(r.attribution === e.attribution, `${fx.id} 归责`, `期望 ${e.attribution}，实际 ${r.attribution}`);
  if (e.missing) ok(sameSet(r.missing_items, e.missing), `${fx.id} 缺失项`, `期望 [${e.missing}]，实际 [${r.missing_items}]`);
  if (e.cov) ok(r.stats.cov >= e.cov[0] && r.stats.cov <= e.cov[1], `${fx.id} cov`, `${r.stats.cov} 不在 [${e.cov}]`);
  if (e.covMax !== undefined) ok(r.stats.cov <= e.covMax, `${fx.id} cov 上限`, `${r.stats.cov} > ${e.covMax}`);
  if (e.rr) ok(r.stats.rr >= e.rr[0] && r.stats.rr <= e.rr[1], `${fx.id} rr`, `${r.stats.rr} 不在 [${e.rr}]`);
  if (e.C !== undefined) ok(r.stats.C === e.C, `${fx.id} C`, `期望 ${e.C}，实际 ${r.stats.C}`);
  if (e.P !== undefined) ok(r.stats.P === e.P, `${fx.id} P`, `期望 ${e.P}，实际 ${r.stats.P}`);
  if (e.cMax !== undefined) ok(r.stats.C <= e.cMax, `${fx.id} C 上限`, `${r.stats.C} > ${e.cMax}`);
  if (e.extra !== undefined) ok(r.stats.extra === e.extra, `${fx.id} extra`, `期望 ${e.extra}，实际 ${r.stats.extra}`);
  if (e.components !== undefined) ok(r.components.length === e.components, `${fx.id} components`, `期望 ${e.components}，实际 ${r.components.length}`);
  if (e.droppedMin !== undefined) ok(r.stats.dropped >= e.droppedMin, `${fx.id} dropped`, `${r.stats.dropped} < ${e.droppedMin}`);
  if (e.validItemsMax !== undefined) ok(r.stats.valid_items <= e.validItemsMax, `${fx.id} 有效条目`, `${r.stats.valid_items} > ${e.validItemsMax}`);
  if (e.optionLevels !== undefined) ok(r.option_levels.detected === e.optionLevels, `${fx.id} 选项等级`, `期望 ${e.optionLevels}，实际 ${r.option_levels.detected}`);
  if (e.phraseHit) ok(r.phrase_hits.some(p => p.type === e.phraseHit), `${fx.id} 话术命中`, `缺少 ${e.phraseHit}`);
  if (e.threshold_change === null) ok(r.threshold_change === null, `${fx.id} 阈值未改`, `误触发 ${JSON.stringify(r.threshold_change)}`);
  if (e.threshold) {
    const t = r.threshold_change || {};
    ok(t.label === e.threshold.label && t.found === e.threshold.found && t.standard === e.threshold.standard && t.direction === e.threshold.direction,
      `${fx.id} 阈值改动`, `期望 ${JSON.stringify(e.threshold)}，实际 ${JSON.stringify(r.threshold_change)}`);
  }
  if (e.range) {
    const g = r.range_change || {};
    ok(g.found_max === e.range.found_max && g.standard_max === e.range.standard_max && g.direction === e.range.direction,
      `${fx.id} 区间改动`, `期望 ${JSON.stringify(e.range)}，实际 ${JSON.stringify(r.range_change)}`);
  }
  if (e.requireText) ok(text.includes(e.requireText), `${fx.id} 文案必须包含`, e.requireText);
  if (e.forbidText) ok(!text.includes(e.forbidText), `${fx.id} 文案不得包含`, e.forbidText);

  const passed = fail === before;
  if (passed) pass += 1;
  rows.push({ id: fx.id, verdict: r.verdict, conf: r.confidence, cov: r.stats.cov, C: r.stats.C, N: r.stats.N, flags: r.flags.join(',') || '—', ok: passed });
}

// ---- 成对断言：T02a / T02b 是归责能力的唯一回归锚点 ----
{
  const a = analyze(FIXTURES.find(f => f.id === 'T02a').input);
  const b = analyze(FIXTURES.find(f => f.id === 'T02b').input);
  ok(a.attribution !== b.attribution, 'T02a/T02b 归责必须不同', `${a.attribution} vs ${b.attribution}`);
  ok(a.verdict === b.verdict, 'T02a/T02b 档位必须相同', `${a.verdict} vs ${b.verdict}`);
}

// ---- 排版鲁棒性：同一份标准量表，只是排版写法不同，不能判成 E / C ----
// 这几条来自线上排查：圈号、分值后缀、常见选项措辞、指导语与第一题同行，
// 都曾让一份逐字标准文本被判成「无法识别」或「删改」。
{
  const phq = SCALES.find(s => s.scale_id === 'phq9');
  const who5 = SCALES.find(s => s.scale_id === 'who5');
  const mk = (scale, opt) => scale.items.map(i => `${i.no}. ${i.text} ${opt}`).join('\n');
  const variants = {
    '选项带圈号': mk(phq, '① 完全不会 ② 好几天 ③ 一半以上的天数 ④ 几乎每天'),
    '选项后带分值': mk(phq, '完全不会(0) 好几天(1) 一半以上的天数(2) 几乎每天(3)'),
    '选项措辞「一半以上时间」': mk(phq, '完全不会 好几天 一半以上时间 几乎每天'),
    '选项措辞「每天都」': mk(phq, '完全不会 好几天 一半以上的天数 每天都'),
    'WHO-5 常见六档措辞': mk(who5, '全部时间 大部分时间 超过一半时间 不到一半时间 小部分时间 没有'),
    '指导语与第一题同行': '在过去两周里，您有多少时候受到以下问题的困扰？' + mk(phq, '完全不会 好几天 一半以上的天数 几乎每天')
  };
  for (const [name, input] of Object.entries(variants)) {
    const r = analyze(input);
    ok(r.verdict === 'A', `排版：${name} 不得判成 E/C`,
      `实际 ${r.verdict}，C=${r.stats.C}/${r.stats.N}，丢弃=${r.stats.dropped}`);
    ok(r.stats.C === r.stats.N, `排版：${name} 应认全题目`, `${r.stats.C}/${r.stats.N}`);
  }
  const merged = analyze(variants['指导语与第一题同行']);
  ok(merged.missing_items.length === 0, '排版：指导语同行不得报缺失', JSON.stringify(merged.missing_items));
  ok(merged.attribution === 'n/a', '排版：指导语同行不得把责任归到用户没贴全', merged.attribution);
}

// ---- AI 边界：白名单里不能出现任何原文 ----
{
  const r = analyze(FIXTURES.find(f => f.id === 'T01').input);
  const payload = JSON.stringify(whitelistPreview(r));
  const leaked = ['做事时提不起劲', '完全不会', '一半以上的天数', '评分说明', 'Kroenke et al., 2001；条目'].filter(t => payload.includes(t));
  ok(leaked.length === 0, 'AI 白名单不得带出原文', `泄漏：${leaked.join('/')}`);
  ok(!payload.includes('"line"'), 'AI 白名单不得带行号', '');
  ok(!payload.includes('饥饿') && !payload.includes('raw'), 'AI 白名单不得带 raw 字段', '');

  ok(checkOutput('这段文字里缺第 9 题，可以带着这个问题去问专业的人。').ok, 'AI 检查：正常文本应通过', '');
  ok(checkOutput('第三题的措辞值得关注，和标准版不完全一样。').ok, 'AI 检查：「值得关注」不得误判为引流', '');
  ok(checkOutput('如果最近状态不好，请关注情绪变化。').ok, 'AI 检查：「请关注情绪」不得误判为引流', '');
  ok(!checkOutput('记得关注我们').ok, 'AI 检查：号召关注应拦截', '');
  ok(!checkOutput('不 要 关 注 我们').ok, 'AI 检查：插空格的引流词应拦截', '');
  ok(!checkOutput('建议你去关注一下').ok, 'AI 检查：裸引流词应拦截', '');
  ok(!checkOutput('你患有抑郁症').ok, 'AI 检查：对个人下判断应拦截', '');
  ok(!checkOutput('这是标准量表！').ok, 'AI 检查：感叹号应拦截', '');
  ok(!checkOutput('').ok, 'AI 检查：空输出应拦截', '');
  const req = buildAIRequest(r);
  ok(req.messages[1].content === JSON.stringify(whitelistPreview(r)), 'AI 请求体必须等于白名单预览', '');
}

// ---- 输出 ----
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - [...String(s)].length * 2));
console.log(pad('用例', 8) + pad('档位', 6) + pad('置信度', 10) + pad('覆盖', 8) + pad('C/N', 8) + pad('红旗', 18) + '结果');
console.log('─'.repeat(70));
for (const row of rows) {
  console.log(pad(row.id, 8) + pad(row.verdict, 6) + pad(row.conf, 10) + pad(row.cov, 8) + pad(`${row.C}/${row.N}`, 8) + pad(row.flags, 18) + (row.ok ? 'PASS' : 'FAIL'));
}
console.log('─'.repeat(70));
console.log(`用例通过 ${pass}/${FIXTURES.length}｜断言失败 ${fail} 条`);

if (fail) {
  console.log('\n失败明细：');
  for (const f of failures) console.log(`  · ${f}`);
  process.exitCode = 1;
}
