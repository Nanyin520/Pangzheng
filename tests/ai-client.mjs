// AI 接入层单测：出站字段校验、请求构造、流式拼装、失败分级。
// 全部用假 fetch，不联网，不需要真密钥。
import { sanitizeOutbound, buildRequest, explain, resolveEndpoint, LIMITS, AIError } from '../src/core/aiClient.js';

let fail = 0;
const ok = (cond, label, detail = '') => {
  if (!cond) { fail += 1; console.log(`FAIL ${label}${detail ? ' — ' + detail : ''}`); }
};
const eq = (a, b, label) => ok(a === b, label, `实际 ${JSON.stringify(a)}`);

function preview(extra = {}) {
  return {
    version_lock: { display: 'PHQ-9 中文版 @1.0', citation: 'Kroenke 2001' },
    verdict: 'C',
    evidence_level: 'E2',
    confidence_tier: '标准',
    wording: '与标准版本存在明确差异',
    attribution: 'input_truncated',
    stats: { N: 9, C: 6, cov: 0.667, rr: 0.889, extra: 4, suspect: 1, dropped: 2, M: 4, P: 2 },
    missing_items: [9, 10],
    critical_missing: [],
    flags: ['F_critical', 'F_bogus'],
    hints: ['F_extra'],
    components: [{ scale_id: 'phq9-cn', version: '1.0', C: 6, N: 9, missing: [9] }],
    threshold_change: { label: '中度', found: 8, standard: 10 },
    evidence: [
      { item: 1, level: 'exact', sim: 0.97, line: 3, raw: '做事时提不起劲' },
      { item: 2, level: 'nonsense', sim: 2, line: 4 }
    ],
    suspect_pairs: [{ candidate_item: 5, sim: 0.31, line: 7 }],
    phrase_hits: ['领取完整版', '扫码'],
    unknown_top: '不该出现',
    ...extra
  };
}

/* ---------- 1. 出站字段校验 ---------- */
{
  const { value, dropped } = sanitizeOutbound(preview());
  ok(dropped.includes('unknown_top'), '未知顶层字段应被丢弃', dropped.join(','));
  ok(dropped.includes('F_bogus') === false, '红旗列表里的未知项应被过滤但不算字段丢弃');
  eq(value.flags.length, 1, '红旗只剩白名单内的项');
  eq(value.verdict, 'C', '档位保留');
  eq(value.evidence.length, 1, '非法等级的证明条目应被丢弃');
  ok(!('line' in value.evidence[0]) && !('raw' in value.evidence[0]), '证明条目不携带行号与原文');
  ok(!('raw' in (value.suspect_pairs[0] || {})) && !('line' in (value.suspect_pairs[0] || {})), '可疑配对不携带原文与行号');
  eq(value.stats.M, undefined, '白名单外的统计字段不进入请求');
  eq(value.stats.cov, 0.667, '覆盖率保留三位小数');
  eq(value.threshold_change.found, 8, '分界数字保留');
  eq(value.phrase_hits.length, 2, '命中短语只保留类型');
}

{
  const bad = sanitizeOutbound({
    version_lock: { display: 123 }, verdict: 'Z', confidence_tier: '瞎写',
    stats: { C: -1, cov: 5 }, components: 'not-an-array', evidence: [{ item: 0, level: 'exact', sim: 1 }]
  });
  ok(bad.dropped.includes('version_lock') && bad.dropped.includes('verdict'), '类型或枚举不对时应记入丢弃');
  eq(bad.value.verdict, undefined, '非法档位不得进入请求');
  eq(bad.value.stats, undefined, '全为非法值的统计不发送');
  eq(bad.value.evidence.length, 0, '题号非法的条目丢弃');
  eq(sanitizeOutbound(null).value, null, '空结果返回 null');
}

/* ---------- 2. 请求构造 ---------- */
{
  let threw = null;
  try { buildRequest({ provider: 'deepseek', apiKey: '  ', preview: preview() }); } catch (e) { threw = e; }
  ok(threw instanceof AIError && threw.code === 'no_key', '空密钥应报 no_key');

  threw = null;
  try { buildRequest({ provider: 'custom', base: 'http://x.y', apiKey: 'k', preview: preview() }); } catch (e) { threw = e; }
  ok(threw?.code === 'bad_base', '非 https 端点应报 bad_base');

  eq(resolveEndpoint({ provider: 'deepseek' }), 'https://api.deepseek.com/chat/completions', '默认端点拼接');
  eq(resolveEndpoint({ provider: 'openrouter' }), 'https://openrouter.ai/api/v1/chat/completions', 'OpenRouter 端点拼接');
  eq(buildRequest({ provider: 'openrouter', apiKey: 'k', preview: preview() }).model, 'openai/gpt-4o-mini', 'OpenRouter 默认模型');
  eq(resolveEndpoint({ provider: 'custom', base: 'https://a.b/v1/' }), 'https://a.b/v1/chat/completions', '自定义端点去掉尾部斜杠');

  const req = buildRequest({ provider: 'deepseek', apiKey: 'sk-test', preview: preview() });
  eq(req.model, 'deepseek-chat', '默认模型名');
  ok(req.bytes > 0 && req.bytes < LIMITS.outboundBytes, '请求体在字节上限内', String(req.bytes));
  const body = JSON.parse(req.init.body);
  ok(body.stream === true, '默认走流式');
  ok(body.messages[0].content.includes('不得使用感叹号'), '系统提示词随请求发送');
  ok(!req.init.body.includes('做事时提不起劲'), '请求体不得包含用户原文');
  ok(!req.init.body.includes('"line"'), '请求体不得包含行号');
  ok(req.init.headers.Authorization === 'Bearer sk-test', '使用 Bearer 头');

  const custom = buildRequest({ provider: 'custom', base: 'https://a.b/v1', model: 'qwen-plus', apiKey: 'k', preview: preview() });
  eq(custom.model, 'qwen-plus', '自定义模型名生效');
  eq(custom.url, 'https://a.b/v1/chat/completions', '自定义 URL');
}

/* ---------- 3. 流式与失败分级 ---------- */
const sseResponse = (chunks, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => 'text/event-stream' },
  body: {
    getReader() {
      let i = 0;
      const enc = new TextEncoder();
      return {
        read: async () => (i < chunks.length ? { value: enc.encode(chunks[i++]), done: false } : { done: true })
      };
    }
  },
  text: async () => chunks.join('')
});

const base = { provider: 'deepseek', apiKey: 'sk-test', preview: preview() };

{
  const res = await explain({
    ...base,
    fetchImpl: async () => sseResponse([
      'data: {"choices":[{"delta":{"content":"这份测试少了"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"两道题，"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"影响分层。"}}]}\n\n',
      'data: [DONE]\n\n'
    ])
  });
  eq(res.text, '这份测试少了两道题，影响分层。', '流式分片应拼成完整文本');
  eq(res.model, 'deepseek-chat', '回传真实模型名');
}

{
  const res = await explain({
    ...base,
    fetchImpl: async () => ({
      ok: true, status: 200, headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ choices: [{ message: { content: '三段纯文本也可以。' } }] })
    })
  });
  eq(res.text, '三段纯文本也可以。', '非流式 JSON 响应也能取到');
}

{
  let code = null;
  try { await explain({ ...base, fetchImpl: async () => sseResponse([], 401) }); } catch (e) { code = e.code; }
  eq(code, 'bad_key', '401 应映射为 bad_key');

  code = null;
  try { await explain({ ...base, fetchImpl: async () => sseResponse([], 429) }); } catch (e) { code = e.code; }
  eq(code, 'rate_limit', '429 应映射为 rate_limit');

  code = null;
  try { await explain({ ...base, fetchImpl: async () => { throw new TypeError('failed to fetch'); } }); } catch (e) { code = e.code; }
  eq(code, 'network', '网络异常应映射为 network');

  code = null;
  try { await explain({ ...base, fetchImpl: async () => sseResponse(['data: {"choices":[{"delta":{"content":"你有抑郁症！"}}]}\n\n', 'data: [DONE]\n\n']) }); } catch (e) { code = e.code; }
  eq(code, 'blocked', '未过内容检查的输出应整段拦截');

  code = null;
  try { await explain({ ...base, fetchImpl: async () => sseResponse(['data: {"choices":[{"delta":{"content":""}}]}\n\n', 'data: [DONE]\n\n']) }); } catch (e) { code = e.code; }
  eq(code, 'empty', '空输出应报 empty');

  code = null;
  try {
    await explain({
      ...base,
      fetchImpl: async () => sseResponse([`data: {"choices":[{"delta":{"content":"${'长'.repeat(LIMITS.maxOutputChars + 10)}"}}]}\n\n`, 'data: [DONE]\n\n'])
    });
  } catch (e) { code = e.code; }
  eq(code, 'too_long', '超长输出应报 too_long');

  code = null;
  try {
    await explain({
      ...base,
      fetchImpl: async () => sseResponse([`data: {"choices":[{"delta":{"content":"${'长'.repeat(LIMITS.maxOutputChars + 10)}"}}]}\n\n`, 'data: [DONE]\n\n'])
    });
  } catch (e) { code = e.code; }
  eq(code, 'too_long', '超长输出不得截断展示');
}

{
  const ctrl = new AbortController();
  const p = explain({
    ...base,
    signal: ctrl.signal,
    fetchImpl: () => new Promise((_, reject) => {
      ctrl.signal.addEventListener('abort', () => reject(new Error('aborted')));
    })
  });
  ctrl.abort('用户取消');
  let code = null;
  try { await p; } catch (e) { code = e.code; }
  eq(code, 'aborted', '取消应报 aborted');
}

{
  const old = LIMITS.timeoutMs;
  LIMITS.timeoutMs = 20;
  let code = null;
  try {
    await explain({ ...base, fetchImpl: () => new Promise(() => {}) });
  } catch (e) { code = e.code; }
  LIMITS.timeoutMs = old;
  eq(code, 'timeout', '超时应报 timeout');
}

/* ---------- 4. 错误信息不得带密钥 ---------- */
{
  let msg = '';
  try { await explain({ ...base, apiKey: 'sk-secret-123', fetchImpl: async () => sseResponse([], 401) }); } catch (e) { msg = e.message; }
  ok(!msg.includes('sk-secret'), '错误文案不得回显密钥', msg);
}

console.log(fail === 0 ? '\nAI 接入层：全部通过' : `\nAI 接入层：${fail} 条失败`);
process.exitCode = fail ? 1 : 0;
