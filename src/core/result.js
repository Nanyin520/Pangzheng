// 结果模型 → 展示块。所有句子里的数字都从字段取，模板不写死任何数字。
// 这里只产出结构化块，不产出 HTML：UI 负责样式，测试负责断言语义。
// 第二参数是界面语言：模板从 i18n 取词，判定与数值一个字都不变。
import { SCALES } from '../data/scales.js';
import { t, tn, listText, scaleDisplay, CONF_KEY, DIR_KEY } from './i18n.js';

const TIER_ORDER = ['明确', '标准', '保守'];

function scaleOf(scaleId) {
  return SCALES.find(x => x.scale_id === scaleId) || null;
}

function noteOf(scaleId, no) {
  const s = scaleOf(scaleId);
  const item = s && s.items.find(i => i.no === no);
  return item ? item.note : '';
}

function fmt(x, digits = 3) {
  return Number(x).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}

export function renderBlocks(r, lang = 'zh') {
  const L = (key, params) => t(lang, key, params);
  const blocks = [];
  const s = r.stats;
  const scale = scaleOf(r.version_lock.scale_id);
  const display = scale
    ? scaleDisplay(lang, scale)
    : r.version_lock.display;
  // 结果页标题里只取量表代号（PHQ-9 / K10），中英文都取前缀，不翻译代号本身。
  const shortName = String(r.version_lock.display || '').split(' ')[0];

  blocks.push({
    type: 'head',
    verdict: r.verdict,
    verdict_text: L(`verdict.${r.verdict}`),
    confidence: r.confidence,
    confidence_label: L(`conf.${CONF_KEY[r.confidence_tier]}`),
    wording: L(r.wording_key || `wording.${r.verdict}.standard`),
    evidence_level: r.evidence_level
  });

  blocks.push({
    type: 'basis',
    text: L('basis', {
      display,
      citation: r.version_lock.citation,
      cn_source: r.version_lock.cn_source
    })
  });

  if (r.verdict === 'E') {
    blocks.push({ type: 'empty', text: L(r.verdict_reason_key || 'reason.e_none') + L('reason.punct') });
    blocks.push({ type: 'tail', text: L('tail.e') });
    return blocks;
  }

  if (r.verdict === 'D') {
    blocks.push({
      type: 'sentence',
      text: L('d.sentence', { n: r.components.length })
    });
    blocks.push({
      type: 'components',
      items: r.components.map(c => {
        const cs = scaleOf(c.scale_id);
        return {
          title: L('d.comp.title', {
            display: cs ? scaleDisplay(lang, cs) : c.display,
            c: c.C,
            n: c.N
          }),
          role: L(c.role === 'primary' ? 'd.comp.primary' : 'd.comp.secondary'),
          detail: c.missing.length
            ? L('d.comp.missing', { list: listText(lang, c.missing) })
            : L('d.comp.all'),
          scale_id: c.scale_id
        };
      })
    });
    blocks.push({ type: 'warn', text: L('d.warn') });
    blocks.push({ type: 'tail', text: L('tail.common') });
    return blocks;
  }

  blocks.push({
    type: 'sentence',
    text: r.verdict === 'A'
      ? L('a.sentence', { lines: s.lines, c: s.C })
      : L('b.sentence', { lines: s.lines, c: s.C, m: s.M, p: s.P })
  });

  if (s.dropped > 0) {
    blocks.push({ type: 'note', text: tn(lang, 'note.dropped', s.dropped) });
  }

  if (r.critical_missing.length) {
    const no = r.critical_missing[0];
    const note = noteOf(r.version_lock.scale_id, no);
    const blame = r.attribution === 'source_omission'
      ? L('blame.source_omission', { no })
      : r.attribution === 'unrecognized'
        ? L('blame.unrecognized', { no })
        : L('blame.input_truncated', { no });
    blocks.push({
      type: 'critical',
      title: L('crit.title', { no }),
      body: L('crit.body', { scale: shortName, no, note, blame })
    });
  }

  const diffs = [];
  const otherMissing = r.missing_items.filter(no => !r.critical_missing.includes(no));
  const suspectSet = new Set(r.suspect_pairs.map(p => p.candidate_item));
  for (const no of otherMissing) {
    const note = noteOf(r.version_lock.scale_id, no);
    if (suspectSet.has(no)) {
      diffs.push({ kind: 'unrecognized', text: L('diff.unrecognized', { no }) });
    } else {
      diffs.push({
        kind: 'missing',
        text: L('diff.missing', { no, note: note ? L('diff.missing.note', { note }) : '' })
      });
    }
  }
  for (const p of r.evidence.filter(e => e.level === 'paraphrase')) {
    diffs.push({ kind: 'paraphrase', text: L('diff.paraphrase', { no: p.item, sim: fmt(p.sim) }) });
  }
  if (r.suspect_pairs.length) {
    const top = r.suspect_pairs[0];
    diffs.push({
      kind: 'suspect',
      text: L('diff.suspect', {
        n: r.suspect_pairs.length,
        item: top.candidate_item,
        sim: fmt(top.sim)
      })
    });
  }
  if (r.threshold_change) {
    const more = r.threshold_change.conflicts > 1 ? L('diff.threshold.more', { n: r.threshold_change.conflicts }) : '';
    diffs.push({
      kind: 'threshold',
      text: L('diff.threshold', {
        label: r.threshold_change.label,
        found: r.threshold_change.found,
        standard: r.threshold_change.standard,
        direction: L(DIR_KEY[r.threshold_change.direction] || 'dir.odd'),
        more
      })
    });
  }
  if (r.range_change) {
    const more = r.range_change.conflicts > 1 ? L('diff.range.more', { n: r.range_change.conflicts }) : '';
    diffs.push({
      kind: 'range',
      text: L('diff.range', {
        found: r.range_change.found_max,
        standard: r.range_change.standard_max,
        direction: L(DIR_KEY[r.range_change.direction] || 'dir.odd'),
        more
      })
    });
  }
  if (r.option_levels.detected !== null && r.option_levels.detected !== r.option_levels.standard) {
    const key = r.option_levels.detected < r.option_levels.standard ? 'diff.option.compressed' : 'diff.option.expanded';
    diffs.push({
      kind: 'option',
      text: L(key, { det: r.option_levels.detected, std: r.option_levels.standard })
    });
  }
  if (r.hints.includes('F_option_wording')) {
    const d = (r.option_labels && r.option_labels.detected) || [];
    const st = (r.option_labels && r.option_labels.standard) || [];
    diffs.push({
      kind: 'option-wording',
      text: L('diff.option_wording', { det: d.join(' / '), std: st.join(' / ') })
    });
  }
  if (s.extra > 0) {
    diffs.push({ kind: 'extra', text: tn(lang, 'diff.extra', s.extra) });
  }
  if (r.hints.includes('F_order')) {
    diffs.push({ kind: 'order', text: L('diff.order') });
  }
  if (diffs.length) blocks.push({ type: 'diffs', items: diffs });

  blocks.push({ type: 'tail', text: L('tail.common') });

  return blocks;
}

export function renderText(r, lang = 'zh') {
  const L = (key, params) => t(lang, key, params);
  return renderBlocks(r, lang).map(b => {
    if (b.type === 'head') {
      return L('text.head', {
        v: b.verdict, text: b.verdict_text, c: b.confidence,
        label: b.confidence_label, w: b.wording, l: b.evidence_level
      });
    }
    if (b.type === 'diffs') return b.items.map(i => `· ${i.text}`).join('\n');
    if (b.type === 'critical') return `${b.title}\n${b.body}`;
    if (b.type === 'components') return b.items.map(i => `${i.title}｜${i.detail}`).join('\n');
    return b.text;
  }).join('\n\n');
}

export { TIER_ORDER };
