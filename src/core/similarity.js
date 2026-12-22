// 相似度与配对：纯函数，不依赖 DOM，可单独测试。
import { THRESHOLDS } from '../data/scales.js';

export function levenshtein(a, b) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (!la) return lb;
  if (!lb) return la;
  let prev = new Array(lb + 1);
  let curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
    }
    const tmp = prev; prev = curr; curr = tmp;
  }
  return prev[lb];
}

export function trigrams(s) {
  if (s.length <= 3) return new Set([s]);
  const set = new Set();
  for (let i = 0; i + 3 <= s.length; i++) set.add(s.slice(i, i + 3));
  return set;
}

export function gramSim(a, b) {
  const ga = trigrams(a);
  const gb = trigrams(b);
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter += 1;
  const union = ga.size + gb.size - inter;
  return union ? inter / union : 0;
}

export function sim(a, b) {
  if (!a || !b) return 0;
  const lenRatio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
  if (lenRatio < 0.6) return 0; // 预筛：长度差太大直接判不匹配
  const sc = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  const sg = gramSim(a, b);
  return Number((0.5 * sc + 0.5 * sg).toFixed(4));
}

export function levelOf(value, th = THRESHOLDS) {
  if (value >= th.exact) return 'exact';
  if (value >= th.paraphrase) return 'paraphrase';
  if (value >= th.suspect) return 'suspect';
  return 'none';
}

/**
 * 一对一指纹比对。
 * kept: [{ line, raw, norm, no }]
 * scale: 量表对象（items[].text 为标准条目）
 *
 * 阈值可按量表覆盖：K10 的条目共用「您是否经常」这个长前缀，
 * 组内不同条目之间相似度就有 0.667（tools/probe-similarity.mjs 实测），
 * 用全局 0.45 会把 A 题配到 B 题上。量表自带 thresholds 时以它为准。
 */
export function matchItems(kept, scale) {
  const th = scale.thresholds || THRESHOLDS;
  // 指导语一类的整行公共前缀，只在这一份量表的比对里去掉，不污染全局归一化。
  const ig = scale.ignore_phrases || [];
  const trim = s => (ig.length ? ig.reduce((acc, p) => acc.split(p).join(''), s) : s);
  const std = scale.items.map(it => ({
    no: it.no,
    note: it.note || '',
    norm: null // 由调用方提供已归一化文本，避免重复依赖
  }));

  // 允许外部注入归一化结果（engine 会传入预编译的 scale.normItems）
  if (scale.normItems) {
    for (let i = 0; i < std.length; i++) std[i].norm = trim(scale.normItems[i]);
  }

  const pairs = [];
  for (const line of kept) {
    const ln = trim(line.norm);
    for (const item of std) {
      if (!item.norm) continue;
      const value = sim(ln, item.norm);
      if (value >= th.suspect) {
        pairs.push({ line: line.line, raw: line.raw, item: item.no, note: item.note, sim: value, level: levelOf(value, th) });
      }
    }
  }

  // 贪心：按相似度降序，行与条目各自只锁一次
  pairs.sort((a, b) => b.sim - a.sim);
  const usedLine = new Set();
  const usedItem = new Set();
  const exact = [];
  const paraphrase = [];
  const suspect = [];

  for (const p of pairs) {
    if (usedLine.has(p.line) || usedItem.has(p.item)) continue;
    if (p.level === 'exact' || p.level === 'paraphrase') {
      usedLine.add(p.line);
      usedItem.add(p.item);
      (p.level === 'exact' ? exact : paraphrase).push(p);
    }
  }
  // 可疑配对：行与条目都不占用正式名额，只记录「最可能对应哪一题」
  const bestSuspectByLine = new Map();
  for (const p of pairs) {
    if (p.level !== 'suspect') continue;
    const prev = bestSuspectByLine.get(p.line);
    if (!prev || p.sim > prev.sim) bestSuspectByLine.set(p.line, p);
  }
  for (const p of bestSuspectByLine.values()) suspect.push(p);
  suspect.sort((a, b) => b.sim - a.sim);

  const C = exact.length + paraphrase.length;
  const cov = scale.item_count ? C / scale.item_count : 0;
  const rr = C ? paraphrase.length / C : 0;
  const avg = C ? Number(((exact.reduce((s, p) => s + p.sim, 0) + paraphrase.reduce((s, p) => s + p.sim, 0)) / C).toFixed(3)) : 0;
  const matchedNos = new Set([...exact, ...paraphrase].map(p => p.item));
  const missing = scale.items.map(i => i.no).filter(no => !matchedNos.has(no));
  const extraLines = kept.filter(l => !usedLine.has(l.line) && !bestSuspectByLine.has(l.line));

  return {
    scale_id: scale.scale_id,
    version: scale.version,
    exact,
    paraphrase,
    suspect,
    C,
    M: exact.length,
    P: paraphrase.length,
    cov: Number(cov.toFixed(3)),
    rr: Number(rr.toFixed(3)),
    avg,
    missing,
    extra: extraLines.length,
    extraLines,
    matched: [...exact, ...paraphrase].sort((a, b) => a.line - b.line)
  };
}
