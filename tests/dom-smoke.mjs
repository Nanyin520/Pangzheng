// DOM 冒烟测试：用极简假 document 跑一遍界面主路径。
// 目的不是测样式，而是抓住选择器写错、模板拼错、render 时抛异常这类会白屏的问题。
const nodes = new Map();
const listeners = new Map();

function makeNode(id) {
  const node = {
    id,
    value: '',
    textContent: '',
    className: '',
    innerHTML: '',
    classList: {
      _cls: new Set(),
      contains(c) { return node.className.split(/\s+/).includes(c); }
    },
    addEventListener(type, fn) {
      const key = `${id}:${type}`;
      if (!listeners.has(key)) listeners.set(key, []);
      listeners.get(key).push(fn);
    },
    setAttribute(name, value) { node.attrs = { ...(node.attrs || {}), [name]: String(value) }; },
    getAttribute(name) { return (node.attrs || {})[name]; },
    focus() {},
    scrollIntoView() {}
  };
  return node;
}

function get(id) {
  if (!nodes.has(id)) nodes.set(id, makeNode(id));
  return nodes.get(id);
}

globalThis.document = {
  querySelector(sel) {
    if (!sel.startsWith('#')) throw new Error(`只支持 id 选择器，收到 ${sel}`);
    return get(sel.slice(1));
  }
};

let fail = 0;
const ok = (cond, label, detail = '') => {
  if (!cond) { fail += 1; console.log(`FAIL ${label}${detail ? ' — ' + detail : ''}`); }
};

const fire = (id, type, ev = {}) => {
  const fns = listeners.get(`${id}:${type}`) || [];
  ok(fns.length > 0, `#${id} 应注册 ${type} 监听`, `实际 ${fns.length} 个`);
  for (const fn of fns) fn({ preventDefault() {}, ...ev });
};

await import('../src/ui/app.js');

const src = get('src');
const result = get('result');

ok(get('counter').textContent === '0 / 8000', '初始计数器', get('counter').textContent);

// 1. 空输入：应给错误提示且不出结果
fire('run', 'click');
ok(get('hint').textContent.includes('先把题目贴进来'), '空输入应提示', get('hint').textContent);
ok(result.innerHTML === '', '空输入不应渲染结果');

// 2. 点示例 → 再核验：先给出风险条目，再在默认折叠的证据表里核对原文
fire('sample', 'click');
ok(src.value.includes('做事时提不起劲'), '示例应填入标准题干', src.value.slice(0, 20));
ok(src.value.includes('关注公众号'), '示例应带一行引流广告');

fire('run', 'click');
const html = result.innerHTML;
ok(html.includes('data-v="C"'), '示例应判 C 档');
ok(html.includes('最要紧的一条'), '示例应显示风险条目提示');
ok(html.includes('你贴的这段里没有'), '示例不得归责于发布者', '');
ok(!html.includes('这份测试删了'), '示例不得出现归责措辞');
ok(html.includes('逐题证据') && html.includes('data-show-line="1"'), '应渲染证据表与本地对照开关');
ok(!html.includes('rawByLine.get') && html.includes('勾选此行，在本地显示原文'), '原文按需显示，不直接注入证据表');
ok(html.includes('未作为题目参比的文字') && html.includes('广告或引流'), '应保留未作为题目参比的文字');
ok(html.includes('AI 解读'), '应渲染 AI 卡');
ok(html.includes('可选 · 未生成'), 'AI 卡初始应为未生成状态');
ok(html.includes('id="ai-provider"') && html.includes('id="ai-key"') && html.includes('id="ai-go"'), 'AI 卡应有服务商、密钥、生成按钮');
ok(html.includes('不含你贴的任何原文'), 'AI 卡应说明出站字段不含原文');
ok(html.includes('id="ai-out" hidden'), '未生成前不应出现解读正文');
ok(!/[!！]/.test(html.replace(/<[^>]+>/g, '')), '页面文案不得出现感叹号');

// 2b. 没有填密钥就点生成：不许联网，只给提示
let netCalled = 0;
globalThis.fetch = () => { netCalled += 1; return Promise.reject(new Error('不该联网')); };
fire('ai-go', 'click');
ok(netCalled === 0, '未填密钥时不得发出请求', `实际 ${netCalled} 次`);
ok(get('ai-status').textContent.includes('还没有填写密钥'), '未填密钥应提示且不发请求', get('ai-status').textContent);
ok(get('ai-go').disabled !== true, '提示后按钮应恢复可用');

// 2c. 填了密钥并点了生成：走完整请求链路，结果只写进 AI 卡
get('ai-key').value = 'sk-test-demo';
globalThis.fetch = async () => {
  const enc = new TextEncoder();
  const parts = [
    'data: {"choices":[{"delta":{"content":"这份测试比标准版本少了两道题，"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"分层读数会因此偏移。"}}]}\n\n',
    'data: [DONE]\n\n'
  ];
  let i = 0;
  return {
    ok: true, status: 200, headers: { get: () => 'text/event-stream' },
    body: { getReader() { return { read: async () => (i < parts.length ? { value: enc.encode(parts[i++]), done: false } : { done: true }) }; } }
  };
};
fire('ai-go', 'click');
await new Promise(r => setTimeout(r, 30));
ok(get('ai-out').innerHTML.includes('这份测试比标准版本少了两道题'), 'AI 正文应写入 AI 卡', get('ai-out').innerHTML.slice(0, 60));
ok(get('ai-out').innerHTML.includes('仅供参考，不构成医疗建议'), 'AI 正文应标注生成来源与边界');
ok(get('ai-state').textContent.includes('已生成'), 'AI 卡状态应变为已生成', get('ai-state').textContent);
ok(result.innerHTML.includes('data-v="C"'), 'AI 生成不应改动规则层档位');

// 2d. 输出没通过内容检查：整段不进页面
globalThis.fetch = async () => {
  const enc = new TextEncoder();
  let done = false;
  const chunk = enc.encode('data: {"choices":[{"delta":{"content":"你患有抑郁症！"}}]}\n\n');
  return {
    ok: true, status: 200, headers: { get: () => 'text/event-stream' },
    body: { getReader() { return { read: async () => { if (done) return { done: true }; done = true; return { value: chunk, done: false }; } }; } }
  };
};
fire('ai-go', 'click');
await new Promise(r => setTimeout(r, 30));
ok(!get('ai-out').innerHTML.includes('你患有'), '未过检查的输出不得上屏', get('ai-out').innerHTML.slice(0, 40));
ok(get('ai-status').textContent.includes('未通过内容检查'), '应说明被拦下的原因', get('ai-status').textContent);


// 3. 清空
fire('clear', 'click');
ok(src.value === '' && result.innerHTML === '', '清空应复位');

// 4. 只有一句话：应判 E，且不能出现「最要紧的一条」
src.value = '网上说三分钟就能确诊抑郁，一点都不科学。';
fire('run', 'click');
ok(result.innerHTML.includes('data-v="E"'), '单句应判 E 档');
ok(!result.innerHTML.includes('最要紧的一条'), 'E 档不得出现风险条目提示');

// 5. 混合两份量表：应判 D，且分列两份
src.value = [
  '1. 做事时提不起劲或没有兴趣 完全不会 好几天 一半以上的天数 几乎每天',
  '2. 感到心情低落、沮丧或绝望 完全不会 好几天 一半以上的天数 几乎每天',
  '3. 入睡困难、睡不安稳或睡眠过多 完全不会 好几天 一半以上的天数 几乎每天',
  '4. 感觉疲倦或没有活力 完全不会 好几天 一半以上的天数 几乎每天',
  '5. 由于不安而无法静坐 完全不会 好几天 一半以上的天数 几乎每天',
  '6. 变得容易烦恼或急躁 完全不会 好几天 一半以上的天数 几乎每天',
  '7. 感到似乎将有可怕的事情发生而害怕 完全不会 好几天 一半以上的天数 几乎每天'
].join('\n');
fire('run', 'click');
const dHtml = result.innerHTML;
ok(dHtml.includes('data-v="D"'), '混合输入应判 D 档');
ok(dHtml.includes('PHQ-9') && dHtml.includes('GAD-7'), 'D 档应分列两份量表');
ok(dHtml.includes('混在一起算总分没有意义'), 'D 档应提示不可合计');

// 6. 切到英文：只换界面语言，档位、数值、证据都不动
ok(get('lang').textContent === 'EN', '中文界面下语言按钮应显示 EN', get('lang').textContent);
fire('lang', 'click');
const enHtml = result.innerHTML;
ok(get('lang').textContent === '中文', '英文界面下语言按钮应显示中文', get('lang').textContent);
ok(get('lang').getAttribute('aria-label') === 'Switch language', '语言按钮应带英文 aria-label', get('lang').getAttribute('aria-label'));
ok(enHtml.includes('data-v="D"'), '切语言不得改变档位');
ok(enHtml.includes('means nothing'), '英文界面应换成英文文案', enHtml.slice(0, 60));
ok(!enHtml.includes('混在一起算总分'), '英文界面不得残留中文文案');
ok(enHtml.includes('Chinese edition'), '英文界面应说明比对的是中文版');
ok(!/[!！]/.test(enHtml.replace(/<[^>]+>/g, '')), '英文页面文案不得出现感叹号');

// 7. 切回中文：恢复原样
fire('lang', 'click');
ok(result.innerHTML.includes('混在一起算总分没有意义'), '切回中文应恢复中文文案');

console.log(fail === 0 ? '\nDOM 冒烟：全部通过' : `\nDOM 冒烟：${fail} 条失败`);
process.exitCode = fail ? 1 : 0;
