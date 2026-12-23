// 输入预处理：切行 → 去噪声 → 提题号 → 剥选项 → 归一化。
// 关键约束：raw 原文全程保留在内存里（用于证据定位），但不进入任何网络请求。
import { OPTION_LABELS, OPTION_SETS } from '../data/scales.js';
import { softClean, textNorm, stripOptions, splitLeadingNumber } from './text.js';

const MAX_CHARS = 8000;

const NOISE = [
  { code: 'ad', re: /关注|私信|扫码|二维码|加微信|领取|点击|转发|收藏|公众号|完整版报告|更多测试/ },
  { code: 'scoring', re: /总分|计分|评分|分界|属于.{0,8}(抑郁|焦虑)|轻度|中度|重度|中重度/ },
  { code: 'disclaimer', re: /仅供|不构成|不能替代|参考线|参考文献|免责|非诊断/ },
  { code: 'instruction', re: /请.{0,8}(根据|回想|回忆)|过去(两周|两个星期|2周)|最近(两周|两个星期)/ }
];

export const REASON_TEXT = {
  ad: '广告或引流',
  scoring: '评分说明',
  disclaimer: '免责或引用说明',
  instruction: '答题指导语',
  short: '内容过短'
};

// 指导语经常和第一题挤在同一行：「在过去两周里，您有多少时候……？1. 做事时提不起劲……」
// 整行按指导语丢掉会把第 1 题算成「没贴」，进而误判成删改。
// 这里找出句中第一个「题号 + 标点」的位置，把它之后的部分当成题目行继续处理。
// 只认标点后面紧跟的题号（「2周」「1-4 分」这类不会被当题号）。
const INLINE_ITEM_RE = /[？?。！!；;，,\s](\d{1,2})\s*[.．、)）]\s*\S/g;

export function inlineItemTail(line) {
  INLINE_ITEM_RE.lastIndex = 0;
  let m;
  while ((m = INLINE_ITEM_RE.exec(line)) !== null) {
    const start = m.index + 1;
    if (start < 4) continue;                       // 行首的题号不算「挤在一起」
    const tail = line.slice(start).trim();
    if (tail.length < 8) continue;                 // 太短的多半是评分说明里的序号
    if (!/\p{Script=Han}{2}/u.test(tail)) continue; // 题号后面得有实质文字
    return tail;
  }
  return null;
}

// 返回命中的那一套选项标签（不是级数）：级数用来比对结构，
// 标签本身用来判断「等级数相同但措辞被换掉了」。
function detectOptionSet(simp) {
  let best = null;
  for (const set of OPTION_SETS) {
    const need = set.length >= 4 ? 3 : 2;
    const hit = set.filter(lb => simp.includes(lb)).length;
    if (hit >= need && (!best || set.length > best.length)) best = set;
  }
  return best;
}

export function preprocess(text) {
  const source = String(text || '');
  const limited = source.slice(0, MAX_CHARS);
  const rawLines = limited.split(/\r?\n/).map((raw, i) => ({ line: i + 1, raw }));

  const lines_kept = [];
  const dropped = [];
  const numberedLines = [];
  const levelVotes = new Map();
  const setByLevel = new Map();

  for (const { line, raw } of rawLines) {
    if (!raw.trim()) continue;
    const simp = softClean(raw);
    // 指导语与第 1 题同一行时，切出题号之后的部分继续当题目用，不整行丢弃。
    let content = simp;

    const set = detectOptionSet(simp);
    if (set) {
      levelVotes.set(set.length, (levelVotes.get(set.length) || 0) + 1);
      if (!setByLevel.has(set.length)) setByLevel.set(set.length, set);
    }

    const noise = NOISE.find(n => n.re.test(simp));
    if (noise) {
      const tail = noise.code === 'instruction' ? inlineItemTail(simp) : null;
      if (!tail) {
        dropped.push({ line, raw, reason: noise.code });
        continue;
      }
      content = tail;
    }

    const { no, rest } = splitLeadingNumber(content);
    if (no) numberedLines.push({ line, no });

    const body = stripOptions(rest, OPTION_LABELS);
    const norm = textNorm(body);
    if (norm.length < 6) {
      dropped.push({ line, raw, reason: 'short' });
      continue;
    }
    lines_kept.push({ line, raw, simp: content, no, norm });
  }

  // 同一份文本里偶尔会有个别行写法不同，取票数最高的等级；平票时取级数高的那个。
  const option_levels = levelVotes.size
    ? [...levelVotes.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
    : null;
  // 给题号补上「这一行有没有实质内容」：同样是编号 9，
  // 「9. （略）」和「9. 有不想活的念头」在归责上是两回事。
  const keptLineSet = new Set(lines_kept.map(l => l.line));
  for (const n of numberedLines) n.hasContent = keptLineSet.has(n.line);

  return {
    raw_len: source.length,
    truncated: source.length > MAX_CHARS,
    lines_kept,
    dropped,
    numberedLines,
    option_levels,
    option_set: option_levels === null ? null : (setByLevel.get(option_levels) || null),
    rawLines: rawLines.filter(l => l.raw.trim())
  };
}
