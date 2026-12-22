// 结果模型 → 展示块。所有句子里的数字都从字段取，模板不写死任何数字。
// 这里只产出结构化块，不产出 HTML：UI 负责样式，测试负责断言语义。
import { SCALES } from '../data/scales.js';

const TIER_ORDER = ['明确', '标准', '保守'];

function noteOf(scaleId, no) {
  const s = SCALES.find(x => x.scale_id === scaleId);
  const item = s && s.items.find(i => i.no === no);
  return item ? item.note : '';
}

function fmt(x, digits = 3) {
  return Number(x).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}

export function renderBlocks(r) {
  const blocks = [];
  const s = r.stats;

  blocks.push({
    type: 'head',
    verdict: r.verdict,
    verdict_text: r.verdict_text,
    confidence: r.confidence,
    confidence_label: r.confidence_label,
    wording: r.wording,
    evidence_level: r.evidence_level
  });

  blocks.push({
    type: 'basis',
    text: `本次比对基准：${r.version_lock.display}（${r.version_lock.citation}；${r.version_lock.cn_source}）。`
  });

  if (r.verdict === 'E') {
    blocks.push({ type: 'empty', text: `${r.verdict_reason}。` });
    blocks.push({
      type: 'tail',
      text: '这段文字我们没有做判断，不是判定它有问题。如果你想核对某一份具体量表，把完整题目贴进来会更准。'
    });
    return blocks;
  }

  if (r.verdict === 'D') {
    blocks.push({
      type: 'sentence',
      text: `这段内容同时对应 ${r.components.length} 份量表，不是同一份量表的不同版本。`
    });
    blocks.push({
      type: 'components',
      items: r.components.map(c => ({
        title: `${c.display}｜命中 ${c.C}/${c.N}`,
        role: c.role === 'primary' ? '命中最多' : '另一份',
        detail: c.missing.length ? `缺第 ${c.missing.join('、')} 题` : '全部对上',
        scale_id: c.scale_id
      }))
    });
    blocks.push({
      type: 'warn',
      text: '两份量表的计分方式和分界数字不同，混在一起算总分没有意义。'
    });
    blocks.push({ type: 'tail', text: '以上只描述文本差异，不涉及对你个人状态的判断。如果你最近确实不太好，不必等测试结果，可以拨打 12356。' });
    return blocks;
  }

  if (r.verdict === 'A') {
    blocks.push({
      type: 'sentence',
      text: `你贴的 ${s.lines} 行文字里，${s.C} 行与标准版本逐字一致。`
    });
  } else if (r.verdict === 'B') {
    blocks.push({
      type: 'sentence',
      text: `你贴的 ${s.lines} 行文字里，${s.C} 行能与标准版本对应：${s.M} 行逐字一致，${s.P} 行措辞被改过。`
    });
  } else {
    blocks.push({
      type: 'sentence',
      text: `你贴的 ${s.lines} 行文字里，${s.C} 行能与标准版本对应：${s.M} 行逐字一致，${s.P} 行措辞被改过。`
    });
  }

  if (s.dropped > 0) {
    blocks.push({
      type: 'note',
      text: `另有 ${s.dropped} 行是指导语、广告或评分说明，未参与比对。`
    });
  }

  if (r.critical_missing.length) {
    const no = r.critical_missing[0];
    const note = noteOf(r.version_lock.scale_id, no);
    const blame = r.attribution === 'source_omission'
      ? `这段文字里缺第 ${no} 题。`
      : r.attribution === 'unrecognized'
        ? `第 ${no} 题对不上，你贴的这段里有一段文字疑似是它，但改动太大，认不出。`
        : `你贴的这段里没有第 ${no} 题，不代表原测试没有它——如果你是从别处节选来的，建议找到完整版再看这一题。`;
    blocks.push({
      type: 'critical',
      title: `最要紧的一条：第 ${no} 题不在这段文字里。`,
      body: `标准 ${r.version_lock.display.split(' ')[0]} 的第 ${no} 题问的是「${note}」，是整份表里直接指向风险的一题。${blame}`
    });
  }

  const diffs = [];
  const otherMissing = r.missing_items.filter(no => !r.critical_missing.includes(no));
  const suspectSet = new Set(r.suspect_pairs.map(p => p.candidate_item));
  for (const no of otherMissing) {
    const note = noteOf(r.version_lock.scale_id, no);
    if (suspectSet.has(no)) {
      diffs.push({ kind: 'unrecognized', text: `第 ${no} 题对不上（有一段文字疑似是它，可能被大幅改写）` });
    } else {
      diffs.push({ kind: 'missing', text: `第 ${no} 题缺失${note ? `（问的是${note}）` : ''}` });
    }
  }
  for (const p of r.evidence.filter(e => e.level === 'paraphrase')) {
    diffs.push({ kind: 'paraphrase', text: `第 ${p.item} 题措辞被改（相似度 ${fmt(p.sim)}），意思仍在` });
  }
  if (r.suspect_pairs.length) {
    const top = r.suspect_pairs[0];
    diffs.push({
      kind: 'suspect',
      text: `${r.suspect_pairs.length} 条疑似改写，最接近第 ${top.candidate_item} 题（相似度 ${fmt(top.sim)}），未计入覆盖`
    });
  }
  if (r.threshold_change) {
    const more = r.threshold_change.conflicts > 1 ? `（文中共有 ${r.threshold_change.conflicts} 处不一致，这里列第一处）` : '';
    diffs.push({
      kind: 'threshold',
      text: `评分分界线被改动：「${r.threshold_change.label}」的起点文中写 ${r.threshold_change.found}，标准是 ${r.threshold_change.standard}（${r.threshold_change.direction}）${more}`
    });
  }
  if (r.range_change) {
    const more = r.range_change.conflicts > 1 ? `（文中共有 ${r.range_change.conflicts} 种写法，这里列第一处）` : '';
    diffs.push({
      kind: 'range',
      text: `计分区间不一致：文中总分上限 ${r.range_change.found_max}，标准是 ${r.range_change.standard_max}（${r.range_change.direction}）${more}`
    });
  }
  if (r.option_levels.detected !== null && r.option_levels.detected !== r.option_levels.standard) {    const more = r.option_levels.detected < r.option_levels.standard ? '被压缩成' : '被扩成';
    diffs.push({
      kind: 'option',
      text: `选项等级数不同：文中${more} ${r.option_levels.detected} 级，标准版本是 ${r.option_levels.standard} 级`
    });
  }
  if (r.hints.includes('F_option_wording')) {
    const d = (r.option_labels && r.option_labels.detected) || [];
    const st = (r.option_labels && r.option_labels.standard) || [];
    diffs.push({
      kind: 'option-wording',
      text: `选项措辞与标准版本不同：文中用「${d.join(' / ')}」，标准用「${st.join(' / ')}」。等级数相同，仍按题目文字逐条比对`
    });
  }
  if (s.extra > 0) {
    diffs.push({ kind: 'extra', text: `${s.extra} 行文字未对上任何标准条目` });
  }
  if (r.hints.includes('F_order')) {
    diffs.push({ kind: 'order', text: '题目顺序与标准版本不同（只影响阅读顺序，不影响是否一致）' });
  }
  if (diffs.length) blocks.push({ type: 'diffs', items: diffs });

  blocks.push({
    type: 'tail',
    text: '以上只描述文本差异，不涉及对你个人状态的判断。如果你最近确实不太好，不必等测试结果，可以拨打 12356。'
  });

  return blocks;
}

function compact(arr) {
  return arr.join('、');
}

export function renderText(r) {
  return renderBlocks(r).map(b => {
    if (b.type === 'head') return `判定 ${b.verdict}（${b.verdict_text}）｜置信度 ${b.confidence}（${b.confidence_label}）｜表述 ${b.wording}｜证据等级 ${b.evidence_level}`;
    if (b.type === 'diffs') return b.items.map(i => `· ${i.text}`).join('\n');
    if (b.type === 'critical') return `${b.title}\n${b.body}`;
    if (b.type === 'components') return b.items.map(i => `${i.title}｜${i.detail}`).join('\n');
    return b.text;
  }).join('\n\n');
}

export { TIER_ORDER };
