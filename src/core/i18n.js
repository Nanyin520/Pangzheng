// 界面语言层：所有给人看的文字都从这里取。
// 约定：
//  · 只翻「界面与解释」，不翻用户贴进来的原文、不翻量表条目（比对的就是中文版）；
//  · zh 一列就是原来的文案，逐字不改，规则与用例都不受影响；
//  · 句子里的数字一律用 {占位符}，模板里不写死任何数字；
//  · 缺键直接回显 key 本身，不静默吞掉，方便一眼看出漏翻。
export const LANGS = ['zh', 'en'];
export const LANG_NAME = { zh: '中文', en: 'EN' };
export const HTML_LANG = { zh: 'zh-CN', en: 'en' };

const DICT = {
  // ---------- 页头与开场 ----------
  'doc.title': { zh: '旁证 · 心理测评文字核对', en: 'Pangzheng · Text check for online psychological tests' },
  'skip': { zh: '跳到核验内容', en: 'Skip to the check' },
  'brand.aria': { zh: '旁证，返回核对入口', en: 'Pangzheng, back to the check' },
  'brand.name': { zh: '旁证', en: 'Pangzheng' },
  'header.note': { zh: '心理测评文字核对', en: 'Text check for online tests' },
  'header.how': { zh: '怎么看结论', en: 'How to read a verdict' },
  'lang.toggle': { zh: '切换语言', en: 'Switch language' },

  'hero.eyebrow': { zh: '心理测评 · 公开版核对', en: 'Psychological tests · checked against published editions' },
  'hero.h1': { zh: '先看题目，<br><em>再看分数。</em>', en: 'Read the questions<br><em>before the score.</em>' },
  'hero.lede': {
    zh: '把你在社交平台看到的心理测试贴进来。<br>逐题核对，哪些对得上，哪些没看见，讲清楚。',
    en: 'Paste a psychological test you saw on social media.<br>We compare it item by item: what lines up, what is missing.'
  },
  'notes.title': { zh: '我们从文字里找', en: 'What we look for' },
  'notes.aria': { zh: '我们核对的内容', en: 'What we check' },
  'notes.1': { zh: '题目措辞', en: 'Item wording' },
  'notes.1s': { zh: '与对应版本逐题对照', en: 'compared item by item with that edition' },
  'notes.2': { zh: '条目与结构', en: 'Items and structure' },
  'notes.2s': { zh: '看看有没有缺项与说明差异', en: 'missing items and altered scoring lines' },
  'notes.3': { zh: '差异证据', en: 'Evidence' },
  'notes.3s': { zh: '每一处结论都能回看原文', en: 'every claim points back to the source line' },
  'notes.promise': { zh: '只核对文本，不评价你。', en: 'We check the text, not you.' },

  // ---------- 输入区 ----------
  'input.title': { zh: '粘贴测试原文', en: 'Paste the test text' },
  'input.note': {
    zh: '题干、选项、评分说明都可以贴。一次只看一份测试文字。',
    en: 'Items, options and scoring lines are all fine. One test at a time.'
  },
  'input.aria': { zh: '要核对的测试题目', en: 'Test items to check' },
  'input.placeholder': {
    zh: '在这里粘贴题目……\n\n从「1. 做事时提不起劲……」这样的第一题开始。',
    en: 'Paste the items here…\n\nThe material is Chinese: the check compares Chinese wording against a published Chinese edition.'
  },
  'btn.run': { zh: '开始核验', en: 'Check it' },
  'btn.sample': { zh: '填入示例', en: 'Fill in a sample' },
  'btn.clear': { zh: '清空', en: 'Clear' },
  'privacy': { zh: '当前页面内存中核对，不保存原文', en: 'Checked in this page’s memory, nothing is saved' },
  'result.aria': { zh: '核验结果', en: 'Check result' },

  // ---------- 读法说明 ----------
  'about.eyebrow': { zh: '读懂这份结果', en: 'Reading the result' },
  'about.h2': { zh: '文字里看得到的，<br>和它不能说明的。', en: 'What the text shows,<br>and what it cannot.' },
  'about.lede': {
    zh: '核对以已出版的量表版本为基准。同一份测试的不同译本、不同修订版，题目和分界说明也可能不同。',
    en: 'The check is measured against published editions. Different translations or revisions of the same test can differ in wording and in their cut-off lines.'
  },
  'about.summary': { zh: '查看核对流程与版本', en: 'How the check works, and which editions' },
  'about.m1': {
    zh: '<b>锁定版本。</b>只对公开中文版负责。结果上会标明量表、版本和来源。',
    en: '<b>Locked editions.</b> We answer only for published Chinese editions. The result names the scale, the edition and the source.'
  },
  'about.m2': {
    zh: '<b>逐题比对。</b>比较文字接近程度，不用模型代判。改动太大就不计入命中。',
    en: '<b>Item by item.</b> We compare textual closeness; no model decides. Changes beyond the threshold are not counted as matches.'
  },
  'about.m3': {
    zh: '<b>检查结构。</b>对能识别的项目核对条目、选项、总分说明和量表混合。',
    en: '<b>Structure too.</b> For anything recognised we also check item count, options, scoring lines and whether two scales were mixed.'
  },
  'about.m4': {
    zh: '<b>保留证据。</b>本页列出行号与对应题号，方便回到原文核对。',
    en: '<b>Evidence kept.</b> Line numbers and the matching item numbers are listed, so you can go back to the source.'
  },
  'about.foot': {
    zh: '当前底本：PHQ-9 / GAD-7 / WHO-5 / K10 中文版 v1.0。字符相似度不等同于题目意思相同；判定只由规则给出，AI 解读可选，需自填密钥且点了才发。',
    en: 'Editions on file: PHQ-9 / GAD-7 / WHO-5 / K10, Chinese editions v1.0. Character similarity is not the same as identical meaning; the verdict comes from rules only. The AI explanation is optional, needs your own key, and is sent only when you press it.'
  },
  'about.boundary_label': { zh: '核对边界', en: 'Scope' },
  'about.boundary': { zh: '这段测验的文字<br>不是你本人的诊断。', en: 'The wording of this test<br>is not a diagnosis about you.' },
  'about.b1': { zh: '不判断你是否有心理问题', en: 'We do not judge whether you have a condition' },
  'about.b2': { zh: '不判断机构是否可信', en: 'We do not judge whether a publisher is trustworthy' },
  'about.b3': { zh: '不提供药物、疗程或治疗建议', en: 'We give no medication, course-of-treatment or therapy advice' },

  'footer.tagline': { zh: '把文字说清楚。', en: 'Getting the text straight.' },
  'footer.hotline.pre': { zh: '如果最近不太好，可拨打 ', en: 'If things are hard right now, call ' },
  'footer.hotline.post': { zh: '（全国心理援助热线）', en: ' (mainland China mental health hotline)' },
  'footer.fine': {
    zh: '不构成诊断 · 不替代专业评估 · 不提供持续情感互动',
    en: 'Not a diagnosis · not a substitute for professional assessment · no ongoing emotional support'
  },

  // ---------- 输入提示 ----------
  'hint.empty': { zh: '先把题目贴进来，至少三行有题干的内容。', en: 'Paste the items first — at least three lines with real question text.' },
  'hint.over': { zh: '已超过 {max} 字，可缩短后提交；只核对上限以内的内容。', en: 'Past {max} characters. Shorten it and submit again; only the first {max} characters are checked.' },
  'hint.trunc': { zh: '文本超过 {max} 字，本次只核对前 {max} 字，可分段查看其他部分。', en: 'The text is longer than {max} characters, so only the first {max} were checked. Split the rest into another pass.' },
  'hint.ok': { zh: '核验完成。先看判定，再按需展开证据。', en: 'Done. Read the verdict first, then open the evidence if you want it.' },
  'hint.e': { zh: '未找到足够的题目，可核对后重新粘贴。', en: 'Not enough items were recognised. Check the paste and try again.' },
  'hint.sample': { zh: '已填入：8 道 PHQ-9 题目和一行广告。可返回核对，或直接开始。', en: 'Filled in: 8 PHQ-9 items plus one ad line. Edit it, or run the check straight away.' },

  // ---------- 结果页骨架 ----------
  'result.mark': { zh: '自动比对', en: 'Rule-based' },
  'result.tag': { zh: '核验结果', en: 'Verdict' },
  'result.tier': { zh: '{v} 档', en: 'Tier {v}' },
  'metric.conf': { zh: '置信度', en: 'Confidence' },
  'metric.wording': { zh: '表述强度', en: 'How firmly stated' },
  'basis.label': { zh: '比对基准', en: 'Baseline' },
  'basis': {
    zh: '{display}（{citation}；{cn_source}）。',
    en: '{display} ({citation}). Items are compared with the published Chinese edition.'
  },
  'diffs.title': { zh: '差异清单', en: 'Differences' },
  'diffs.count': { zh: '{n} 条', en: '{n} items' },

  // ---------- 结果正文 ----------
  'verdict.A': { zh: '一致', en: 'Identical' },
  'verdict.B': { zh: '改写', en: 'Reworded' },
  'verdict.C': { zh: '删改', en: 'Altered' },
  'verdict.D': { zh: '拼接', en: 'Mixed' },
  'verdict.E': { zh: '无法识别', en: 'Unrecognised' },

  'tier.explicit': { zh: '明确', en: 'clear' },
  'tier.standard': { zh: '标准', en: 'standard' },
  'tier.conservative': { zh: '保守', en: 'cautious' },
  'conf.high': { zh: '高', en: 'high' },
  'conf.mid': { zh: '中', en: 'medium' },
  'conf.low': { zh: '低', en: 'low' },

  'wording.A.explicit': { zh: '与标准量表一致', en: 'matches the standard scale' },
  'wording.A.standard': { zh: '与标准量表一致', en: 'matches the standard scale' },
  'wording.A.conservative': { zh: '比对结果接近一致，建议核对原文', en: 'close to identical; check the source text' },
  'wording.B.explicit': { zh: '题目意思在，措辞被改过', en: 'meaning intact, wording changed' },
  'wording.B.standard': { zh: '存在改写', en: 'rewording present' },
  'wording.B.conservative': { zh: '疑似改写，证据有限', en: 'possible rewording, limited evidence' },
  'wording.C.explicit': { zh: '与标准版本存在差异（可逐条列出）', en: 'differs from the standard edition (listed item by item)' },
  'wording.C.standard': { zh: '存在差异', en: 'differs from the standard edition' },
  'wording.C.conservative': { zh: '疑似存在差异，本次证据不足以定论', en: 'possible differences; evidence not enough to conclude' },
  'wording.D.explicit': { zh: '混了不止一个量表', en: 'mixes more than one scale' },
  'wording.D.standard': { zh: '疑似拼接', en: 'possible mix of scales' },
  'wording.D.conservative': { zh: '疑似拼接', en: 'possible mix of scales' },
  'wording.E.explicit': { zh: '未能识别，不作判断', en: 'not recognised, no verdict given' },
  'wording.E.standard': { zh: '未能识别，不作判断', en: 'not recognised, no verdict given' },
  'wording.E.conservative': { zh: '未能识别，不作判断', en: 'not recognised, no verdict given' },

  'reason.e_few': { zh: '有效题目少于 3 行，没法比对', en: 'fewer than 3 usable items, so there is nothing to compare' },
  'reason.e_none': { zh: '没对上任何已知量表，不代表它有问题，只代表我们比对不上', en: 'nothing matched a known scale, which means we could not compare it, not that it is wrong' },
  'reason.e_one': { zh: '只对上 1 道题，单条不足以锁定量表', en: 'only one item matched, too little to lock a scale' },
  'reason.d_mixed': { zh: '内容同时对应两份量表', en: 'the text matches two scales at once' },
  'reason.c_narrow': { zh: '可比对的部分不足，按保守下限判 C', en: 'too little was comparable, so the cautious floor is applied' },
  'reason.c_critical': { zh: '风险条目缺失', en: 'the risk item is missing' },
  'reason.c_option': { zh: '选项等级数不一致', en: 'option levels differ' },
  'reason.c_threshold': { zh: '评分分界线被改动', en: 'a cut-off line was changed' },
  'reason.c_range': { zh: '计分区间不一致', en: 'the score range differs' },
  'reason.c_missing': { zh: '有题目缺失', en: 'items are missing' },
  'reason.c_cov_half': { zh: '覆盖不足一半', en: 'less than half the items matched' },
  'reason.c_cov_low': { zh: '覆盖不足八成', en: 'fewer than eight in ten items matched' },
  'reason.c_rr': { zh: '改写比例过高', en: 'too many items were reworded' },
  'reason.a_exact': { zh: '逐字一致', en: 'word for word' },
  'reason.b_para': { zh: '存在改写', en: 'rewording present' },
  'reason.b_slight': { zh: '少量改写', en: 'a little rewording' },

  'tail.e': {
    zh: '这段文字我们没有做判断，不是判定它有问题。如果你想核对某一份具体量表，把完整题目贴进来会更准。',
    en: 'We are not judging this text, and we are not saying something is wrong with it. If you want to check a specific scale, paste the full item list and the comparison gets sharper.'
  },
  'd.sentence': {
    zh: '这段内容同时对应 {n} 份量表，不是同一份量表的不同版本。',
    en: 'This text matches {n} different scales at once, so it is not a variant of a single scale.'
  },
  'd.comp.title': { zh: '{display}｜命中 {c}/{n}', en: '{display} · matched {c}/{n}' },
  'd.comp.primary': { zh: '命中最多', en: 'most matches' },
  'd.comp.secondary': { zh: '另一份', en: 'second scale' },
  'd.comp.missing': { zh: '缺第 {list} 题', en: 'missing item {list}' },
  'd.comp.all': { zh: '全部对上', en: 'all items matched' },
  'comps.note': {
    zh: '以下按标准量表分开计数。每一份的命中情况都与各自的版本核对。',
    en: 'Each scale is counted separately, and each is compared against its own edition.'
  },
  'd.warn': {
    zh: '两份量表的计分方式和分界数字不同，混在一起算总分没有意义。',
    en: 'The two scales score differently and use different cut-offs, so adding their scores together means nothing.'
  },
  'tail.common': {
    zh: '以上只描述文本差异，不涉及对你个人状态的判断。如果你最近确实不太好，不必等测试结果，可以拨打 12356。',
    en: 'Everything above describes differences in the text. It says nothing about your own state. If things are genuinely hard right now, you do not need a test result first: in mainland China you can call 12356.'
  },
  'a.sentence': {
    zh: '你贴的 {lines} 行文字里，{c} 行与标准版本逐字一致。',
    en: 'Of the {lines} lines you pasted, {c} match the standard edition word for word.'
  },
  'b.sentence': {
    zh: '你贴的 {lines} 行文字里，{c} 行能与标准版本对应：{m} 行逐字一致，{p} 行措辞被改过。',
    en: 'Of the {lines} lines you pasted, {c} line up with the standard edition: {m} word for word, {p} with changed wording.'
  },
  'note.dropped': { zh: '另有 {n} 行是指导语、广告或评分说明，未参与比对。', en: 'Another {n} lines are instructions, ads or scoring notes and were not compared.' },
  'note.dropped.one': { zh: '另有 1 行是指导语、广告或评分说明，未参与比对。', en: 'Another line is an instruction, ad or scoring note and was not compared.' },
  'crit.title': { zh: '最要紧的一条：第 {no} 题不在这段文字里。', en: 'The one that matters most: item {no} is not in this text.' },
  'crit.body': {
    zh: '标准 {scale} 的第 {no} 题问的是「{note}」，是整份表里直接指向风险的一题。{blame}',
    en: 'Item {no} of {scale} asks about “{note}”. It is the item that points directly at risk. {blame}'
  },
  'blame.source_omission': { zh: '这段文字里缺第 {no} 题。', en: 'This text is missing item {no}.' },
  'blame.unrecognized': {
    zh: '第 {no} 题对不上，你贴的这段里有一段文字疑似是它，但改动太大，认不出。',
    en: 'Item {no} did not match: one line looks like it, but it was rewritten too far to identify.'
  },
  'blame.input_truncated': {
    zh: '你贴的这段里没有第 {no} 题，不代表原测试没有它——如果你是从别处节选来的，建议找到完整版再看这一题。',
    en: 'Item {no} is not in the part you pasted, which does not mean the original test lacks it. If you copied an excerpt, find the full version before reading anything into this item.'
  },
  'diff.unrecognized': { zh: '第 {no} 题对不上（有一段文字疑似是它，可能被大幅改写）', en: 'Item {no} did not match (one line looks like it, possibly heavily rewritten)' },
  'diff.missing': { zh: '第 {no} 题缺失{note}', en: 'Item {no} missing{note}' },
  'diff.missing.note': { zh: '（问的是{note}）', en: ' (asks about {note})' },
  'diff.paraphrase': { zh: '第 {no} 题措辞被改（相似度 {sim}），意思仍在', en: 'Item {no} reworded (similarity {sim}), meaning still there' },
  'diff.suspect': { zh: '{n} 条疑似改写，最接近第 {item} 题（相似度 {sim}），未计入覆盖', en: '{n} possible rewrites, closest to item {item} (similarity {sim}); not counted as matched' },
  'diff.threshold': {
    zh: '评分分界线被改动：「{label}」的起点文中写 {found}，标准是 {standard}（{direction}）{more}',
    en: 'Cut-off changed: the text starts “{label}” at {found}, the standard is {standard} ({direction}){more}'
  },
  'diff.threshold.more': { zh: '（文中共有 {n} 处不一致，这里列第一处）', en: ' (the text has {n} inconsistent points; the first is shown)' },
  'diff.range': {
    zh: '计分区间不一致：文中总分上限 {found}，标准是 {standard}（{direction}）{more}',
    en: 'Score range differs: the text caps the total at {found}, the standard is {standard} ({direction}){more}'
  },
  'diff.range.more': { zh: '（文中共有 {n} 种写法，这里列第一处）', en: ' (the text uses {n} different versions; the first is shown)' },
  'diff.option.compressed': {
    zh: '选项等级数不同：文中被压缩成 {det} 级，标准版本是 {std} 级',
    en: 'Option levels differ: the text compresses them to {det}, the standard edition has {std}'
  },
  'diff.option.expanded': {
    zh: '选项等级数不同：文中被扩成 {det} 级，标准版本是 {std} 级',
    en: 'Option levels differ: the text expands them to {det}, the standard edition has {std}'
  },
  'diff.option_wording': {
    zh: '选项措辞与标准版本不同：文中用「{det}」，标准用「{std}」。等级数相同，仍按题目文字逐条比对',
    en: 'Option wording differs: the text uses “{det}”, the standard uses “{std}”. The number of levels is the same, so items are still compared line by line.'
  },
  'diff.extra': { zh: '{n} 行文字未对上任何标准条目', en: '{n} lines did not match any standard item' },
  'diff.extra.one': { zh: '1 行文字未对上任何标准条目', en: 'One line did not match any standard item' },
  'diff.order': { zh: '题目顺序与标准版本不同（只影响阅读顺序，不影响是否一致）', en: 'Item order differs from the standard edition (affects reading order only, not whether items match)' },
  'dir.up': { zh: '抬高', en: 'raised' },
  'dir.down': { zh: '降低', en: 'lowered' },
  'dir.odd': { zh: '区间异常', en: 'range anomaly' },
  'text.head': {
    zh: '判定 {v}（{text}）｜置信度 {c}（{label}）｜表述 {w}｜证据等级 {l}',
    en: 'Verdict {v} ({text}) | confidence {c} ({label}) | wording {w} | evidence {l}'
  },
  'scale.display': { zh: '{display}', en: '{name} (Chinese edition v{version})' },
  'list.sep': { zh: '、', en: ', ' },

  // ---------- 证据表 ----------
  'level.exact': { zh: '逐字相同', en: 'word for word' },
  'level.paraphrase': { zh: '措辞不同', en: 'wording differs' },
  'level.suspect': { zh: '可疑配对', en: 'possible pair' },
  'ev.summary': { zh: '逐题证据 <small>{n} 条 · 可对照输入</small>', en: 'Item-by-item evidence <small>{n} · tick a line to show it</small>' },
  'ev.note': {
    zh: '相似度范围是 0–1，数值越高表示措辞越接近。勾选行号后在此显示原文，方便你对照。',
    en: 'Similarity runs from 0 to 1; higher means closer wording. Tick a line number to show that line here and compare it yourself.'
  },
  'ev.note.suspect': {
    zh: '相似度范围是 0–1，数值越高表示措辞越接近。可疑配对只是最接近的候选题，不计入命中或改写。勾选行号后在此显示原文，方便你对照。',
    en: 'Similarity runs from 0 to 1; higher means closer wording. A possible pair is only the nearest candidate item and counts neither as matched nor as reworded. Tick a line number to show that line here.'
  },
  'ev.th.view': { zh: '查看行', en: 'Line' },
  'ev.th.sim': { zh: '相似度', en: 'Similarity' },
  'ev.th.level': { zh: '文字关系', en: 'Relation' },
  'ev.th.item': { zh: '基准题号', en: 'Standard item' },
  'ev.th.raw': { zh: '输入的对应原文', en: 'Your line' },
  'ev.aria': { zh: '对照第 {line} 行原文', en: 'Show line {line}' },
  'ev.item': { zh: '第 {n} 题', en: 'Item {n}' },
  'ev.raw.placeholder': { zh: '勾选此行，在本地显示原文', en: 'Tick this line to show it here' },
  'drop.summary': { zh: '未作为题目参比的文字 <small>{n} 行 · 可核对</small>', en: 'Text not used as items <small>{n} lines · checkable</small>' },
  'drop.summary.one': { zh: '未作为题目参比的文字 <small>1 行 · 可核对</small>', en: 'Text not used as items <small>1 line · checkable</small>' },
  'drop.note': {
    zh: '以下内容按类别暂存，未参与指纹比对。某些评分说明仍可能用于检查分界数字。',
    en: 'These lines are kept by category and were not fingerprinted. Some scoring lines are still used to check cut-off numbers.'
  },
  'drop.group': { zh: '{reason} · {n} 行', en: '{reason} · {n} lines' },
  'drop.group.one': { zh: '{reason} · 1 行', en: '{reason} · 1 line' },
  'drop.role': { zh: '未作为题目比对', en: 'not compared as items' },
  'drop.line': { zh: '第 {line} 行：{text}', en: 'Line {line}: {text}' },
  'reason.ad': { zh: '广告或引流', en: 'ad or link bait' },
  'reason.scoring': { zh: '评分说明', en: 'scoring note' },
  'reason.disclaimer': { zh: '免责或引用说明', en: 'disclaimer or citation' },
  'reason.instruction': { zh: '答题指导语', en: 'instructions' },
  'reason.short': { zh: '内容过短', en: 'too short' },
  'reason.punct': { zh: '。', en: '.' },

  // ---------- 统计条 ----------
  'stats.N': { zh: '基础计分题', en: 'Items in scale' },
  'stats.C': { zh: '计入命中', en: 'Matched' },
  'stats.M': { zh: '逐字相同', en: 'Word for word' },
  'stats.P': { zh: '措辞不同', en: 'Reworded' },
  'stats.extra': { zh: '未匹配行', en: 'Unmatched lines' },
  'stats.suspect': { zh: '可疑配对', en: 'Possible pairs' },
  'stats.dropped': { zh: '未作为题目参比', en: 'Not used as items' },
  'stats.cov': { zh: '覆盖率', en: 'Coverage' },

  // ---------- 结果页脚 ----------
  'res.bottom': {
    zh: '只核对这份材料与基准的文字差异，不代表对你个人状态的判断。<br>如果最近确实不太好，拨打 <a href="tel:12356">12356</a> 或联系身边的支持。',
    en: 'This only compares the wording of this material with the baseline; it says nothing about your own state.<br>If things are genuinely hard right now, call <a href="tel:12356">12356</a> (mainland China) or reach someone near you.'
  },
  'res.bottom.mark': { zh: '文本核对 · 点选看证据', en: 'Text check · tick a line for evidence' },

  // ---------- AI 卡 ----------
  'ai.summary': { zh: 'AI 解读 · 仅供参考', en: 'AI explanation · for reference only' },
  'ai.state.idle': { zh: '可选 · 未生成', en: 'optional · not generated' },
  'ai.state.sending': { zh: '请求中', en: 'requesting' },
  'ai.state.ok': { zh: '已生成 · 仅供参考', en: 'generated · reference only' },
  'ai.state.cancel': { zh: '已取消', en: 'cancelled' },
  'ai.state.warn': { zh: '未生成', en: 'not generated' },
  'ai.intro': {
    zh: '只有你点「生成解读」才会发出请求。发出去的只有下面这份字段摘要：不含你贴的任何原文，不含题干片段，也不含行号。判定由上面的规则决定，AI 不会改动档位。',
    en: 'Nothing is sent until you press “Generate explanation”. Only the field summary below goes out: no pasted text, no item fragments, no line numbers. The verdict comes from the rules above; the AI cannot change it.'
  },
  'ai.provider': { zh: '服务商', en: 'Provider' },
  'ai.provider.custom': { zh: '自定义 OpenAI 兼容端点', en: 'Custom OpenAI-compatible endpoint' },
  'ai.base': { zh: '端点地址', en: 'Endpoint' },
  'ai.model': { zh: '模型名', en: 'Model' },
  'ai.key': { zh: 'API Key', en: 'API key' },
  'ai.key.ph.saved': { zh: '本机已保存一个密钥，留空就用它', en: 'a key is saved on this machine; leave blank to use it' },
  'ai.key.note.saved': { zh: '本页内存里再填一个，会先于本机保存的那个使用。', en: 'A key typed here is used before the one saved on this machine.' },
  'ai.key.note.fresh': { zh: '默认只在当前页面内存里使用，刷新即失效。', en: 'By default it lives in this page’s memory only and is gone on refresh.' },
  'ai.remember': { zh: '记住密钥', en: 'Remember the key' },
  'ai.remember.note': {
    zh: '勾选后会存在本机浏览器，下次不用再填。这是纯静态页面，密钥保存在你本机，不是服务端托管；公用电脑不要勾。',
    en: 'Ticked, it is stored in this browser so you need not retype it. This is a static page: the key stays on your machine, never on a server. Do not tick it on a shared computer.'
  },
  'ai.go': { zh: '生成解读', en: 'Generate explanation' },
  'ai.go.sending': { zh: '生成中…', en: 'Generating…' },
  'ai.cancel': { zh: '取消', en: 'Cancel' },
  'ai.forget': { zh: '清除本机密钥', en: 'Delete saved key' },
  'ai.payload': { zh: '查看可出站字段', en: 'Show the outbound fields' },
  'ai.credit': {
    zh: '本段由 {model} 于 {when} 生成，仅供参考，不构成医疗建议。判定与证据由规则层给出，未参与本次生成。',
    en: 'Written by {model} at {when}. Reference only, not medical advice. The verdict and evidence come from the rule layer and played no part in this generation.'
  },
  'ai.status.need_result': { zh: '先完成一次核验，再生成解读。', en: 'Run a check first, then generate an explanation.' },
  'ai.status.no_key': { zh: '还没有填写密钥，所以没有发出任何请求。上面的核验结果不受影响。', en: 'No key was filled in, so nothing was sent. The verdict above is unaffected.' },
  'ai.status.sending': { zh: '正在请求 {provider}…', en: 'Requesting {provider}…' },
  'ai.status.progress': { zh: '正在接收… 已收到 {n} 字。', en: 'Receiving… {n} characters so far.' },
  'ai.status.done': { zh: '已生成 · {model} · {n} 字。判定未改变。', en: 'Generated by {model} · {n} characters. The verdict is unchanged.' },
  'ai.status.cancel': { zh: '已取消，上面的核验结果不受影响。', en: 'Cancelled. The verdict above is unaffected.' },
  'ai.status.fail': { zh: '{msg} 上面的核验结果不受影响。', en: '{msg} The verdict above is unaffected.' },
  'ai.remember.off': { zh: '已关闭记住，本机保存的密钥已清除。', en: 'Remembering is off and the saved key was deleted.' },
  'ai.remember.on': { zh: '已记住，密钥存在本机浏览器，可随时清除。', en: 'Saved in this browser; you can delete it any time.' },
  'ai.remember.empty': { zh: '勾选了记住，但输入框还是空的，所以没有存任何东西。', en: 'Remembering is ticked, but the field is empty, so nothing was stored.' },
  'ai.forgot': { zh: '本机保存的密钥已清除。', en: 'The saved key was deleted.' },
  'ai.cors.ok': { zh: '已实测允许浏览器直连', en: 'verified to allow direct browser calls' },
  'ai.cors.custom': { zh: '能否直连取决于该端点的跨域设置', en: 'direct calls depend on that endpoint’s CORS settings' },
  'ai.keyhint.custom': { zh: '按你的服务商要求', en: 'as your provider requires' },

  // AI 失败分级：按错误码取文案，不回显服务商原文
  'err.bad_base': { zh: '端点地址还没有填写，或者不是 https 开头的完整地址。', en: 'The endpoint is missing, or it is not a full https address.' },
  'err.no_key': { zh: '还没有填写密钥。', en: 'No key was filled in.' },
  'err.payload_bad': { zh: '结果字段没有通过校验，已停止发送。', en: 'The result fields failed validation, so nothing was sent.' },
  'err.payload_too_large': { zh: '要发送的字段超出上限，已停止发送。', en: 'The outbound fields were over the limit, so nothing was sent.' },
  'err.bad_request': { zh: '服务商认为请求格式不对，已停止。', en: 'The provider rejected the request format.' },
  'err.bad_key': { zh: '密钥无效或没有这个模型的权限。', en: 'The key is invalid or lacks access to this model.' },
  'err.bad_model': { zh: '端点或模型名不存在，请检查填写。', en: 'The endpoint or model name does not exist; check what you typed.' },
  'err.rate_limit': { zh: '请求太频繁或额度用尽，稍后再试。', en: 'Rate limited or out of quota; try again later.' },
  'err.server': { zh: '服务商暂时出错，稍后再试。', en: 'The provider had a temporary error; try again later.' },
  'err.http': { zh: '服务商返回了异常状态，已停止。', en: 'The provider returned an unexpected status, so the request stopped.' },
  'err.network': { zh: '网络没有连通，已停止请求。', en: 'The network did not connect, so the request stopped.' },
  'err.timeout': { zh: '等待超时，已停止。', en: 'Timed out, so the request stopped.' },
  'err.aborted': { zh: '已取消。', en: 'Cancelled.' },
  'err.too_long': { zh: '返回内容超出上限，已停止并整段隐藏。', en: 'The reply was over the limit, so it was stopped and hidden entirely.' },
  'err.empty': { zh: '模型没有返回内容。', en: 'The model returned nothing.' },
  'err.blocked': { zh: '解读未通过内容检查，已整段隐藏。', en: 'The explanation failed the content check and was hidden entirely.' },
  'err.unknown': { zh: '请求没有完成。', en: 'The request did not finish.' }
};

/** 取一条文案；params 里的值只做字符串替换，不解析 HTML。 */
export function t(lang, key, params) {
  const entry = DICT[key];
  if (!entry) return key;
  let out = entry[lang] ?? entry.zh;
  if (params) {
    for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

/** 绑定一种语言，返回只用 key 的取词函数。 */
export const forLang = lang => (key, params) => t(lang, key, params);

/**
 * 单复数取词：有 xxx.one 就用它，否则回落到 xxx。
 * 中文两列写法一样，只有英文需要区分，所以宁可多一条键，也不在模板里拼 s。
 */
export function tn(lang, key, n, params = {}) {
  const single = `${key}.one`;
  const k = Number(n) === 1 && (single in DICT) ? single : key;
  return t(lang, k, { n, ...params });
}

/** 数值列表按语言连接：中文用「、」，英文用「, 」。 */
export function listText(lang, arr) {
  return (arr || []).join(t(lang, 'list.sep'));
}

/** 量表名在该语言下的写法；条目文字永远是中文版，这里只说清楚是哪一版。 */
export function scaleDisplay(lang, scale) {
  if (!scale) return '';
  if (lang === 'zh') return scale.display;
  return t(lang, 'scale.display', { name: scale.name_en || scale.display, version: scale.version });
}

export const TIER_KEY = { '明确': 'explicit', '标准': 'standard', '保守': 'conservative' };
export const CONF_KEY = { '明确': 'high', '标准': 'mid', '保守': 'low' };
export const DIR_KEY = { '抬高': 'dir.up', '降低': 'dir.down', '区间异常': 'dir.odd' };

export const hasKey = key => key in DICT;
export const allKeys = () => Object.keys(DICT);
