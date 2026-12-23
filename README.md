# 旁证 · 心理测评文字核对

[![tests](https://github.com/Nanyin520/pangzheng/actions/workflows/test.yml/badge.svg)](https://github.com/Nanyin520/pangzheng/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![No dependencies](https://img.shields.io/badge/dependencies-none-success.svg)
![Single file](https://img.shields.io/badge/build-single--file-123d39.svg)
![Network off by default](https://img.shields.io/badge/network-off%20by%20default-lightgrey.svg)

**在线试用**：https://nanyin520.github.io/pangzheng/ （判定仍在你本机完成，页面不向任何服务器发送原文）

把从社交平台复制来的一段「心理测试」贴进去，逐题和锁定的公开中文版量表比对：
**哪些题对得上、哪些题没看见、哪些题被改过**。判定只由规则给出，不上传原文，也不评价你本人。

---

## 一、界面

| 贴入原文 | 核对结果 | 英文界面 |
| --- | --- | --- |
| ![首页](docs/screenshots/01-home.png) | ![结果](docs/screenshots/02-result.png) | ![英文](docs/screenshots/03-en.png) |

左图是入口：一次只贴一份测试文字。中图是结果：档位、置信度、比对基准、最要紧的一条、逐题证据都在同一页。
截图里的例子是「PHQ-9 删掉第 9 题 + 末尾挂一行公众号广告」，判 C 档，并指出第 9 题不在这段文字里。
右图是同一份结果的英文界面：页头右上角一键切换，**只换界面语言，不换判定与数值**。

界面支持中文 / English 两套。会翻的是：页面结构、判定档位、差异清单、证据表头、AI 卡的说明与失败提示。
不会翻的是：你贴进来的原文、量表条目与选项、引用的中文版来源——核对的对象本来就是中文文本，翻掉就没法逐题对。
界面语言的选择记在本机浏览器里，下次打开沿用；原文与密钥都不受影响。

## 二、解决的问题

网上的「心理测试」大多不是原版。常见四种走样：**删题**（把 9 题删成 7 题）、**改题**（把「有没有不如死掉的念头」改成「最近心情如何」）、
**压选项**（四档变「是/否」）、**拼表**（几份量表各取几题拼成一份）。用户看到的是一个分数，却无从判断这份题还是不是那份题。

这不是个别现象。2026 年 2 月央广网、光明网、央视网集中报道过「0.99 元 3 分钟诊断抑郁症」的伪测评；
中南大学湘雅二医院肖水源在报道中指出，网传测试多为正规量表的简化版、删减严重；
沈家宏指出轻度被测成重度会加重负担、真问题被漏掉会延误；贾福军指出线上测试普遍把结果扩大化、病理化。
政策端，教育部 2025 年 10 月《进一步加强中小学生心理健康工作十条措施》要求「每名学生每学年接受心理测评一般不超过 1 次」，并建全国监测预警系统——
**量表本身是被官方认过的，被改坏的是流通环节的那份文本。**

旁证只做一件事：**把文本层面的差异摊开给人看**。

## 三、安装与运行

不需要安装，不需要联网，不需要后端。

```powershell
# 1) 直接用：下载 dist/index.html，双击用浏览器打开
# 2) 改代码后重新打包（Node 22+）
npm test          # 规则层 27 条用例 + 排版鲁棒性 + 文案层 + AI 层 + DOM 冒烟
node build.mjs    # 生成 dist/index.html（单文件，双击可用）
node serve.mjs    # 开发调试：http://localhost:8080/ui/index.html
```

零运行时依赖：`package.json` 里没有 `dependencies`，打包器就是 `build.mjs` 一百行。

**隐私**：判定全部在浏览器内存里完成，页面不发起任何网络请求，刷新即清空。
AI 解读是可选功能，必须自己填密钥、必须点「生成解读」才发出请求，且只发字段摘要（不含原文、不含题干片段、不含行号）；判定结果不受 AI 影响。

## 四、判定口径

| 档位 | 含义 | 典型触发 |
| --- | --- | --- |
| **A 一致** | 逐题对得上，结构与选项也没变 | 覆盖率 ≥ 0.95 且几乎无改写 |
| **B 改写** | 题目意思在，措辞被换过 | 存在中轻度改写，结构可核对 |
| **C 删改** | 有题缺失、被替换、选项被压缩、分界被改 | 缺题、选项级数不符、分界线或总分区间被改 |
| **D 拼接** | 内容同时对应两份及以上量表 | 混表 |
| **E 无法识别** | 对不上任何已知底本，或有效题不足 3 行 | 自编题、截图糊掉、只贴了半句 |

红旗（会降档）：风险条目缺失、选项等级数不一致、评分分界线被改、计分区间被改、量表混合。
提示项（永不改档，只如实列出）：题目顺序不同、多了无关行、疑似改写、选项等级数相同但措辞不同。

明确不做的事：

- 不判断你有没有心理问题，不判断这份测试「科不科学」「是不是骗人」——只描述文本差异
- 不提供药物、疗程、治疗建议
- 不用「造假 / 骗子」这类定性词
- 不用模型替代比对：AI 只负责把结论讲得更易懂，不改档位

如果你最近确实不太好，不必等测试结果，可以拨打 **12356**（全国心理援助热线）。

## 五、底本与字段

只对**已出版的公开中文版**负责，每个版本都锁死条目文字、选项与计分说明，并在结果页显示基准与来源。

| 量表 | 条目 | 选项 | 计分 | 来源 |
| --- | --- | --- | --- | --- |
| PHQ-9 | 9 | 4 级 0–3 | 0–27，含风险条目（第 9 题） | Kroenke et al., 2001 |
| GAD-7 | 7 | 4 级 0–3 | 0–21 | Spitzer et al., 2006 |
| WHO-5 | 5 | 6 级 5–0 | 0–25，<13 建议进一步评估 | WHO Regional Office for Europe, 1998 |
| K10 | 10 | 5 级 5–1 | 10–50，四档分界 | Kessler et al., 2002；中文版见《中国公共卫生》2008 |

新增一份量表只需改 `src/data/scales.js`：条目文字、选项（label + 分值）、计分上下限、分界标签、风险条目、来源引用。
若新量表的条目共用长前缀（如 K10 的「您是否经常」），要同时给它自己的 `thresholds`——否则组内不同条目之间就会被误配成一对，这一点在 `docs/07` 里有实测数字。

## 六、目录

```
dist/index.html      单文件产物，双击可用（由 build.mjs 生成）
src/data/scales.js   量表库：条目、选项、分界、阈值
src/core/            预处理 / 相似度 / 规则 / 结果模型 / AI 层
src/ui/              界面（原生 JS，无框架）
tests/               27 条验收用例、AI 层单测、DOM 冒烟
tools/               阈值校准与误配探针（改阈值前先跑这些）
docs/                设计稿与每一期的实现记录
```

## 七、许可与致谢

MIT，© 2026 Nanyin520，见 [LICENSE](LICENSE)。

量表条目与计分说明的著作权归原作者与出版方，本项目只按公开发表的中文版逐字录入用于文本比对，不用于诊断或商业服务。
感谢 Kessler、Kroenke、Spitzer 与 WHO 公开量表工作，以及国内公开中文版表格的整理者。

---

# Pangzheng · Text Check for Online Psychological Tests

[中文](#旁证--心理测评文字核对) · English

Paste a "psychological test" you copied from social media. Pangzheng compares it line by line against a **locked, published Chinese edition** of a standard scale,
and tells you which items match, which ones are missing, and which ones were rewritten. Judgement comes from deterministic rules only — your text never leaves the page.

## 1. What it is

Not another free scale site. A **third-party text check**: it does not score you, it does not judge whether the test is "real" or the publisher is trustworthy,
and it does not tell you anything about your mental state. It only shows the textual difference between the thing you were given and the edition it claims to be.

## 2. Screens

See the screenshots above: paste box on the left, verdict page in the middle (verdict tier, confidence, the exact edition compared against, the single item that matters most, and per-item evidence), and the same verdict in the English UI on the right.

The interface ships in Chinese and English — one button in the header, remembered locally. **Only the interface switches; the verdict, the numbers and the evidence do not.**
Interface copy is translated. The pasted text, the scale items and their options, and the cited Chinese editions stay in Chinese, because the whole comparison is about Chinese wording.

## 3. Why it exists

Circulating online tests are usually altered: items deleted, items rewritten, four-point options compressed to yes/no, or several scales spliced together.
Chinese media reported the "0.99 yuan, 3-minute depression diagnosis" wave in February 2026, and clinicians quoted in those reports noted that viral tests are mostly abridged versions of real scales.
Pangzheng does not try to fix that ecosystem. It just makes the alteration visible.

## 4. Run it

No install, no network, no backend.

```powershell
# use it: open dist/index.html in a browser
npm test          # 27 rule cases + copy layer + AI layer + DOM smoke
node build.mjs    # rebuild the single-file dist/index.html
node serve.mjs    # dev server at http://localhost:8080/ui/index.html
```

Judging happens entirely in browser memory; the page makes no network request. The optional AI explanation is BYOK — it sends only a whitelisted field summary
(no raw text, no item fragments, no line numbers) and never changes the verdict.

## 5. Verdict tiers

`A` identical · `B` paraphrase · `C` deletion or structural change (missing items, option levels, cut-off scores, score range) · `D` spliced from multiple scales · `E` unrecognized.
Red flags lower the tier; notices (item order, extra lines, suspect rewrites, option wording) never do.

## 6. Editions

PHQ-9 (Kroenke et al., 2001) · GAD-7 (Spitzer et al., 2006) · WHO-5 (WHO Regional Office for Europe, 1998) · K10 (Kessler et al., 2002; Chinese edition as published in *Chinese Journal of Public Health*, 2008).
Each edition is locked verbatim and shown on the result page together with its source.

## 7. License

MIT, © 2026 Nanyin520. Scale items remain the property of their authors and publishers; they are reproduced here verbatim solely for text comparison, not for diagnosis or commercial use.

If you are not doing well right now, you do not need a test result first — in mainland China you can call **12356**.
