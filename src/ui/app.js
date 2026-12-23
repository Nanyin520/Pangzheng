import { analyze } from '../core/engine.js';
import { renderBlocks } from '../core/result.js';
import { whitelistPreview } from '../core/aiPayload.js';
import { PROVIDERS, explain } from '../core/aiClient.js';
import { SCALES } from '../data/scales.js';
import { t, tn, LANGS, HTML_LANG } from '../core/i18n.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n = 96) => (s.length > n ? `${s.slice(0, n)}…` : s);
const MAX = 8000;

const KEY_STORE = 'ciyu.ai.key';
const LANG_STORE = 'pangzheng.lang';

// 当前界面语言。中文是默认：比对的对象是中文原文，英文只换界面，不换材料。
let lang = (() => {
  try {
    const v = localStorage.getItem(LANG_STORE);
    return LANGS.includes(v) ? v : 'zh';
  } catch { return 'zh'; }
})();

const L = (key, params) => t(lang, key, params);

/* AI 侧的全部状态都留在这里：换了文本或清空就作废旧请求，晚到的响应不会再挂上来。 */
const ai = {
  result: null,
  token: 0,
  controller: null,
  key: '',              // 只在内存里
  prefs: { provider: 'deepseek', base: '', model: '', remember: false }
};

function readStoredKey() {
  try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; }
}
function writeStoredKey(v) {
  try {
    if (v) localStorage.setItem(KEY_STORE, v);
    else localStorage.removeItem(KEY_STORE);
  } catch { /* 隐私模式或禁用存储时静默跳过 */ }
}
function writeLang(v) {
  try { localStorage.setItem(LANG_STORE, v); } catch { /* 同上 */ }
}

function sampleText() {
  const phq = SCALES[0].items.slice(0, 8);
  const opt = '完全不会 好几天 一半以上的天数 几乎每天';
  const lines = phq.map(i => `${i.no}. ${i.text} ${opt}`);
  lines.push('关注公众号领取完整版报告');
  return lines.join('\n');
}

// 提示语只存「键 + 参数」，不存翻好的句子：切语言时整句重画，不会半中半英。
let hintState = null;

function paintHint() {
  const el = $('#hint');
  el.textContent = hintState ? L(hintState.key, hintState.params) : '';
  el.className = `hint${hintState && hintState.error ? ' is-error' : ''}`;
}

function setHint(key, params, isError = false) {
  hintState = key ? { key, params, error: isError } : null;
  paintHint();
}

function updateCounter() {
  const n = $('#src').value.length;
  const el = $('#counter');
  el.textContent = `${n} / ${MAX}`;
  el.className = `counter${n > MAX ? ' over' : ''}`;
  if (n > MAX && !$('#hint').textContent) setHint('hint.over', { max: MAX }, true);
}

// 服务商的跨域说明与密钥格式提示按语言取词，品牌名与端点地址本身不翻译。
function providerNote(id, field) {
  if (field === 'cors') return L(id === 'custom' ? 'ai.cors.custom' : 'ai.cors.ok');
  if (field === 'keyHint') return id === 'custom' ? L('ai.keyhint.custom') : (PROVIDERS[id]?.keyHint || '');
  return '';
}

function headHTML(b) {
  return `
    <div class="res-header">
      <div class="verdict-mark" aria-hidden="true"><strong>${esc(b.verdict)}</strong><span>${L('result.mark')}</span></div>
      <div class="result-heading">
        <p class="result-tag"><i aria-hidden="true"></i>${L('result.tag')}</p>
        <h2 class="result-title">${esc(b.verdict_text)}${b.verdict !== 'E' ? `<small>${L('result.tier', { v: b.verdict })}</small>` : ''}</h2>
      </div>
      <dl class="verdict-metrics">
        <div><dt>${L('metric.conf')}</dt><dd>${esc(b.confidence)}<small>${esc(b.confidence_label)}</small></dd></div>
        <div><dt>${L('metric.wording')}</dt><dd>${esc(b.wording)}</dd></div>
      </dl>
    </div>
    <p class="basis"><b>${L('basis.label')}</b>　${esc(b.basis)}</p>`;
}

function diffHTML(b) {
  return `
    <div class="diffs">
      <p class="diffs-title">${L('diffs.title')} <small>${L('diffs.count', { n: b.items.length })}</small></p>
      <ul>${b.items.map(i => `<li data-k="${esc(i.kind)}">${esc(i.text)}</li>`).join('')}</ul>
    </div>`;
}

function compsHTML(b) {
  return `
    <p class="note">${L('comps.note')}</p>
    <div class="comps" style="--verdict:var(--teal)">
      ${b.items.map((i, n) => `
        <div class="comp" style="--verdict:${n === 0 ? 'var(--pine)' : 'var(--b)'}">
          <div class="comp-head">
            <span class="comp-title">${esc(i.title)}</span>
            <span class="comp-role">${esc(i.role)}</span>
          </div>
          <p class="comp-detail">${esc(i.detail)}</p>
        </div>`).join('')}
    </div>`;
}

function bodyHTML(blocks) {
  return blocks.slice(1).map(b => {
    switch (b.type) {
      case 'basis': return '';
      case 'sentence': return `<p class="lead">${esc(b.text)}</p>`;
      case 'note': return `<p class="note">${esc(b.text)}</p>`;
      case 'empty': return `<p class="lead" data-empty>${esc(b.text)}</p>`;
      case 'critical': return `<div class="crit"><svg class="crit-sign" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v7m0 4v.4"/></svg><div><h3>${esc(b.title)}</h3><p>${esc(b.body)}</p></div></div>`;
      case 'warn': return `<p class="warn">${esc(b.text)}</p>`;
      case 'diffs': return diffHTML(b);
      case 'components': return compsHTML(b);
      case 'tail': return `<p class="note">${esc(b.text)}</p>`;
      default: return b.text ? `<p class="note">${esc(b.text)}</p>` : '';
    }
  }).join('');
}

function evidenceHTML(r) {
  if (!r.evidence.length && !r.suspect_pairs.length) return '';
  const row = (e, item, type) => `
    <tr>
      <td class="num"><label><input type="checkbox" data-show-line="${e.line}" aria-label="${esc(L('ev.aria', { line: e.line }))}">${e.line}</label></td>
      <td class="num">${e.sim}</td>
      <td><span class="tag ${type}">${esc(L('level.' + type))}</span></td>
      <td class="num">${esc(L('ev.item', { n: item }))}</td>
      <td class="raw" data-raw-line="${e.line}"><span class="detail-note">${esc(L('ev.raw.placeholder'))}</span></td>
    </tr>`;
  const rows = r.evidence.map(e => row(e, e.item, e.level)).join('');
  const suspect = r.suspect_pairs.map(e => row(e, e.candidate_item, 'suspect')).join('');
  const count = r.evidence.length + r.suspect_pairs.length;
  return `
    <details class="evidence">
      <summary>${tn(lang, 'ev.summary', count)}</summary>
      <div class="detail-content">
        <p class="detail-note">${esc(L(r.suspect_pairs.length ? 'ev.note.suspect' : 'ev.note'))}</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th>${L('ev.th.view')}</th><th>${L('ev.th.sim')}</th><th>${L('ev.th.level')}</th><th>${L('ev.th.item')}</th><th>${L('ev.th.raw')}</th></tr></thead>
            <tbody>${rows}${suspect}</tbody>
          </table>
        </div>
      </div>
    </details>`;
}

function droppedHTML(r) {
  if (!r.dropped_lines.length) return '';
  const groups = new Map();
  for (const d of r.dropped_lines) {
    const reason = L('reason.' + d.reason);
    if (!groups.has(reason)) groups.set(reason, []);
    groups.get(reason).push(d);
  }
  const groupsHTML = [...groups].map(([reason, lines]) => `
    <li><span>${esc(tn(lang, 'drop.group', lines.length, { reason }))}</span><small>${L('drop.role')}</small>
      <p>${lines.map(d => esc(L('drop.line', { line: d.line, text: clip(d.raw) }))).join('<br>')}</p>
    </li>`).join('');
  return `
    <details class="ignored">
      <summary>${tn(lang, 'drop.summary', r.dropped_lines.length)}</summary>
      <div class="detail-content">
        <p class="detail-note">${esc(L('drop.note'))}</p>
        <ul class="drop-groups">${groupsHTML}</ul>
      </div>
    </details>`;
}

function statsHTML(r) {
  const s = r.stats;
  const pairs = [
    ['stats.N', s.N], ['stats.C', s.C], ['stats.M', s.M], ['stats.P', s.P],
    ['stats.extra', s.extra], ['stats.suspect', s.suspect], ['stats.dropped', s.dropped], ['stats.cov', s.cov]
  ];
  return pairs.map(([k, v]) => `
      <span>${L(k)}<b>${v}</b></span>`).join('');
}

function aiHTML(r) {
  const payload = JSON.stringify(whitelistPreview(r), null, 2);
  const stored = readStoredKey();
  const p = ai.prefs;
  return `
    <details class="ai" id="ai-card">
      <summary>
        <span>${L('ai.summary')}</span>
        <span class="ai-state" id="ai-state">${L('ai.state.idle')}</span>
      </summary>
      <div class="ai-body">
        <p>${esc(L('ai.intro'))}</p>

        <div class="ai-form">
          <div class="ai-field">
            <label for="ai-provider">${L('ai.provider')}</label>
            <select id="ai-provider">
              ${Object.values(PROVIDERS).map(v => `<option value="${v.id}"${p.provider === v.id ? ' selected' : ''}>${esc(v.id === 'custom' ? L('ai.provider.custom') : v.label)}${v.id === 'deepseek' ? '（api.deepseek.com）' : ''}</option>`).join('')}
            </select>
            <p class="ai-hint" id="ai-cors">${esc(providerNote(p.provider, 'cors'))}</p>
          </div>
          <div class="ai-field" data-custom hidden>
            <label for="ai-base">${L('ai.base')}</label>
            <input id="ai-base" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://your-endpoint/v1" value="${esc(p.base)}">
          </div>
          <div class="ai-field" data-custom hidden>
            <label for="ai-model">${L('ai.model')}</label>
            <input id="ai-model" type="text" autocomplete="off" spellcheck="false" placeholder="deepseek-chat" value="${esc(p.model)}">
          </div>
          <div class="ai-field">
            <label for="ai-key">${L('ai.key')}</label>
            <input id="ai-key" type="password" autocomplete="off" spellcheck="false"
              placeholder="${esc(stored ? L('ai.key.ph.saved') : providerNote(p.provider, 'keyHint'))}"
              value="${esc(ai.key)}">
            <p class="ai-hint" id="ai-key-note">${esc(L(stored ? 'ai.key.note.saved' : 'ai.key.note.fresh'))}</p>
          </div>
          <div class="ai-field ai-check">
            <label><input id="ai-remember" type="checkbox"${p.remember ? ' checked' : ''}> ${L('ai.remember')}</label>
            <p class="ai-hint">${esc(L('ai.remember.note'))}</p>
          </div>
          <div class="ai-actions">
            <button id="ai-go" class="btn btn-primary" type="button">${L('ai.go')}</button>
            <button id="ai-cancel" class="btn btn-quiet" type="button" hidden>${L('ai.cancel')}</button>
            <button id="ai-forget" class="btn btn-quiet" type="button"${stored ? '' : ' hidden'}>${L('ai.forget')}</button>
          </div>
        </div>

        <p class="ai-status" id="ai-status" role="status"></p>
        <div class="ai-out" id="ai-out" hidden></div>

        <details class="payload-disclosure">
          <summary>${L('ai.payload')}</summary>
          <pre class="payload">${esc(payload)}</pre>
        </details>
      </div>
    </details>`;
}

function setAIState(text, tone = '') {
  const el = $('#ai-state');
  if (!el) return;
  el.textContent = text;
  el.className = `ai-state${tone ? ` is-${tone}` : ''}`;
}

function setAIStatus(text, tone = '') {
  const el = $('#ai-status');
  if (!el) return;
  el.textContent = text || '';
  el.className = `ai-status${tone ? ` is-${tone}` : ''}`;
}

function setAIButtons({ sending }) {
  const go = $('#ai-go');
  const cancel = $('#ai-cancel');
  if (go) { go.disabled = sending; go.textContent = sending ? L('ai.go.sending') : L('ai.go'); }
  if (cancel) cancel.hidden = !sending;
}

function renderAIOutput(text, model) {
  const out = $('#ai-out');
  if (!out) return;
  const paras = text.split(/\n+/).map(s => s.trim()).filter(Boolean);
  const locale = lang === 'zh' ? 'zh-CN' : 'en-GB';
  const when = new Date().toLocaleString(locale, { hour12: false });
  out.innerHTML = `
    <div class="ai-answer">
      ${paras.map(s => `<p>${esc(s)}</p>`).join('')}
    </div>
    <p class="ai-credit">${esc(L('ai.credit', { model, when }))}</p>`;
  out.hidden = false;
}

function abortAI(reason = '已取消。') {
  if (ai.controller) {
    ai.controller.abort(reason);
    ai.controller = null;
  }
  ai.token += 1;
}

function syncCustomFields() {
  const sel = $('#ai-provider');
  if (!sel) return;
  const custom = sel.value === 'custom';
  for (const field of (document.querySelectorAll?.('[data-custom]') || [])) {
    field.hidden = !custom;
  }
  const cors = $('#ai-cors');
  if (cors) cors.textContent = providerNote(sel.value, 'cors');
  const key = $('#ai-key');
  if (key) key.placeholder = readStoredKey() ? L('ai.key.ph.saved') : providerNote(sel.value, 'keyHint');
}

async function runAI() {
  const r = ai.result;
  if (!r) { setAIStatus(L('ai.status.need_result'), 'warn'); return; }

  const provider = $('#ai-provider')?.value || 'deepseek';
  const base = $('#ai-base')?.value || '';
  const model = $('#ai-model')?.value || '';
  const typed = ($('#ai-key')?.value || '').trim();
  const remember = !!$('#ai-remember')?.checked;
  const apiKey = typed || readStoredKey();

  ai.prefs = { provider, base, model, remember };

  if (!apiKey) {
    setAIStatus(L('ai.status.no_key'), 'warn');
    $('#ai-key')?.focus();
    return;
  }

  if (typed && remember) writeStoredKey(typed);
  if (typed && !remember) writeStoredKey('');
  ai.key = typed || ai.key;

  abortAI('新的请求已经开始。');
  const myToken = ai.token;
  const controller = new AbortController();
  ai.controller = controller;

  setAIButtons({ sending: true });
  setAIState(L('ai.state.sending'));
  setAIStatus(L('ai.status.sending', { provider: PROVIDERS[provider]?.label || provider }));

  try {
    const out = await explain({
      provider,
      base,
      model,
      apiKey,
      lang,
      preview: whitelistPreview(r),
      signal: controller.signal,
      onProgress: (n) => {
        if (myToken !== ai.token) return;
        setAIStatus(L('ai.status.progress', { n }));
      }
    });

    if (myToken !== ai.token) return; // 晚到的旧响应，丢掉
    renderAIOutput(out.text, out.model);
    setAIState(L('ai.state.ok'), 'ok');
    setAIStatus(L('ai.status.done', { model: out.model, n: out.received }), 'ok');
  } catch (err) {
    if (myToken !== ai.token) return;
    const code = err?.code || 'unknown';
    if (code === 'aborted') {
      setAIState(L('ai.state.cancel'));
      setAIStatus(L('ai.status.cancel'));
    } else {
      setAIState(L('ai.state.warn'), 'warn');
      setAIStatus(L('ai.status.fail', { msg: L(`err.${code}`) === `err.${code}` ? L('err.unknown') : L(`err.${code}`) }), 'warn');
    }
  } finally {
    if (myToken === ai.token) {
      ai.controller = null;
      setAIButtons({ sending: false });
    }
  }
}

function bindAI() {
  const card = $('#ai-card');
  if (!card) return;

  syncCustomFields();

  $('#ai-provider')?.addEventListener('change', () => {
    ai.prefs.provider = $('#ai-provider').value;
    syncCustomFields();
  });
  $('#ai-base')?.addEventListener('input', () => { ai.prefs.base = $('#ai-base').value; });
  $('#ai-model')?.addEventListener('input', () => { ai.prefs.model = $('#ai-model').value; });
  $('#ai-key')?.addEventListener('input', () => { ai.key = $('#ai-key').value; });
  $('#ai-remember')?.addEventListener('change', (e) => {
    ai.prefs.remember = !!e.target.checked;
    const typed = ($('#ai-key')?.value || '').trim();
    if (!e.target.checked) {
      writeStoredKey('');
      const forget = $('#ai-forget');
      if (forget) forget.hidden = true;
      setAIStatus(L('ai.remember.off'));
    } else if (typed) {
      writeStoredKey(typed);
      const forget = $('#ai-forget');
      if (forget) forget.hidden = false;
      setAIStatus(L('ai.remember.on'));
    } else {
      setAIStatus(L('ai.remember.empty'), 'warn');
    }
  });
  $('#ai-go')?.addEventListener('click', runAI);
  $('#ai-cancel')?.addEventListener('click', () => {
    abortAI('用户点了取消。');
    ai.controller = null;
    setAIButtons({ sending: false });
    setAIState(L('ai.state.cancel'));
    setAIStatus(L('ai.status.cancel'));
  });
  $('#ai-forget')?.addEventListener('click', () => {
    writeStoredKey('');
    ai.key = '';
    const key = $('#ai-key');
    if (key) key.value = '';
    const forget = $('#ai-forget');
    if (forget) forget.hidden = true;
    setAIStatus(L('ai.forgot'));
  });
}

function render(r) {
  const host = $('#result');
  if (!r) { host.innerHTML = ''; return; }
  ai.result = r;
  const blocks = renderBlocks(r, lang);
  const rawByLine = new Map(r.kept_lines.map(l => [l.line, l.raw]));
  host.innerHTML = `
    <article class="res" data-v="${esc(r.verdict)}">
      ${headHTML({ ...blocks[0], basis: blocks[1].text })}
      <div class="res-content">${bodyHTML(blocks)}</div>
      <div class="rule-bottom">
        <p>${L('res.bottom')}</p>
        <span class="line-check"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 3h7l3 3v9H4zM11 3v3h3M6.5 9h5M6.5 11.5h3.5"/></svg>${L('res.bottom.mark')}</span>
      </div>
      <div class="res-details">${evidenceHTML(r)}${droppedHTML(r)}${aiHTML(r)}</div>
      <div class="stats-bar">${statsHTML(r)}</div>
    </article>`;
  for (const checkbox of (host.querySelectorAll?.('input[data-show-line]') || [])) {
    checkbox.addEventListener('change', event => {
      const active = event.currentTarget || checkbox;
      const line = Number(active.dataset.showLine);
      for (const cell of host.querySelectorAll('[data-raw-line]')) {
        if (Number(cell.dataset.rawLine) === line) cell.textContent = active.checked ? rawByLine.get(line) : L('ev.raw.placeholder');
      }
    });
  }
  bindAI();
}

function run() {
  const host = $('#result');
  const text = $('#src').value;
  if (!text.trim()) {
    setHint('hint.empty', null, true);
    abortAI('输入被清空。');
    render(null);
    $('#src').focus();
    return;
  }
  abortAI('换了新的输入。');
  const r = analyze(text);
  if (text.length > MAX || r.truncated) setHint('hint.trunc', { max: MAX }, true);
  else setHint(r.verdict === 'E' ? 'hint.e' : 'hint.ok');
  render(r);
  host.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 静态文案按 data-i18n* 属性就地替换；没有这些属性的节点保持原样。
// 用 querySelectorAll 前先判断存在，非浏览器环境（测试用的假 document）直接跳过。
function applyStatic() {
  const q = (sel) => (typeof document.querySelectorAll === 'function' ? document.querySelectorAll(sel) : []);
  for (const el of q('[data-i18n]')) el.textContent = L(el.dataset.i18n);
  for (const el of q('[data-i18n-html]')) el.innerHTML = L(el.dataset.i18nHtml);
  for (const el of q('[data-i18n-ph]')) el.placeholder = L(el.dataset.i18nPh);
  for (const el of q('[data-i18n-aria]')) el.setAttribute('aria-label', L(el.dataset.i18nAria));
  if (document.documentElement) document.documentElement.lang = HTML_LANG[lang];
  if (typeof document.title === 'string' || document.title === '') document.title = L('doc.title');
  const btn = $('#lang');
  if (btn) {
    btn.textContent = lang === 'zh' ? 'EN' : '中文';
    btn.setAttribute('aria-label', L('lang.toggle'));
  }
}

function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  writeLang(lang);
  applyStatic();
  paintHint();
  updateCounter();
  // 已经出过结果就按新语言重画一次，输入框内容与按键状态都不动。
  if (ai.result) render(ai.result);
}

function init() {
  const src = $('#src');
  applyStatic();
  src.addEventListener('input', () => {
    updateCounter();
    if (src.value.length <= MAX && $('#hint').classList.contains('is-error')) setHint('');
  });
  $('#run').addEventListener('click', run);
  $('#sample').addEventListener('click', () => {
    src.value = sampleText();
    updateCounter();
    setHint('hint.sample');
    src.focus({ preventScroll: true });
  });
  $('#clear').addEventListener('click', () => {
    src.value = '';
    updateCounter();
    setHint('');
    abortAI('输入被清空。');
    ai.result = null;
    render(null);
    src.focus({ preventScroll: true });
  });
  src.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); run(); }
  });
  $('#lang')?.addEventListener('click', () => setLang(lang === 'zh' ? 'en' : 'zh'));
  updateCounter();
}

init();
