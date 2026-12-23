// 规则层：结构校验 → 归责 → 档位 → 措辞。
// 全流程确定性，不含随机、不含模型调用。档位唯一，措辞由置信度决定但不改档位。
import { THRESHOLDS } from '../data/scales.js';

export const VERDICT_TEXT = { A: '一致', B: '改写', C: '删改', D: '拼接', E: '无法识别' };

// 分界写法在真实文本里隔得很松：「10~15分：良好」「10~15分（心理状况良好）」「16~21分为一般」。
// 因此允许区间与标签之间夹少量非数字字符；但「无」「差」这类单字标签必须加护栏，
// 否则「5-9分无法集中」「10-15分钟差不多」会被读成分界线。
const BAND_LABELS = '(中重度|中度|轻度|重度|较差|良好|较好|一般|正常|没有|无(?![法论疑数限需人比])|差(?![不多异别]))';
const BAND_RE = new RegExp(`(\\d{1,2})\\s*[-–~至到]\\s*(\\d{1,2})\\s*分?\\s*[^\\d\\n]{0,8}?${BAND_LABELS}`, 'g');
const CITATION_RE = /文献|原文|参考线|参考文献|作者|et\s*al|19\d{2}|20\d{2}/i;
const RANGE_RE = /总分\s*[：:]?\s*(\d{1,2})\s*[-–~至到]\s*(\d{1,2})/;
// 一行里常同时有引用、分界和总分说明。按小句切开，引用只跳过它自己那一句，
// 不能因为同一行出现过「参考文献」就把用户真实写下的分界整行丢掉。
const CLAUSE_SPLIT = /[；;，,。、|｜]+/;

/**
 * 阈值与计分区间扫描。
 * 必须扫「丢弃前」的原始行：评分说明本身是要被丢出指纹比对的，
 * 但它恰恰是阈值证据所在，丢完再扫就永远扫不到。
 *
 * 两份说明并存时（先正确、后改动，或反过来），全部收集后按出现顺序取第一处不符，
 * 并给出 conflicts 计数；不能用一个变量反复覆盖，否则后出现的正确值会把改动抹掉。
 */
export function scanScoring(rawLines, scale) {
  const bands = [];
  const ranges = [];

  for (const { line, raw } of rawLines) {
    if (!/\d/.test(raw)) continue;
    for (const clause of raw.split(CLAUSE_SPLIT)) {
      const seg = clause.trim();
      if (!seg) continue;
      if (CITATION_RE.test(seg)) continue;

      BAND_RE.lastIndex = 0;
      let m;
      while ((m = BAND_RE.exec(seg)) !== null) {
        bands.push({ line, label: m[3] === '没有' ? '无' : m[3], min: Number(m[1]), max: Number(m[2]) });
      }
      const r = seg.match(RANGE_RE);
      if (r) ranges.push({ line, min: Number(r[1]), max: Number(r[2]) });
    }
  }

  const badLabels = new Set();
  let threshold_change = null;
  for (const b of bands) {
    const std = (scale.bands || []).find(x => x.label === b.label);
    if (!std) continue;
    if (b.min === std.min && b.max === std.max) continue;
    badLabels.add(b.label);
    if (threshold_change) continue;
    threshold_change = {
      label: b.label,
      found: b.min,
      found_max: b.max,
      standard: std.min,
      standard_max: std.max,
      direction: b.min > std.min ? '抬高' : b.min < std.min ? '降低' : '区间异常',
      line: b.line
    };
  }
  if (threshold_change) threshold_change.conflicts = badLabels.size;

  const badRanges = ranges.filter(r => r.max !== scale.scoring.max);
  let range_change = null;
  if (badRanges.length) {
    const first = badRanges[0];
    range_change = {
      found_max: first.max,
      standard_max: scale.scoring.max,
      direction: first.max > scale.scoring.max ? '抬高' : '降低',
      line: first.line,
      conflicts: new Set(badRanges.map(r => r.max)).size
    };
  }

  return { threshold_change, range_change, bands_seen: bands.length };
}

function inversions(seq) {
  let n = 0;
  for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) n += 1;
  return n;
}

/** 结构校验：产出降档红旗与提示项，不在这里定档。 */
export function detectStructure({ primary, scale, pre, mixed, scoring }) {
  const flags = [];
  const hints = [];

  // 拼接优先：内容已经横跨两份量表，再按单份量表说「缺了第 9 题」就是错的。
  if (mixed) {
    flags.push('F_mixed');
    return { flags, hints };
  }

  // 证据不足时不下结构结论：只认出 0–2 条，凭什么说「风险条目被删」。
  const usable = primary.C >= 3;
  if (usable) {
    if ((scale.critical_items || []).some(no => primary.missing.includes(no))) flags.push('F_critical');
    // 标准是几级选项由量表自己说了算：PHQ-9 是 4 级，WHO-5 是 6 级。
    if (pre.option_levels !== null && pre.option_levels !== (scale.option_levels || 4)) flags.push('F_option');
    // 等级数相同、措辞不同（K10 的「全部时间 / 一部分时间 / 无」对「所有时间 / 有些时候 / 几乎没有」）：
    // 这是要如实说出来的差异，但等级结构没变，所以只作提示，不改档位。
    if (pre.option_set && scale.options && pre.option_set.length === (scale.option_levels || 4)) {
      const std = scale.options.map(o => o.label);
      if (pre.option_set.some(lb => !std.includes(lb))) hints.push('F_option_wording');
    }
    if (scoring.threshold_change) flags.push('F_threshold');
    if (scoring.range_change) flags.push('F_range');
  }

  const seq = primary.matched.map(p => p.item);
  if (usable && inversions(seq) > scale.item_count / 3) hints.push('F_order');
  if (primary.extra >= 3) hints.push('F_extra');
  if (primary.suspect.length > 0) hints.push('suspect');

  return { flags, hints };
}

/**
 * 归责：缺的条目到底该怪谁的文本，只影响措辞，不影响档位。
 * 三档之外新增 unrecognized：编号在、也有文字，但改动太大认不出——
 * 这既不能归责于发布者（可能对方就是这么写的），也不能说用户没贴。
 */
export function attribution({ missing, pre, rawText }) {
  if (!missing.length) return 'n/a';
  const contentNo = new Set(pre.numberedLines.filter(n => n.hasContent).map(n => n.no));
  const emptyNo = new Set(pre.numberedLines.filter(n => !n.hasContent).map(n => n.no));

  // 注意：不能拿裸「完整版」当完整性声明。
  // 广告行「关注领取完整版报告」里的「完整版」说的是别处有完整版，不是「我这段是完整的」。
  if (/共\s*\d+\s*题|以下\s*\d+\s*题|全部\s*\d+\s*题|一共\s*\d+\s*题|本(测试|量表|问卷).{0,6}完整/.test(rawText)) return 'source_omission';
  // 文本自己标了第 N 题、却在该行什么都没写，这是文本自身的缺失
  if (missing.some(no => emptyNo.has(no))) return 'source_omission';
  // 每条缺失的题号都有带内容的文字对不上，属于「认不出」，不归责任何一方
  if (missing.every(no => contentNo.has(no))) return 'unrecognized';
  return 'input_truncated';
}

export function evidenceLevel({ validItems, C, dropRate }) {
  if (validItems < 3) return 'E3';
  if (C <= 1) return 'E3';
  if (C < 3 || dropRate >= 0.8) return 'E2';
  return 'E1';
}

/**
 * 定档。求值顺序即 §7.3 规则表，首个命中即返回。
 * 相对 v0.3 原文的两处必要收紧（详见 docs/02）：
 *  1) F_mixed 直接定 D，不再被 E2 门禁挡住（否则高覆盖拼接永远进不了 D）；
 *  2) E2 且非拼接时给「保守下限 C」，不允许在部分证据上判 A / B。
 */
export function decide(ctx) {
  const { validItems, C, cov, rr, dropRate, flags, missingCount = 0 } = ctx;
  const level = evidenceLevel({ validItems, C, dropRate });

  // reason 是给人看的中文说明，reason_key 是文案层的键：界面按当前语言取词，
  // 规则只决定「命中哪一条」，不决定用哪种语言说。
  if (level === 'E3') {
    const [reason, reason_key] = validItems < 3
      ? ['有效题目少于 3 行，没法比对', 'reason.e_few']
      : C === 0
        ? ['没对上任何已知量表，不代表它有问题，只代表我们比对不上', 'reason.e_none']
        : ['只对上 1 道题，单条不足以锁定量表', 'reason.e_one'];
    return { verdict: 'E', evidence_level: level, reason, reason_key };
  }

  if (flags.includes('F_mixed')) {
    return { verdict: 'D', evidence_level: level, reason: '内容同时对应两份量表', reason_key: 'reason.d_mixed' };
  }

  if (level === 'E2') {
    return { verdict: 'C', evidence_level: level, reason: '可比对的部分不足，按保守下限判 C', reason_key: 'reason.c_narrow' };
  }

  if (flags.includes('F_critical')) return { verdict: 'C', evidence_level: level, reason: '风险条目缺失', reason_key: 'reason.c_critical' };
  if (flags.includes('F_option')) return { verdict: 'C', evidence_level: level, reason: '选项等级数不一致', reason_key: 'reason.c_option' };
  if (flags.includes('F_threshold')) return { verdict: 'C', evidence_level: level, reason: '评分分界线被改动', reason_key: 'reason.c_threshold' };
  if (flags.includes('F_range')) return { verdict: 'C', evidence_level: level, reason: '计分区间不一致', reason_key: 'reason.c_range' };
  // 有题缺就是删改，不是改写。这一步与「有没有高危条目」无关：
  // WHO-5 这类没有高危题的量表，删掉一题只会把覆盖率压到 0.8，
  // 若不加这一条就会被判成 B（改写），把「少了一题」说成「换了说法」。
  if (missingCount > 0) return { verdict: 'C', evidence_level: level, reason: '有题目缺失', reason_key: 'reason.c_missing' };
  if (cov < 0.5) return { verdict: 'C', evidence_level: level, reason: '覆盖不足一半', reason_key: 'reason.c_cov_half' };
  if (cov < 0.8) return { verdict: 'C', evidence_level: level, reason: '覆盖不足八成', reason_key: 'reason.c_cov_low' };
  if (rr > 0.3) return { verdict: 'C', evidence_level: level, reason: '改写比例过高', reason_key: 'reason.c_rr' };
  if (cov >= 0.95 && rr <= 0.1) return { verdict: 'A', evidence_level: level, reason: '逐字一致', reason_key: 'reason.a_exact' };
  if (cov >= 0.95) return { verdict: 'B', evidence_level: level, reason: '存在改写', reason_key: 'reason.b_para' };
  return { verdict: 'B', evidence_level: level, reason: '少量改写', reason_key: 'reason.b_slight' };
}

export function confidenceOf({ cov, avg, extra, C }) {
  const penalty = 1 - Math.min(extra, C) / Math.max(C, 1);
  return Number((0.5 * cov + 0.3 * avg + 0.2 * penalty).toFixed(3));
}

export function tierOf(conf) {
  if (conf >= 0.85) return '明确';
  if (conf >= 0.7) return '标准';
  return '保守';
}

const WORDING = {
  A: { 明确: '与标准量表一致', 标准: '与标准量表一致', 保守: '比对结果接近一致，建议核对原文' },
  B: { 明确: '题目意思在，措辞被改过', 标准: '存在改写', 保守: '疑似改写，证据有限' },
  C: { 明确: '与标准版本存在差异（可逐条列出）', 标准: '存在差异', 保守: '疑似存在差异，本次证据不足以定论' },
  D: { 明确: '混了不止一个量表', 标准: '疑似拼接', 保守: '疑似拼接' },
  E: { 明确: '未能识别，不作判断', 标准: '未能识别，不作判断', 保守: '未能识别，不作判断' }
};

export function wordingOf(verdict, conf) {
  return WORDING[verdict][tierOf(conf)];
}

// 与 wordingOf 一一对应的文案键（wording.A.explicit 之类），供界面按语言取词。
export function wordingKeyOf(verdict, conf) {
  const tier = { '明确': 'explicit', '标准': 'standard', '保守': 'conservative' }[tierOf(conf)];
  return `wording.${verdict}.${tier}`;
}

export const CONFIDENCE_LABEL = { 明确: '高', 标准: '中', 保守: '低' };

export function phraseHits(rawLines) {
  const hits = [];
  const RULES = [
    { type: '确诊', re: /确诊|治愈|根治|包治|药到病除/ },
    { type: '疗效承诺', re: /保证.{0,6}(好|治愈|见效)|百分百/ }
  ];
  for (const { raw } of rawLines) {
    for (const r of RULES) if (r.re.test(raw) && !hits.includes(r.type)) hits.push(r.type);
  }
  return hits.map(type => ({ type }));
}

export { THRESHOLDS };
