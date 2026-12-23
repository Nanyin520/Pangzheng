// AI 解释层：出站字段校验、请求构造、流式接收、失败分级。
// 契约（docs/03 决策三）：
//  · 用户点了才发，不自动调用；AI 只改 AI 卡，不改规则层结果。
//  · 出站字段逐项做类型/枚举/范围校验，未知字段直接丢弃。
//  · 流式只负责传输：先在本地攒完，通过内容检查后才整段展示，不先上屏再删。
//  · 错误信息里不出现密钥，也不出现用户原文。
import { SYSTEM_PROMPT, systemPrompt, checkOutput } from './aiPayload.js';

export const PROVIDERS = {
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    base: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    keyHint: 'sk-…',
    cors: '已实测允许浏览器直连'
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    base: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    keyHint: 'sk-or-…',
    cors: '已实测允许浏览器直连'
  },
  custom: {
    id: 'custom',
    label: '自定义 OpenAI 兼容端点',
    base: '',
    model: '',
    keyHint: '按你的服务商要求',
    cors: '能否直连取决于该端点的跨域设置'
  }
};

export const LIMITS = {
  outboundBytes: 6000,
  timeoutMs: 60000,
  maxOutputChars: 2000,
  maxSseBytes: 400000
};

const ENUMS = {
  verdict: ['A', 'B', 'C', 'D', 'E'],
  evidence_level: ['E1', 'E2', 'E3'],
  confidence_tier: ['明确', '标准', '保守'],
  attribution: ['n/a', 'source_omission', 'input_truncated', 'unrecognized', 'unknown'],
  level: ['exact', 'paraphrase', 'suspect']
};

const FLAG_ENUM = ['F_critical', 'F_option', 'F_threshold', 'F_range', 'F_mixed'];
const HINT_ENUM = ['F_order', 'F_extra', 'suspect'];

export class AIError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AIError';
    this.code = code;
  }
}

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null);
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const enumOf = (v, list) => (list.includes(v) ? v : null);
const intList = (v, max) => (Array.isArray(v) ? v.filter(n => int(n, 1, max) !== null).slice(0, max) : []);
const enumList = (v, list) => (Array.isArray(v) ? [...new Set(v.filter(x => list.includes(x)))] : []);

/**
 * 逐字段校验后的出站对象。任何不认识的键、类型不对的值，一律不进请求。
 * 返回 dropped，让界面能如实显示「丢弃了哪些字段」，而不是悄悄改数据。
 */
export function sanitizeOutbound(p) {
  const dropped = [];
  const out = {};
  if (!p || typeof p !== 'object') return { value: null, dropped: ['*'] };

  const vl = p.version_lock;
  if (vl && str(vl.display, 80)) {
    out.version_lock = { display: str(vl.display, 80), citation: str(vl.citation, 80) || '' };
  } else dropped.push('version_lock');

  const pickEnum = (key) => {
    const v = enumOf(p[key], ENUMS[key]);
    if (v === null) dropped.push(key); else out[key] = v;
  };
  pickEnum('verdict');
  pickEnum('evidence_level');
  pickEnum('confidence_tier');

  const wording = str(p.wording, 40);
  if (wording) out.wording = wording; else dropped.push('wording');

  const attribution = enumOf(p.attribution, ENUMS.attribution);
  if (attribution) out.attribution = attribution; else dropped.push('attribution');

  const s = p.stats || {};
  const stats = {};
  for (const [k, span] of Object.entries({ N: [0, 40], C: [0, 40], extra: [0, 400], suspect: [0, 400], dropped: [0, 400] })) {
    const v = int(s[k], span[0], span[1]);
    if (v !== null) stats[k] = v;
  }
  for (const k of ['cov', 'rr']) {
    const v = num(s[k], 0, 1);
    if (v !== null) stats[k] = Math.round(v * 1000) / 1000;
  }
  if (Object.keys(stats).length) out.stats = stats; else dropped.push('stats');

  const N = int(s.N, 0, 40) || 9;
  out.missing_items = intList(p.missing_items, N);
  out.critical_missing = intList(p.critical_missing, N);

  const flags = enumList(p.flags, FLAG_ENUM);
  if (flags.length) out.flags = flags;
  const hints = enumList(p.hints, HINT_ENUM);
  if (hints.length) out.hints = hints;

  const comps = Array.isArray(p.components) ? p.components.slice(0, 4) : [];
  if (comps.length) {
    out.components = comps.map(c => ({
      scale_id: str(c.scale_id, 16),
      version: str(c.version, 8),
      C: int(c.C, 0, 40),
      N: int(c.N, 0, 40),
      missing: intList(c.missing, int(c.N, 0, 40) || 40)
    })).filter(c => c.scale_id && c.version);
  }

  const tc = p.threshold_change;
  if (tc && int(tc.found, 0, 200) !== null) {
    out.threshold_change = { label: str(tc.label, 12), found: int(tc.found, 0, 200), standard: int(tc.standard, 0, 200) };
  } else out.threshold_change = null;

  const ev = Array.isArray(p.evidence) ? p.evidence.slice(0, 40) : [];
  out.evidence = ev.map(e => ({
    item: int(e.item, 1, 40),
    level: enumOf(e.level, ENUMS.level),
    sim: num(e.sim, 0, 1)
  })).filter(e => e.item && e.level);

  const sp = Array.isArray(p.suspect_pairs) ? p.suspect_pairs.slice(0, 20) : [];
  out.suspect_pairs = sp.map(e => ({ candidate_item: int(e.candidate_item, 1, 40), sim: num(e.sim, 0, 1) }))
    .filter(e => e.candidate_item);

  out.phrase_hits = Array.isArray(p.phrase_hits) ? p.phrase_hits.map(s2 => str(s2, 12)).filter(Boolean).slice(0, 6) : [];

  // 兜底：白名单之外的键一个都不留
  for (const k of Object.keys(p)) if (!(k in out)) dropped.push(k);

  return { value: out, dropped };
}

export function resolveEndpoint({ provider, base }) {
  const p = PROVIDERS[provider] || PROVIDERS.deepseek;
  const raw = (base || p.base || '').trim().replace(/\/+$/, '');
  if (!raw) throw new AIError('bad_base', '端点地址还没有填写。');
  if (!/^https:\/\/[^\s]+$/i.test(raw)) throw new AIError('bad_base', '端点需要是 https 开头的完整地址。');
  return `${raw}/chat/completions`;
}

export function buildRequest({ provider, base, model, apiKey, preview, lang = 'zh', stream = true }) {
  if (!apiKey || !apiKey.trim()) throw new AIError('no_key', '还没有填写密钥。');
  const url = resolveEndpoint({ provider, base });
  const clean = sanitizeOutbound(preview);
  if (!clean.value || !clean.value.verdict) throw new AIError('payload_bad', '结果字段没有通过校验，已停止发送。');

  const body = {
    model: (model || PROVIDERS[provider]?.model || 'deepseek-chat').trim(),
    temperature: 0.2,
    max_tokens: 700,
    stream,
    messages: [
      { role: 'system', content: systemPrompt(lang) },
      { role: 'user', content: JSON.stringify(clean.value) }
    ]
  };
  const payload = JSON.stringify(body);
  const bytes = new TextEncoder().encode(payload).length;
  if (bytes > LIMITS.outboundBytes) {
    throw new AIError('payload_too_large', '要发送的字段超出上限，已停止发送。可以换一段更短的文本再试。');
  }

  return {
    url,
    bytes,
    dropped: clean.dropped,
    model: body.model,
    init: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`
      },
      body: payload
    }
  };
}

const STATUS_MESSAGE = {
  400: ['bad_request', '服务商认为请求格式不对，已停止。'],
  401: ['bad_key', '密钥无效或没有权限。'],
  403: ['bad_key', '密钥没有这个模型的权限。'],
  404: ['bad_model', '端点或模型名不存在，请检查填写。'],
  413: ['payload_too_large', '请求体太大，已停止发送。'],
  429: ['rate_limit', '请求太频繁或额度用尽，稍后再试。'],
  500: ['server', '服务商暂时出错，稍后再试。'],
  502: ['server', '服务商网关出错，稍后再试。'],
  503: ['server', '服务商暂时不可用，稍后再试。']
};

function mapStatus(status) {
  const hit = STATUS_MESSAGE[status];
  return hit ? new AIError(hit[0], hit[1]) : new AIError('http', `服务商返回了 ${status}，已停止。`);
}

function collectDelta(json) {
  const choice = json?.choices?.[0];
  if (!choice) return '';
  return choice.delta?.content || choice.message?.content || choice.text || '';
}

/**
 * 发起一次解释请求。
 * 只返回结果，不碰 DOM：拿到的文本一定已经过内容检查，未通过就返回 blocked。
 */
export async function explain(options) {
  const {
    provider, base, model, apiKey, preview, lang = 'zh',
    onProgress = () => {},
    signal,
    fetchImpl = globalThis.fetch
  } = options;

  if (typeof fetchImpl !== 'function') throw new AIError('network', '这个环境没有可用的网络请求能力。');
  const req = buildRequest({ provider, base, model, apiKey, preview, lang });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new AIError('timeout', '等待超时，已停止。')), LIMITS.timeoutMs);
  const relay = () => ctrl.abort(new AIError('aborted', '已取消。'));
  if (signal) {
    if (signal.aborted) { clearTimeout(timer); throw new AIError('aborted', '已取消。'); }
    signal.addEventListener('abort', relay, { once: true });
  }

  try {
    let res;
    const abortError = () => (ctrl.signal.reason instanceof AIError ? ctrl.signal.reason : new AIError('aborted', '已取消。'));
    // 端点不回包时，光靠 fetch 自己断开不够稳，这里额外用信号竞速兜住
    const raceAbort = new Promise((_, reject) => {
      ctrl.signal.addEventListener('abort', () => reject(abortError()), { once: true });
    });

    try {
      res = await Promise.race([fetchImpl(req.url, { ...req.init, signal: ctrl.signal }), raceAbort]);
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (ctrl.signal.aborted) throw abortError();
      throw new AIError('network', '网络没有连通，已停止请求。规则层结果不受影响。');
    }

    if (!res.ok) throw mapStatus(res.status);

    const ctype = (res.headers?.get?.('content-type') || '').toLowerCase();
    let text = '';
    let received = 0;

    const push = (piece) => {
      if (!piece) return;
      text += piece;
      received = text.length;
      if (received > LIMITS.maxOutputChars) throw new AIError('too_long', '返回内容超出上限，已停止并整段隐藏。');
      onProgress(received);
    };

    if (ctype.includes('application/json') || !res.body?.getReader) {
      // 非流式响应：整段 JSON 或纯文本
      const raw = await res.text();
      let body = '';
      try {
        const json = JSON.parse(raw);
        body = json?.choices?.[0]?.message?.content || '';
      } catch {
        body = raw; // 协议约定三段纯文本，不把 JSON 解析失败当失败
      }
      push(body);
    } else {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let sseBytes = 0;
      let done = false;

      while (!done) {
        const { value, done: end } = await reader.read();
        if (end) break;
        sseBytes += value.byteLength;
        if (sseBytes > LIMITS.maxSseBytes) throw new AIError('too_long', '返回内容超出上限，已停止并整段隐藏。');

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') { done = true; break; }
          let piece = '';
          try {
            piece = collectDelta(JSON.parse(data));
          } catch {
            continue; // 单个分片不是合法 JSON 就跳过，不影响整体
          }
          push(piece);
        }
      }
      const tail = buffer.trim();
      if (tail.startsWith('data:') && tail.slice(5).trim() !== '[DONE]') {
        try { push(collectDelta(JSON.parse(tail.slice(5).trim()))); } catch (err) { if (err instanceof AIError) throw err; }
      }
    }

    const finalText = text.trim();
    if (!finalText) throw new AIError('empty', '模型没有返回内容。');

    const verdict = checkOutput(finalText);
    if (!verdict.ok) throw new AIError('blocked', `解读未通过内容检查（${verdict.reason}），已整段隐藏。`);

    return { ok: true, text: finalText, model: req.model, provider, received, dropped: req.dropped, bytes: req.bytes };
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (ctrl.signal.aborted) {
      throw ctrl.signal.reason instanceof AIError ? ctrl.signal.reason : new AIError('aborted', '已取消。');
    }
    throw new AIError('unknown', '请求没有完成，规则层结果不受影响。');
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', relay);
  }
}
