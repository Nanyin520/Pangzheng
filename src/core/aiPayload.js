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

// 英文界面用的同一份边界说明：结构、禁令、语气逐条对应中文版，
// 只换语言，不放松任何一条限制。
export const SYSTEM_PROMPT_EN = `You are a text-check assistant inside a tool that verifies psychological tests.

【What you see】
The user pasted a text that claims to be a psychological test. Deterministic rules have already compared it.
You receive a summary of the comparison fields only: no pasted text, no full item wording.
Use only these fields and never invent what is missing.

【What you must do】
Write three short paragraphs, no more than 200 words in total, in plain English:
1. What differs between this text and the standard edition (only restate the fields);
2. What those differences do to the reading a person gets;
3. What to do: 2-3 concrete questions the user can bring to a doctor or another professional.

【Never】
- Do not judge whether the user has any condition, illness or risk level;
- Do not use "you have / you suffer from / you are diagnosed" or name a disorder for the person;
- Do not give medication, dosage, treatment or course-of-treatment advice;
- Do not overturn or question the verdict;
- Do not invent fields that were not provided;
- Do not promote buying, following or messaging anything;
- Do not use exclamation marks.

【Tone】
Explain a spec sheet the way a well-informed friend would. No drama, no scare tactics, no over-reassurance.
If critical_missing is not empty, point it out separately and say that this does not mean the original test lacks that item.`;

export function systemPrompt(lang) {
  return lang === 'en' ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT;
}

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

export function buildAIRequest(r, provider = 'deepseek', lang = 'zh') {
  return {
    provider,
    temperature: 0.2,
    max_tokens: 700,
    stream: true,
    messages: [
      { role: 'system', content: systemPrompt(lang) },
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
  // 「关注」本身是正常词（「这一点值得关注」「请关注情绪变化」），只拦带引流指向的组合：
  // 关注 + 一下/我们/本号/公众号/后/领取 这类动作，或「记得关注」「欢迎关注」这种光秃秃的号召。
  { re: /关注(一下|我们|我|本号|公众号|号|账号|主页|即可|领取|回复|后|并|订阅|获取)|(记得|欢迎|别忘了|关注后)关注/, reason: '出现引流或售卖引导' },
  { re: /包治|百分百|保证(能|可)?(治|好|见效)/, reason: '出现疗效承诺' }
];

// 英文输出要单独拦：中文词表一个字都不会命中英文句子。
// 只收「对个人下判断、开药、引流、疗效承诺」四类，避免把正常英文误杀。
const BANNED_EN = [
  { re: /\byou\s+(have|suffer\s+from|are\s+diagnosed|are\s+suffering\s+from)\s+(depression|anxiety|an?\s+\w*\s*disorder|bipolar|ptsd|ocd)/i, reason: 'makes a judgement about the person' },
  { re: /\b(you\s+are|you're)\s+(depressed|bipolar|anxious|mentally\s+ill)\b/i, reason: 'makes a judgement about the person' },
  { re: /\b(prescrib\w+|take\s+\d+\s?mg|dosage|medication\s+regimen)\b/i, reason: 'gives medication or dosage advice' },
  { re: /\b(buy\s+now|dm\s+me|follow\s+me|click\s+the\s+link|promo\s+code|discount)\b/i, reason: 'promotes buying or following' },
  { re: /\b(guaranteed?\s+(cure|results?)|100%\s+(cure|effective))\b/i, reason: 'promises a cure' }
];

export function checkOutput(text) {
  const t = String(text || '');
  if (!t.trim()) return { ok: false, reason: '输出为空' };
  if (/[!！]/.test(t)) return { ok: false, reason: '出现感叹号' };
  const norm = checkNorm(t);
  for (const b of BANNED) {
    if (b.re.test(norm)) return { ok: false, reason: b.reason };
  }
  for (const b of BANNED_EN) {
    if (b.re.test(t)) return { ok: false, reason: b.reason };
  }
  return { ok: true, reason: '' };
}
