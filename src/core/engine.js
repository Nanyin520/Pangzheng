// 引擎：把预处理、比对、规则、结果模型串起来。UI 与测试共用同一个入口。
import { SCALES } from '../data/scales.js';
import { preprocess } from './preprocess.js';
import { matchItems } from './similarity.js';
import { textNorm } from './text.js';
import * as R from './rules.js';

function compiled(scale) {
  if (!scale.normItems) scale.normItems = scale.items.map(it => textNorm(it.text));
  return scale;
}

export function analyze(text, opts = {}) {
  const pre = preprocess(text);
  const pool = (opts.scaleId ? SCALES.filter(s => s.scale_id === opts.scaleId) : SCALES).map(compiled);

  const matches = pool.map(s => matchItems(pre.lines_kept, s));
  matches.sort((a, b) => b.C - a.C); // 稳定排序：C 相同则保持量表库顺序

  const primary = matches[0];
  const scale = pool.find(s => s.scale_id === primary.scale_id);
  const mixed = matches.filter(m => m.C >= 3).length >= 2;

  const scoring = R.scanScoring(pre.rawLines, scale);
  const { flags, hints } = R.detectStructure({ primary, scale, pre, mixed, scoring });

  const validItems = pre.lines_kept.length;
  const totalLines = validItems + pre.dropped.length;
  const dropRate = totalLines ? Number((pre.dropped.length / totalLines).toFixed(4)) : 0;

  const decision = R.decide({
    validItems, C: primary.C, cov: primary.cov, rr: primary.rr, dropRate, flags,
    missingCount: primary.missing.length
  });

  const attribution = (decision.verdict === 'D' || decision.verdict === 'E')
    ? 'n/a'
    : R.attribution({ missing: primary.missing, pre, rawText: text });

  const confidence = R.confidenceOf({ cov: primary.cov, avg: primary.avg, extra: primary.extra, C: primary.C });
  const tier = R.tierOf(confidence);
  const wording = R.wordingOf(decision.verdict, confidence);

  const components = matches
    .filter(m => m.C >= 1)
    .map((m, i) => {
      const s = pool.find(x => x.scale_id === m.scale_id);
      return {
        scale_id: m.scale_id,
        version: m.version,
        display: s.display,
        role: i === 0 ? 'primary' : 'secondary',
        C: m.C,
        N: s.item_count,
        missing: m.missing,
        exact: m.M,
        paraphrase: m.P,
        cov: m.cov
      };
    });

  // 只有真的举起了降档红旗，才允许在界面上写「最要紧的一条」。
  // 否则 E 档、D 档也会挂一条「第 9 题不在这段里」，与判定自相矛盾。
  const criticalMissing = flags.includes('F_critical')
    ? primary.missing.filter(no => (scale.critical_items || []).includes(no))
    : [];

  return {
    schema: 'mk.result/1',
    version_lock: {
      scale_id: scale.scale_id,
      version: scale.version,
      display: scale.display,
      citation: scale.citation,
      cn_source: scale.cn_source
    },
    verdict: decision.verdict,
    verdict_text: R.VERDICT_TEXT[decision.verdict],
    verdict_reason: decision.reason,
    verdict_reason_key: decision.reason_key,
    evidence_level: decision.evidence_level,
    confidence,
    confidence_tier: tier,
    confidence_label: R.CONFIDENCE_LABEL[tier],
    wording,
    wording_key: R.wordingKeyOf(decision.verdict, confidence),
    attribution,
    stats: {
      N: scale.item_count,
      M: primary.M,
      P: primary.P,
      C: primary.C,
      cov: primary.cov,
      rr: primary.rr,
      avg: primary.avg,
      extra: primary.extra,
      suspect: primary.suspect.length,
      dropped: pre.dropped.length,
      lines: totalLines,
      valid_items: validItems,
      drop_rate: dropRate
    },
    missing_items: primary.missing,
    critical_missing: criticalMissing,
    flags,
    hints,
    components,
    suspect_pairs: primary.suspect.map(p => ({ line: p.line, candidate_item: p.item, sim: p.sim })),
    threshold_change: scoring.threshold_change,
    range_change: scoring.range_change,
    option_levels: { detected: pre.option_levels, standard: scale.option_levels || 4 },
    option_labels: {
      detected: pre.option_set || null,
      standard: scale.options ? scale.options.map(o => o.label) : null
    },
    phrase_hits: R.phraseHits(pre.rawLines),
    evidence: primary.matched.map(p => ({ line: p.line, item: p.item, sim: p.sim, level: p.level })),
    dropped_lines: pre.dropped.map(d => ({ line: d.line, reason: d.reason, raw: d.raw })),
    kept_lines: pre.lines_kept.map(l => ({ line: l.line, no: l.no, raw: l.raw })),
    truncated: pre.truncated
  };
}
