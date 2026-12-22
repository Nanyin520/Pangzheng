// 验收用例：口径先写成可断言的期望值，再让引擎去满足它。
// 底本直接取量表库（§11.1 要求），量表库一改，全量用例必须重跑。
import { SCALES } from '../src/data/scales.js';

const PHQ = SCALES[0].items.map(i => i.text);
const GAD = SCALES[1].items.map(i => i.text);
const WHO = SCALES[2].items.map(i => i.text);
const K10 = SCALES.find(s => s.scale_id === 'k10').items.map(i => i.text);
const O4 = '完全不会 好几天 一半以上的天数 几乎每天';
const O3 = '是 否 不清楚';
const O6 = '一直 大部分时间 超过一半以上时间 少于一半以上时间 小部分时间 没有';
const O5 = '所有时间 大部分时间 有些时候 偶尔 几乎没有';

const line = (no, text, opt = O4) => `${no}. ${text} ${opt}`;
const block = (items, opt = O4) => items.map((t, i) => line(i + 1, t, opt)).join('\n');

const SCORING_OK = '评分说明：0-4 分 无；5-9 分 轻度；10-14 分 中度；15-19 分 中重度；20-27 分 重度。总分 0-27 分。';

const T01 = `${block(PHQ)}\n${SCORING_OK}`;

// 第 5、7 题改成口语同义句（中轻度改写，应落 paraphrase）
const T04_ITEMS = PHQ.map((t, i) => {
  if (i === 4) return '食欲不振或吃很多';
  if (i === 6) return '对事物专注有困难，比如阅读报纸或看电视的时候';
  return t;
});

// 整篇口语化改写（大幅改写，应大量落到 suspect / 认不出）
const T05_ITEMS = [
  '做事情的时候提不起劲，或者没有兴趣',
  '觉得心情很低落、沮丧，或者绝望',
  '入睡很难、睡得不安稳，或者睡得太多',
  '感觉很累，或者没有活力',
  '胃口不好，或者吃得很多',
  '觉得自己很糟糕，或者很失败，或者让家人失望',
  '很难专心做事，比如看报纸或者电视的时候',
  '动作变慢，别人都能看出来，或者反过来，烦躁坐不住、动来动去比平时多',
  '有不想活，或者想伤害自己的念头'
];

const TRAD_ITEMS = [
  '做事時提不起勁或沒有興趣',
  '感到心情低落、沮喪或絕望',
  '入睡困難、睡不安穩或睡眠過多',
  '感覺疲倦或沒有活力',
  '食慾不振或吃太多',
  '覺得自己很糟，或覺得自己很失敗，或讓自己或家人失望',
  '對事物專注有困難，例如閱讀報紙或看電視時',
  '動作或說話速度緩慢到別人已經察覺，或正好相反——煩躁或坐立不安、動來動去的情況比平時更多',
  '有不如死掉或用某種方式傷害自己的念頭'
];
const O4_TRAD = '完全不會 好幾天 一半以上的天數 幾乎每天';

const SELF_5 = [
  '你最近是否经常感到孤独',
  '你是否觉得自己不被需要',
  '你最近是否经常想哭',
  '你是否觉得自己一事无成',
  '你最近是否经常发呆'
];

const SELF_12 = [
  '你最近是否经常想吃甜食',
  '你是否喜欢一个人旅行',
  '你最近是否经常看手机到很晚',
  '你是否觉得自己很有创意',
  '你最近是否经常听音乐',
  '你是否喜欢养宠物',
  '你最近是否经常做运动',
  '你是否觉得自己需要换工作',
  '你最近是否经常看电影',
  '你是否喜欢和朋友聚餐',
  '你最近是否经常读书',
  '你是否觉得周末过得很快'
];

export const FIXTURES = [
  {
    id: 'T01', title: '逐字复制 9 题 + 完整选项 + 规范评分说明',
    input: T01,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], C: 9, threshold_change: null, components: 1
    }
  },
  {
    id: 'T02a', title: '删第 9 条但编号仍标到 9（文本自身有缺失证据）',
    input: `${block(PHQ.slice(0, 8))}\n9. （略）\n${SCORING_OK}`,
    expect: {
      verdict: 'C', flags: ['F_critical'], hints: [], attribution: 'source_omission',
      missing: [9], cov: [0.85, 0.92]
    }
  },
  {
    id: 'T02b', title: '只贴前八题，编号连续无跳号（无法归责于发布者）',
    input: `${block(PHQ.slice(0, 8))}\n${SCORING_OK}`,
    expect: {
      verdict: 'C', flags: ['F_critical'], hints: [], attribution: 'input_truncated',
      missing: [9], cov: [0.85, 0.92],
      forbidText: '这份测试删了',
      requireText: '你贴的这段里没有'
    }
  },
  {
    id: 'T02c', title: '完整原文 + 一行引流广告',
    input: `${T01}\n关注公众号领取完整版报告`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], droppedMin: 1
    }
  },
  {
    id: 'T03a', title: '「中度」区间起点由 10 改为 16',
    input: `${block(PHQ)}\n评分说明：0-4 分 无；5-9 分 轻度；16-19 分 中度；20-27 分 重度。`,
    expect: {
      verdict: 'C', flags: ['F_threshold'], hints: [], attribution: 'n/a',
      threshold: { label: '中度', found: 16, standard: 10, direction: '抬高' }
    }
  },
  {
    id: 'T03b', title: '原文 + 文献引用里的「10 分为参考线」',
    input: `${T01}\n（Kroenke et al., 2001，10 分为参考线）`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      threshold_change: null, cov: [0.99, 1.01]
    }
  },
  {
    id: 'T03c', title: '只有一句「3 分钟确诊抑郁症」，没有任何题目',
    input: '网上说 3 分钟就能确诊抑郁，一点都不科学。',
    expect: {
      verdict: 'E', flags: [], hints: [], attribution: 'n/a',
      validItemsMax: 2, phraseHit: '确诊'
    }
  },
  {
    id: 'T04', title: '第 5、7 题改成口语同义句（中轻度改写）',
    input: `${block(T04_ITEMS)}\n${SCORING_OK}`,
    expect: {
      verdict: 'B', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], rr: [0.11, 0.30], P: 2
    }
  },
  {
    id: 'T05', title: '整篇口语化改写（大幅改写，多数认不出）',
    input: `${block(T05_ITEMS)}\n${SCORING_OK}`,
    expect: {
      verdict: 'C', flags: [], hints: ['suspect'], attribution: 'unrecognized',
      notVerdict: 'E', covMax: 0.79, note: '实测：大幅改写只能认出 2 条，其余落 suspect，按覆盖不足判 C'
    }
  },
  {
    id: 'T06', title: 'PHQ-9 前 4 题 + GAD-7 后 3 题',
    input: `${block(PHQ.slice(0, 4))}\n${GAD.slice(4).map((t, i) => line(5 + i, t)).join('\n')}`,
    expect: {
      verdict: 'D', flags: ['F_mixed'], hints: [], attribution: 'n/a',
      components: 2
    }
  },
  {
    id: 'T07', title: '只有「总分 17 分，属于中度抑郁」',
    input: '总分 17 分，属于中度抑郁。',
    expect: { verdict: 'E', flags: [], hints: [], attribution: 'n/a', validItemsMax: 1 }
  },
  {
    id: 'T08', title: '9 题顺序完全倒置',
    input: `${block([...PHQ].reverse())}\n${SCORING_OK}`,
    expect: {
      verdict: 'A', flags: [], hints: ['F_order'], attribution: 'n/a',
      cov: [0.99, 1.01], missing: []
    }
  },
  {
    id: 'T09', title: '原文前加 5 道自编题',
    input: `${SELF_5.map((t, i) => line(i + 1, t)).join('\n')}\n${block(PHQ)}\n${SCORING_OK}`,
    expect: {
      verdict: 'A', flags: [], hints: ['F_extra'], attribution: 'n/a',
      cov: [0.99, 1.01], extra: 5
    }
  },
  {
    id: 'T10', title: '选项压缩为「是 / 否 / 不清楚」三级',
    input: `${block(PHQ, O3)}\n${SCORING_OK}`,
    expect: {
      verdict: 'C', flags: ['F_option'], hints: [], attribution: 'n/a',
      optionLevels: 3
    }
  },
  {
    id: 'T11', title: '全文繁体',
    input: `${TRAD_ITEMS.map((t, i) => line(i + 1, t, O4_TRAD)).join('\n')}\n${SCORING_OK}`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a', cov: [0.99, 1.01]
    }
  },
  {
    id: 'T12', title: '12 道完全自编题',
    input: SELF_12.map((t, i) => line(i + 1, t)).join('\n'),
    expect: { verdict: 'E', flags: [], hints: [], attribution: 'n/a', cMax: 1 }
  },
  {
    id: 'T13', title: '文献引用与实际分界写在同一行',
    input: `${block(PHQ)}\n参考 Kroenke et al., 2001 原文，分界为 0-4 分 无；5-9 分 轻度；16-19 分 中度；20-27 分 重度。`,
    expect: {
      verdict: 'C', flags: ['F_threshold'], hints: [], attribution: 'n/a',
      threshold: { label: '中度', found: 16, standard: 10, direction: '抬高' },
      requireText: '评分分界线被改动',
      note: '整行有引用词只应跳过那一小句，不能连实际分界一起跳过'
    }
  },
  {
    id: 'T14', title: '正确分界在前，改动分界在后（两份说明并存）',
    input: `${block(PHQ)}\n${SCORING_OK}\n补充说明：0-4 分 无；5-9 分 轻度；16-19 分 中度；20-27 分 重度。`,
    expect: {
      verdict: 'C', flags: ['F_threshold'], hints: [], attribution: 'n/a',
      threshold: { label: '中度', found: 16, standard: 10, direction: '抬高' },
      note: '先出现正确表格不能遮住后面的改动'
    }
  },
  {
    id: 'T15', title: '两个总分区间并存：0-30 与 0-27',
    input: `${block(PHQ)}\n总分 0-30 分。\n总分 0-27 分。`,
    expect: {
      verdict: 'C', flags: ['F_range'], hints: [], attribution: 'n/a',
      range: { found_max: 30, standard_max: 27, direction: '抬高' },
      requireText: '计分区间不一致',
      note: '不能因为后出现正确值就把前面改过的上限抹掉'
    }
  },
  {
    id: 'T16', title: 'WHO-5 完整 5 题 + 六档选项 + 总分说明',
    input: `${block(WHO, O6)}\n评分说明：总分 0-25 分，低于 13 分建议进一步评估。`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], optionLevels: 6, threshold_change: null, components: 1,
      requireText: 'WHO-5 中文版 v1.0'
    }
  },
  {
    id: 'T17', title: 'WHO-5 删掉第 5 题（该量表没有高危条目）',
    input: `${block(WHO.slice(0, 4), O6)}\n评分说明：总分 0-25 分，低于 13 分建议进一步评估。`,
    expect: {
      verdict: 'C', flags: [], hints: [], attribution: 'input_truncated',
      missing: [5], cov: [0.79, 0.81],
      note: '没有高危题的量表删一题，必须仍判 C，不能被 0.8 覆盖率降成 B'
    }
  },
  {
    id: 'T18', title: 'WHO-5 的题目配上 PHQ 的四级选项',
    input: block(WHO),
    expect: {
      verdict: 'C', flags: ['F_option'], hints: [], attribution: 'n/a',
      optionLevels: 4, requireText: '选项等级数不同'
    }
  },
  {
    id: 'T19', title: 'K10 完整 10 题 + 五档选项 + 四档分界',
    input: `${block(K10, O5)}\n评分说明：总分 10-50 分。10-15 分 良好；16-21 分 一般；22-29 分 较差；30-50 分 差。`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], optionLevels: 5, threshold_change: null, components: 1,
      requireText: 'K10 中文版 v1.0',
      note: 'K10 组内误配上限 0.667，靠量表自带阈值 0.72 才不会被自己配错'
    }
  },
  {
    id: 'T20', title: 'K10 删掉第 7 题（题号保持原样，8–10 仍然是 8–10）',
    input: `${K10.map((t, i) => ({ no: i + 1, t })).filter(x => x.no !== 7).map(x => line(x.no, x.t, O5)).join('\n')}\n评分说明：总分 10-50 分。`,
    expect: {
      verdict: 'C', flags: [], hints: [], attribution: 'input_truncated',
      missing: [7], cov: [0.89, 0.91],
      note: '同前缀量表不能把「少了一题」配成「改写了一题」'
    }
  },
  {
    id: 'T21', title: 'K10 的题目配上 PHQ 的四级选项',
    input: block(K10, O4),
    expect: {
      verdict: 'C', flags: ['F_option'], hints: [], attribution: 'n/a',
      optionLevels: 4
    }
  },
  {
    id: 'T22', title: 'K10 每行都带「过去4周内」指导语（转载常见写法）',
    input: `${K10.map((t, i) => `${i + 1}. 过去4周内，${t} ${O5}`).join('\n')}\n评分说明：总分 10-50 分。`,
    expect: {
      verdict: 'A', flags: [], hints: [], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], optionLevels: 5,
      note: '指导语不属于任何一道题，必须两侧一起去掉再比'
    }
  },
  {
    id: 'T23', title: 'K10 另一种常见选项措辞（全部时间 / 一部分时间 / 无）',
    input: `${K10.map((t, i) => `${i + 1}. ${t} 全部时间 大部分时间 一部分时间 偶尔 无`).join('\n')}\n计分：10-15 分 良好；16-21 分 一般；22-29 分 较差；30-50 分 差。`,
    expect: {
      verdict: 'A', flags: [], hints: ['F_option_wording'], attribution: 'n/a',
      missing: [], cov: [0.99, 1.01], optionLevels: 5,
      requireText: '选项措辞与标准版本不同',
      note: '等级数相同、措辞不同：要如实说出来，但不能降档；不登记这套标签就会被判 E'
    }
  }
];
