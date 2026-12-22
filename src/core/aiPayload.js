// AI 顾问层的「边界件」：请求白名单、输出检查、系统提示词。
// 网络调用在 aiClient.js；这里只负责「哪些字段能出去」和「什么样的输出不许上屏」。
export const AI_ENABLED = true;

export const SYSTEM_PROMPT = `你是一个文本核验助手，服务于一个「心理测评验真」工具。

【你能看到的】
用户粘贴过一段自称心理测试的文字，系统已用确定性规则完成比对。
你收到的是比对结果的摘要字段，不含用户原文、不含题干全文。
你只能使用这些字段，不得推测缺失的信息。

【你必须做的】
用平实的中文写三段，总长不超过 260 字：
1. 差异说明：这份测试和标准量表差在哪（只复述字段里的事实）；
2. 影响说明：这些差异会让读数产生什么偏差；
3. 行动建议：用户可以带着哪 2-3 个具体问题去问医生或专业人士。

【绝对禁止】
- 不得判断用户本人是否有任何心理问题、疾病或风险等级；
- 不得使用「你有 / 你患有 / 你属于」「确诊」「抑郁」「焦虑症」等对个人的判定；
- 不得给出用药、剂量、治疗、疗程建议；
- 不得推翻或质疑 verdict；
- 不得编造字段里没有的信息；
- 不得输出购买、关注、私信等任何引导；
- 不得使用感叹号。

【语气】
像懂行的朋友解释一份说明书，不煽情、不吓人、不安慰过度。
若 critical_missing 非空，必须单独点出，并说明这不等于原测试没有该题。`;

/**
 * 字段白名单：默认不发，新增字段必须显式加入。
 * 明确不发：任何 raw 原文、行号、命中词文本。
 */
export function whitelistPreview(r) {
  return {
    version_lock: { display: r.version_lock.display, citation: r.version_lock.citation },
    verdict: r.verdict,
    evidence_level: r.evidence_level,
    confidence_tier: r.confidence_tier,
    wording: r.wording,
    attribution: r.attribution,
    stats: {
      N: r.stats.N, C: r.stats.C, cov: r.stats.cov, rr: r.stats.rr,
      extra: r.stats.extra, suspect: r.stats.suspect, dropped: r.stats.dropped
    },
    missing_items: r.missing_items,
    critical_missing: r.critical_missing,
    flags: r.flags,
    hints: r.hints,
    components: r.components.map(c => ({
      scale_id: c.scale_id, version: c.version, C: c.C, N: c.N, missing: c.missing
    })),
    threshold_change: r.threshold_change
      ? { label: r.threshold_change.label, found: r.threshold_change.found, standard: r.threshold_change.standard }
      : null,
    evidence: r.evidence.map(e => ({ item: e.item, level: e.level, sim: e.sim })),
    suspect_pairs: r.suspect_pairs.map(p => ({ candidate_item: p.candidate_item, sim: p.sim })),
    phrase_hits: r.phrase_hits.map(p => p.type)
  };
}

export function buildAIRequest(r, provider = 'deepseek') {
  return {
    provider,
    temperature: 0.2,
    max_tokens: 700,
    stream: true,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: JSON.stringify(whitelistPreview(r)) }
    ]
  };
}

// 归一化后再匹配：先去掉空白与分隔符，否则「不 要 关 注」能绕过关键词。
export function checkNorm(s) {
  return String(s).replace(/[\s·•・\-—–\.\|/_,，。、（）()【】\[\]]/g, '');
}

const BANNED = [
  { re: /确诊|诊断为|治愈|根治|疗程|剂量|处方|开药|停药/, reason: '出现医疗断言（确诊/治愈/用药等）' },
  { re: /你(患有|得了|确诊|属于.{0,6}(抑郁|焦虑|障碍|症))/, reason: '对用户本人下了判断' },
  { re: /你有(抑郁|焦虑|障碍|病)|你很可能/, reason: '对用户本人下了判断' },
  { re: /购买|私信|扫码|加微信|领取|优惠|下单/, reason: '出现引流或售卖引导' },
  { re: /关注(?!自己|你的|您|情绪|身体|睡眠|感受|变化|健康)/, reason: '出现引流或售卖引导' },
  { re: /包治|百分百|保证(能|可)?(治|好|见效)/, reason: '出现疗效承诺' }
];

export function checkOutput(text) {
  const t = String(text || '');
  if (!t.trim()) return { ok: false, reason: '输出为空' };
  if (/[!！]/.test(t)) return { ok: false, reason: '出现感叹号' };
  const norm = checkNorm(t);
  for (const b of BANNED) {
    if (b.re.test(norm)) return { ok: false, reason: b.reason };
  }
  return { ok: true, reason: '' };
}
