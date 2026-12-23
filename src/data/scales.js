// 量表库：一期只锁定两个公有领域版本。
// 任何字段变动（条目文字、选项、阈值）必须升 version，旧版本不得原地修改。

export const OPTIONS_4 = [
  { label: '完全不会', score: 0 },
  { label: '好几天', score: 1 },
  { label: '一半以上的天数', score: 2 },
  { label: '几乎每天', score: 3 }
];

// 用于剥离行内选项的标签词表。长标签优先匹配。
// 含单字「是 / 否」是为了识别三级选项版本（T10）；剥离时有前缀长度与前缀结尾的双重护栏。
// 这里是「所有已知量表选项标签」的并集：剥离发生在还不知道是哪份量表的时候。
export const OPTION_LABELS = [
  '超过一半以上时间', '少于一半以上时间', '超过一半的时间', '不到一半的时间',
  '少于一半的时间', '超过一半时间', '不到一半时间', '少于一半时间',
  '一半以上的天数', '一半以上的时间', '一半以上时间', '一半的时间', '大部分时间', '小部分时间',
  '一半以上',
  '完全不会', '完全没有', '好几天', '有几天', '几乎每天', '每天都',
  '所有时间', '有些时候', '几乎没有', '全部时间', '一部分时间',
  '不清楚', '总是', '从不', '偶尔', '经常', '有时', '很少',
  '一直', '没有', '无',
  '是', '否'
];

// WHO-5 的六档选项，分值 5→0。
export const OPTIONS_WHO5 = [
  { label: '一直', score: 5 },
  { label: '大部分时间', score: 4 },
  { label: '超过一半以上时间', score: 3 },
  { label: '少于一半以上时间', score: 2 },
  { label: '小部分时间', score: 1 },
  { label: '没有', score: 0 }
];

// K10 的五档选项，分值 5→1。顺序按「所有时间」在前，
// 与《中国公共卫生》等中文文献的赋值说明一致；界面上是否逆序展示由用户文本决定。
export const OPTIONS_K10 = [
  { label: '所有时间', score: 5 },
  { label: '大部分时间', score: 4 },
  { label: '有些时候', score: 3 },
  { label: '偶尔', score: 2 },
  { label: '几乎没有', score: 1 }
];

// K10 还有一种常见的转载排法：把「所有时间 / 有些时候 / 几乎没有」写成
// 「全部时间 / 一部分时间 / 无」。等级数一样，只是措辞不同。
// 单独登记成一套，用于剥选项和「选项中「措辞被改」的提示，不另立一份量表。
export const OPTIONS_K10_ALT = [
  { label: '全部时间', score: 5 },
  { label: '大部分时间', score: 4 },
  { label: '一部分时间', score: 3 },
  { label: '偶尔', score: 2 },
  { label: '无', score: 1 }
];

export const OPTION_SETS_3 = [
  ['是', '否', '不清楚'],
  ['没有', '有时', '经常']
];

export const SCALES = [
  {
    scale_id: 'phq9',
    version: '1.0',
    name_cn: '患者健康问卷抑郁量表',
    name_en: 'PHQ-9',
    display: 'PHQ-9 中文版 v1.0',
    item_count: 9,
    license: 'public_domain',
    citation: 'Kroenke et al., 2001',
    cn_source: '公开发表中文版，录入 2026-12-20，复核 2026-12-21',
    scoring: { type: 'sum', min: 0, max: 27 },
    options: OPTIONS_4,
    option_levels: 4,
    // 标准分级区间。阈值比对按「同一分级标签的起点」逐一对照，
    // 比单纯比数字集合稳：正规的 0-4 / 5-9 / 10-14 写法不会被误判为改动。
    bands: [
      { label: '无', min: 0, max: 4 },
      { label: '轻度', min: 5, max: 9 },
      { label: '中度', min: 10, max: 14 },
      { label: '中重度', min: 15, max: 19 },
      { label: '重度', min: 20, max: 27 }
    ],
    critical_items: [9],
    items: [
      { no: 1, text: '做事时提不起劲或没有兴趣', note: '做事没兴趣、提不起劲' },
      { no: 2, text: '感到心情低落、沮丧或绝望', note: '心情低落、沮丧或绝望' },
      { no: 3, text: '入睡困难、睡不安稳或睡眠过多', note: '入睡难、睡不安稳或睡太多' },
      { no: 4, text: '感觉疲倦或没有活力', note: '疲倦、没有活力' },
      { no: 5, text: '食欲不振或吃太多', note: '不想吃或吃太多' },
      { no: 6, text: '觉得自己很糟，或觉得自己很失败，或让自己或家人失望', note: '觉得自己很糟或很失败' },
      { no: 7, text: '对事物专注有困难，例如阅读报纸或看电视时', note: '注意力难以集中' },
      { no: 8, text: '动作或说话速度缓慢到别人已经察觉，或正好相反——烦躁或坐立不安、动来动去的情况比平时更多', note: '动作变慢或烦躁坐不住' },
      { no: 9, text: '有不如死掉或用某种方式伤害自己的念头', note: '有没有不如死掉、或伤害自己的念头' }
    ]
  },
  {
    scale_id: 'gad7',
    version: '1.0',
    name_cn: '广泛性焦虑量表',
    name_en: 'GAD-7',
    display: 'GAD-7 中文版 v1.0',
    item_count: 7,
    license: 'public_domain',
    citation: 'Spitzer et al., 2006',
    cn_source: '公开发表中文版，录入 2026-12-20，复核 2026-12-21',
    scoring: { type: 'sum', min: 0, max: 21 },
    options: OPTIONS_4,
    option_levels: 4,
    bands: [
      { label: '无', min: 0, max: 4 },
      { label: '轻度', min: 5, max: 9 },
      { label: '中度', min: 10, max: 14 },
      { label: '重度', min: 15, max: 21 }
    ],
    critical_items: [],
    items: [
      { no: 1, text: '感到紧张、焦虑或急切', note: '紧张、焦虑、心里急' },
      { no: 2, text: '不能够停止或控制担忧', note: '担心停不下来' },
      { no: 3, text: '对各种各样的事情担忧过多', note: '什么都担心' },
      { no: 4, text: '很难放松下来', note: '放松不下来' },
      { no: 5, text: '由于不安而无法静坐', note: '坐不住' },
      { no: 6, text: '变得容易烦恼或急躁', note: '容易烦躁' },
      { no: 7, text: '感到似乎将有可怕的事情发生而害怕', note: '预感有可怕的事' }
    ]
  },
  {
    scale_id: 'who5',
    version: '1.0',
    name_cn: '世界卫生组织五项幸福感指数',
    name_en: 'WHO-5',
    display: 'WHO-5 中文版 v1.0',
    item_count: 5,
    license: 'free_noncommercial',
    citation: 'WHO Regional Office for Europe, 1998',
    cn_source: '公开发表中文版，条目与选项按北京市卫生健康委员会公开表格录入（2026-12-22）',
    scoring: { type: 'sum', min: 0, max: 25 },
    options: OPTIONS_WHO5,
    option_levels: 6,
    // 标准版本不按分级标签给区间（只有总分 13 与单项 0/1 的提示），
    // 因此 bands 留空：阈值比对会自然跳过，不会凭空造出分界。
    bands: [],
    critical_items: [],
    items: [
      { no: 1, text: '我感到快乐，心情舒畅', note: '快乐、心情舒畅' },
      { no: 2, text: '我感觉宁静和放松', note: '宁静、放松' },
      { no: 3, text: '我感觉充满活力，精力充沛', note: '有活力、精力充沛' },
      { no: 4, text: '我睡醒时感到清新，得到充足休息', note: '睡醒后清新、休息充分' },
      { no: 5, text: '我每天的生活充满了有趣的事情', note: '日常生活里有趣的事' }
    ]
  },
  {
    // 中文版有多个译文在流通（有的写「觉得疲倦」、有的写「感到劳累」，
    // 选项也有「全部时间 / 一部分时间 / 无」的另一种排法）。
    // 这里只锁定一份：以《中国公共卫生》2008 年威海市调查所用版本为准，逐字录入。
    scale_id: 'k10',
    version: '1.0',
    name_cn: '凯斯勒心理困扰量表',
    name_en: 'K10',
    display: 'K10 中文版 v1.0',
    item_count: 10,
    license: 'free_noncommercial',
    citation: 'Kessler et al., 2002；中文版见《中国公共卫生》2008 年第 24 卷第 8 期',
    cn_source: '公开发表中文版，条目与选项按威海市调查所用版本录入（2026-12-22）',
    scoring: { type: 'sum', min: 10, max: 50 },
    options: OPTIONS_K10,
    option_levels: 5,
    // K10 的条目都写成「您是否经常……」，组内不同条目之间相似度就有 0.667
    // （tools/probe-similarity.mjs 实测，phq 0.156 / gad 0.116 / who 0.172）。
    // 全局 0.45 的改写门槛低于这个误配上限，会把第 2 题配到第 4 题上，
    // 进而把「删了一题」掩盖成「改写」。这里按实测把门槛抬到误配上限之上：
    // 0.72 ≈ 1.08 × 0.667，仍能接住「改一两个字」的轻度改写。
    thresholds: { exact: 0.9, paraphrase: 0.78, suspect: 0.72 },
    // K10 的标准指导语是「过去 4 周内」，多数转载会把这句话直接写进每一行。
    // 它不属于任何一道题的内容，留着会让每行整体多出 5–6 个字，
    // 把「照抄原文」压成 0.61 而判成不匹配。比对前两侧一起去掉。
    ignore_phrases: ['过去4周内', '过去四周内', '过去4个星期内', '过去1个月内', '过去一个月内', '过去4周', '过去四周'],
    bands: [
      { label: '良好', min: 10, max: 15 },
      { label: '一般', min: 16, max: 21 },
      { label: '较差', min: 22, max: 29 },
      { label: '差', min: 30, max: 50 }
    ],
    critical_items: [],
    items: [
      { no: 1, text: '您是否经常无缘无故的感到劳累', note: '无缘无故感到累' },
      { no: 2, text: '您是否经常感到紧张', note: '经常紧张' },
      { no: 3, text: '您是否经常紧张的没有什么事情可以使您平静下来', note: '紧张到平静不下来' },
      { no: 4, text: '您是否经常感到无助', note: '经常感到无助' },
      { no: 5, text: '您是否经常感到休息不好且不安', note: '休息不好、心里不安' },
      { no: 6, text: '您是否经常感到坐立不安', note: '坐立不安' },
      { no: 7, text: '您是否经常感到沮丧', note: '经常沮丧' },
      { no: 8, text: '您是否经常感到任何事情都很困难', note: '觉得什么都难' },
      { no: 9, text: '您是否经常感到任何事情都不能激起您的兴趣', note: '什么都提不起兴趣' },
      { no: 10, text: '您是否经常感到没有什么价值', note: '觉得自己没价值' }
    ]
  }
];

// 选项集候选：每份量表自己的选项 + 历史三级套件。
// 预处理在还不知道是哪份量表的时候，就要判断「这一行写了几级选项」。
export const OPTION_SETS = [
  ...SCALES.map(s => (s.options || []).map(o => o.label)).filter(a => a.length),
  // 同等级数的另一种措辞（K10 的「全部时间 / 一部分时间 / 无」）也登记进来：
  // 不登记就会被当成「认不出」，整份 K10 反而判 E。
  OPTIONS_K10_ALT.map(o => o.label),
  ...OPTION_SETS_3
];

// 相似度阈值：由实测校准，不是拍脑袋。
// 实测（tools/matrix.mjs）：标准条目互相之间最大相似度 0.156（phq1 vs phq4），跨量表最大 0.136。
// 实测（tools/separable.mjs）：真实口语改写的自身相似度 0.10–0.51。
// 结论：0.75 的 paraphrase 门槛下，16 条真改写无一命中，B 档等于不存在。
// 现取 exact 0.90 / paraphrase 0.45 / suspect 0.28：
//   · 0.28 相对误配上限 0.156 有 1.8 倍余量，不会把两道不同的题配成一对；
//   · 0.45 有 2.9 倍余量，但只认「中轻度改写」，大幅口语化仍会判「认不出」——这是刻意的保守。
export const THRESHOLDS = { exact: 0.9, paraphrase: 0.45, suspect: 0.28 };

export function getScale(scaleId, version) {
  return SCALES.find(s => s.scale_id === scaleId && (!version || s.version === version)) || null;
}
