// 文本层基础工具：全半角、繁简、归一化、选项剥离。
// 这里的函数只做「字符处理」，不做任何判定，方便单独测试。

const TRAD_SIMP_PAIRS = [
  ['時', '时'], ['沒', '没'], ['興', '兴'], ['覺', '觉'], ['喪', '丧'], ['絕', '绝'],
  ['難', '难'], ['穩', '稳'], ['過', '过'], ['慾', '欲'], ['敗', '败'], ['讓', '让'],
  ['對', '对'], ['專', '专'], ['閱', '阅'], ['讀', '读'], ['報', '报'], ['紙', '纸'],
  ['電', '电'], ['視', '视'], ['動', '动'], ['說', '说'], ['話', '话'], ['緩', '缓'],
  ['別', '别'], ['煩', '烦'], ['況', '况'], ['種', '种'], ['傷', '伤'], ['頭', '头'],
  ['會', '会'], ['幾', '几'], ['數', '数'], ['來', '来'], ['於', '于'], ['無', '无'],
  ['鬆', '松'], ['靜', '静'], ['變', '变'], ['惱', '恼'], ['將', '将'], ['發', '发'],
  ['評', '评'], ['輕', '轻'], ['總', '总'], ['與', '与'], ['個', '个'], ['這', '这'],
  ['經', '经'], ['歷', '历'], ['開', '开'], ['關', '关'], ['們', '们'], ['為', '为'],
  ['麼', '么'], ['計', '计'], ['題', '题'], ['選', '选'], ['項', '项'], ['滿', '满'],
  ['範', '范'], ['圍', '围'], ['確', '确'], ['診', '诊'], ['斷', '断'], ['醫', '医'],
  ['藥', '药'], ['療', '疗'], ['測', '测'], ['試', '试'], ['標', '标'], ['準', '准'],
  ['勁', '劲'], ['恆', '恒'], ['緣', '缘'], ['卻', '却'], ['壓', '压'], ['競', '竞'],
  ['緒', '绪'], ['慮', '虑'], ['鬱', '郁'], ['煩', '烦'], ['擾', '扰']
];

const TRAD_MAP = new Map(TRAD_SIMP_PAIRS);

export function toHalfWidth(s) {
  return String(s)
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/\u3000/g, ' ');
}

export function tradToSimp(s) {
  let out = '';
  for (const ch of String(s)) out += TRAD_MAP.get(ch) || ch;
  return out;
}

// 比对用的定稿归一化：只保留中日韩汉字、字母、数字。
// 标点、空格、装饰符号一律去掉，两侧（用户行 / 标准条目）使用同一个函数。
export function textNorm(s) {
  return tradToSimp(toHalfWidth(s))
    .toLowerCase()
    .replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, '');
}

// 只做「能看懂」级别的清洗，用于保留 raw 之外的可读版本
export function softClean(s) {
  return tradToSimp(toHalfWidth(s))
    .replace(/\s+/g, ' ')
    .trim();
}

// 选项之后到行尾常常还跟着东西：圈号（①）、分值「（0/1/2/3分）」、句点。
// 这些都属于「排版」，不是选项之外的新内容，因此也算分隔符。
// 反过来说：这里只放行数字、圈号、括号与标点，放行汉字就会把正文吃进选项。
const SEPARATOR_RE = /^[\s/|·、，,;；:：.。\-—–~()（）\[\]【】「」《》<>0-9０-９①-⑳⑴-⒇分点项]*$/;
const SEPARATOR_TAIL_RE = /[\s①-⑳⑴-⒇·、，,;；:：.。\-—–~]+$/;
const DANGLING_END_RE = /[或和与及、，,—\-–~\/]$/;

/**
 * 剥离行尾的选项块。
 * 从行尾向前吃选项标签，只吃「剩余全是分隔符」的那些，再挑最早但前缀合法的那一刀。
 * 单靠 indexOf 会在「感觉疲倦或没有活力」的「没有」处误切，所以必须反向走 + 双重护栏。
 */
export function stripOptions(text, labels) {
  const sorted = [...labels].sort((a, b) => b.length - a.length);
  const occ = [];
  for (const lb of sorted) {
    let from = 0;
    let idx;
    while ((idx = text.indexOf(lb, from)) !== -1) {
      occ.push({ lb, start: idx, end: idx + lb.length });
      from = idx + 1;
    }
  }
  if (!occ.length) return text;

  occ.sort((a, b) => a.start - b.start || b.end - a.end);
  const chosen = [];
  let last = -1;
  for (const o of occ) {
    if (o.start >= last) { chosen.push(o); last = o.end; }
  }

  const states = [];
  let cut = text.length;
  let consumed = 0;
  let maxLen = 0;
  for (let i = chosen.length - 1; i >= 0; i--) {
    const o = chosen[i];
    if (o.start === 0) break;
    if (!SEPARATOR_RE.test(text.slice(o.end, cut))) break;
    cut = o.start;
    consumed += 1;
    maxLen = Math.max(maxLen, o.lb.length);
    states.push({ cut, consumed, maxLen });
  }
  if (!states.length) return text;

  for (let i = states.length - 1; i >= 0; i--) {
    const st = states[i];
    const enough = st.consumed >= 3 || (st.consumed >= 2 && st.maxLen >= 3);
    if (!enough) continue;
    // 切下来的正文末尾常挂着一个选项前的圈号或分隔符，一并去掉
    const prefix = text.slice(0, st.cut).trim().replace(SEPARATOR_TAIL_RE, '');
    if (prefix.length < 6) continue;
    if (DANGLING_END_RE.test(prefix)) continue;
    return prefix;
  }
  return text;
}

// 行首题号提取：返回 { no, rest }
// 圈号（①②③…）在转载里既是题号也是选项序号，按码位换算成 1–20。
const CIRCLED_START = 0x2460;
export function splitLeadingNumber(line) {
  const patterns = [
    /^\s*第\s*(\d{1,2})\s*[题、.．:：)）]?\s*/,
    /^\s*[（(]\s*(\d{1,2})\s*[）)]\s*/,
    /^\s*(\d{1,2})\s*[.．、:：)）]\s*/,
    /^\s*([一二三四五六七八九十]{1,3})\s*[、.．]\s*/,
    /^\s*([①-⑳])\s*[.．、:：)）]?\s*/
  ];
  for (const re of patterns) {
    const m = line.match(re);
    if (!m) continue;
    const raw = m[1];
    let no;
    if (/^\d+$/.test(raw)) no = Number(raw);
    else if (/^[①-⑳]$/.test(raw)) no = raw.charCodeAt(0) - CIRCLED_START + 1;
    else no = '一二三四五六七八九十'.indexOf(raw) + 1 || null;
    return { no: no || null, rest: line.slice(m[0].length) };
  }
  return { no: null, rest: line };
}
