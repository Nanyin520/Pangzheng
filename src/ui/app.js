import { analyze } from '../core/engine.js';
import { renderBlocks } from '../core/result.js';
import { whitelistPreview } from '../core/aiPayload.js';
import { PROVIDERS, explain } from '../core/aiClient.js';
import { SCALES } from '../data/scales.js';
import { REASON_TEXT } from '../core/preprocess.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n = 96) => (s.length > n ? `${s.slice(0, n)}…` : s);
const MAX = 8000;

const KEY_STORE = 'ciyu.ai.key';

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

function sampleText() {
  const phq = SCALES[0].items.slice(0, 8);
  const opt = '完全不会 好几天 一半以上的天数 几乎每天';
  const lines = phq.map(i => `${i.no}. ${i.text} ${opt}`);
  lines.push('关注公众号领取完整版报告');
  return lines.join('\n');
}

function setHint(msg, isError = false) {
  const el = $('#hint');
  el.textContent = msg || '';
  el.className = `hint${isError ? ' is-error' : ''}`;
}

function updateCounter() {
  const n = $('#src').value.length;
  const el = $('#counter');
  el.textContent = `${n} / ${MAX}`;
  el.className = `counter${n > MAX ? ' over' : ''}`;
  if (n > MAX && !$('#hint').textContent) setHint(`已超过 ${MAX} 字，可缩短后提交；只核对上限以内的内容。`, true);
}

const LEVEL_TEXT = { exact: '逐字相同', paraphrase: '措辞不同', suspect: '可疑配对' };

function headHTML(b) {
  return `
    <div class="res-header">
      <div class="verdict-mark" aria-hidden="true"><strong>${esc(b.verdict)}</strong><span>自动比对</span></div>
      <div class="result-heading">
        <p class="result-tag"><i aria-hidden="true"></i>核验结果</p>
        <h2 class="result-title">${esc(b.verdict_text)}${b.verdict !== 'E' ? `<small>${esc(b.verdict)} 档</small>` : ''}</h2>
      </div>
      <dl class="verdict-metrics">
        <div><dt>置信度</dt><dd>${esc(b.confidence)}<small>${esc(b.confidence_label)}</small></dd></div>
        <div><dt>表述强度</dt><dd>${esc(b.wording)}</dd></div>
      </dl>
    </div>
    <p class="basis"><b>比对基准</b>　${esc(b.basis)}</p>`;
}

function diffHTML(b) {
  return `
    <div class="diffs">
      <p class="diffs-title">差异清单 <small>${b.items.length} 条</small></p>
      <ul>${b.items.map(i => `<li data-k="${esc(i.kind)}">${esc(i.text)}</li>`).join('')}</ul>
    </div>`;
}

function compsHTML(b) {
  return `
    <p class="note">以下按标准量表分开计数。每一份的命中情况都与各自的版本核对。</p>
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
      <td class="num"><label><input type="checkbox" data-show-line="${e.line}" aria-label="对照第 ${e.line} 行原文">${e.line}</label></td>
      <td class="num">${e.sim}</td>
      <td><span class="tag ${type}">${esc(LEVEL_TEXT[type])}</span></td>
      <td class="num">第 ${item} 题</td>
      <td class="raw" data-raw-line="${e.line}"><span class="detail-note">勾选此行，在本地显示原文</span></td>
    </tr>`;
  const rows = r.evidence.map(e => row(e, e.item, e.level)).join('');
  const suspect = r.suspect_pairs.map(e => row(e, e.candidate_item, 'suspect')).join('');
  const count = r.evidence.length + r.suspect_pairs.length;
  return `
    <details class="evidence">
      <summary>逐题证据 <small>${count} 条 · 可对照输入</small></summary>
      <div class="detail-content">
        <p class="detail-note">相似度范围是 0–1，数值越高表示措辞越接近。${r.suspect_pairs.length ? '可疑配对只是最接近的候选题，不计入命中或改写。' : ''}勾选行号后在此显示原文，方便你对照。</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th>查看行</th><th>相似度</th><th>文字关系</th><th>基准题号</th><th>输入的对应原文</th></tr></thead>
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
    const reason = REASON_TEXT[d.reason] || d.reason;
    if (!groups.has(reason)) groups.set(reason, []);
    groups.get(reason).push(d);
  }
  const groupsHTML = [...groups].map(([reason, lines]) => `
    <li><span>${esc(reason)} · ${lines.length} 行</span><small>未作为题目比对</small>
      <p>${lines.map(d => `第 ${d.line} 行：${esc(clip(d.raw))}`).join('<br>')}</p>
    </li>`).join('');
  return `
    <details class="ignored">
      <summary>未作为题目参比的文字 <small>${r.dropped_lines.length} 行 · 可核对</small></summary>
      <div class="detail-content">
        <p class="detail-note">以下内容按类别暂存，未参与指纹比对。某些评分说明仍可能用于检查分界数字。</p>
        <ul class="drop-groups">${groupsHTML}</ul>
      </div>
    </details>`;
}

function statsHTML(r) {
  const s = r.stats;
  return `
      <span>基础计分题<b>${s.N}</b></span>
      <span>计入命中<b>${s.C}</b></span>
      <span>逐字相同<b>${s.M}</b></span>
      <span>措辞不同<b>${s.P}</b></span>
      <span>未匹配行<b>${s.extra}</b></span>
      <span>可疑配对<b>${s.suspect}</b></span>
      <span>未作为题目参比<b>${s.dropped}</b></span>
      <span>覆盖率<b>${s.cov}</b></span>`;
}

function aiHTML(r) {
  const payload = JSON.stringify(whitelistPreview(r), null, 2);
  const stored = readStoredKey();
  const p = ai.prefs;
  return `
    <details class="ai" id="ai-card">
      <summary>
        <span>AI 解读 · 仅供参考</span>
        <span class="ai-state" id="ai-state">可选 · 未生成</span>
      </summary>
      <div class="ai-body">
        <p>只有你点「生成解读」才会发出请求。发出去的只有下面这份字段摘要：不含你贴的任何原文，不含题干片段，也不含行号。判定由上面的规则决定，AI 不会改动档位。</p>

        <div class="ai-form">
          <div class="ai-field">
            <label for="ai-provider">服务商</label>
            <select id="ai-provider">
              ${Object.values(PROVIDERS).map(v => `<option value="${v.id}"${p.provider === v.id ? ' selected' : ''}>${esc(v.label)}${v.id === 'deepseek' ? '（api.deepseek.com）' : ''}</option>`).join('')}
            </select>
            <p class="ai-hint" id="ai-cors">${esc(PROVIDERS[p.provider]?.cors || '')}</p>
          </div>
          <div class="ai-field" data-custom hidden>
            <label for="ai-base">端点地址</label>
            <input id="ai-base" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://your-endpoint/v1" value="${esc(p.base)}">
          </div>
          <div class="ai-field" data-custom hidden>
            <label for="ai-model">模型名</label>
            <input id="ai-model" type="text" autocomplete="off" spellcheck="false" placeholder="deepseek-chat" value="${esc(p.model)}">
          </div>
          <div class="ai-field">
            <label for="ai-key">API Key</label>
            <input id="ai-key" type="password" autocomplete="off" spellcheck="false"
              placeholder="${stored ? '本机已保存一个密钥，留空就用它' : PROVIDERS[p.provider]?.keyHint || ''}"
              value="${esc(ai.key)}">
            <p class="ai-hint" id="ai-key-note">${stored ? '本页内存里再填一个，会先于本机保存的那个使用。' : '默认只在当前页面内存里使用，刷新即失效。'}</p>
          </div>
          <div class="ai-field ai-check">
            <label><input id="ai-remember" type="checkbox"${p.remember ? ' checked' : ''}> 记住密钥</label>
            <p class="ai-hint">勾选后会存在本机浏览器，下次不用再填。这是纯静态页面，密钥保存在你本机，不是服务端托管；公用电脑不要勾。</p>
          </div>
          <div class="ai-actions">
            <button id="ai-go" class="btn btn-primary" type="button">生成解读</button>
            <button id="ai-cancel" class="btn btn-quiet" type="button" hidden>取消</button>
            <button id="ai-forget" class="btn btn-quiet" type="button"${stored ? '' : ' hidden'}>清除本机密钥</button>
          </div>
        </div>

        <p class="ai-status" id="ai-status" role="status"></p>
        <div class="ai-out" id="ai-out" hidden></div>

        <details class="payload-disclosure">
          <summary>查看可出站字段</summary>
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
  if (go) { go.disabled = sending; go.textContent = sending ? '生成中…' : '生成解读'; }
  if (cancel) cancel.hidden = !sending;
}

function renderAIOutput(text, model) {
  const out = $('#ai-out');
  if (!out) return;
  const paras = text.split(/\n+/).map(s => s.trim()).filter(Boolean);
  const when = new Date().toLocaleString('zh-CN', { hour12: false });
  out.innerHTML = `
    <div class="ai-answer">
      ${paras.map(s => `<p>${esc(s)}</p>`).join('')}
    </div>
    <p class="ai-credit">本段由 ${esc(model)} 于 ${esc(when)} 生成，仅供参考，不构成医疗建议。判定与证据由规则层给出，未参与本次生成。</p>`;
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
  if (cors) cors.textContent = PROVIDERS[sel.value]?.cors || '';
  const key = $('#ai-key');
  if (key) key.placeholder = readStoredKey() ? '本机已保存一个密钥，留空就用它' : (PROVIDERS[sel.value]?.keyHint || '');
}

async function runAI() {
  const r = ai.result;
  if (!r) { setAIStatus('先完成一次核验，再生成解读。', 'warn'); return; }

  const provider = $('#ai-provider')?.value || 'deepseek';
  const base = $('#ai-base')?.value || '';
  const model = $('#ai-model')?.value || '';
  const typed = ($('#ai-key')?.value || '').trim();
  const remember = !!$('#ai-remember')?.checked;
  const apiKey = typed || readStoredKey();

  ai.prefs = { provider, base, model, remember };

  if (!apiKey) {
    setAIStatus('还没有填写密钥，所以没有发出任何请求。上面的核验结果不受影响。', 'warn');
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
  setAIState('请求中');
  setAIStatus(`正在请求 ${PROVIDERS[provider]?.label || provider}…`);

  try {
    const out = await explain({
      provider,
      base,
      model,
      apiKey,
      preview: whitelistPreview(r),
      signal: controller.signal,
      onProgress: (n) => {
        if (myToken !== ai.token) return;
        setAIStatus(`正在接收… 已收到 ${n} 字。`);
      }
    });

    if (myToken !== ai.token) return; // 晚到的旧响应，丢掉
    renderAIOutput(out.text, out.model);
    setAIState('已生成 · 仅供参考', 'ok');
    setAIStatus(`已生成 · ${out.model} · ${out.received} 字。判定未改变。`, 'ok');
  } catch (err) {
    if (myToken !== ai.token) return;
    const code = err?.code || 'unknown';
    if (code === 'aborted') {
      setAIState('已取消');
      setAIStatus('已取消，上面的核验结果不受影响。');
    } else {
      setAIState('未生成', 'warn');
      setAIStatus(`${err?.message || '请求没有完成。'} 上面的核验结果不受影响。`, 'warn');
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
      setAIStatus('已关闭记住，本机保存的密钥已清除。');
    } else if (typed) {
      writeStoredKey(typed);
      const forget = $('#ai-forget');
      if (forget) forget.hidden = false;
      setAIStatus('已记住，密钥存在本机浏览器，可随时清除。');
    } else {
      setAIStatus('勾选了记住，但输入框还是空的，所以没有存任何东西。', 'warn');
    }
  });
  $('#ai-go')?.addEventListener('click', runAI);
  $('#ai-cancel')?.addEventListener('click', () => {
    abortAI('用户点了取消。');
    ai.controller = null;
    setAIButtons({ sending: false });
    setAIState('已取消');
    setAIStatus('已取消，上面的核验结果不受影响。');
  });
  $('#ai-forget')?.addEventListener('click', () => {
    writeStoredKey('');
    ai.key = '';
    const key = $('#ai-key');
    if (key) key.value = '';
    const forget = $('#ai-forget');
    if (forget) forget.hidden = true;
    setAIStatus('本机保存的密钥已清除。');
  });
}

function render(r) {
  const host = $('#result');
  if (!r) { host.innerHTML = ''; return; }
  ai.result = r;
  const blocks = renderBlocks(r);
  const rawByLine = new Map(r.kept_lines.map(l => [l.line, l.raw]));
  host.innerHTML = `
    <article class="res" data-v="${esc(r.verdict)}">
      ${headHTML({ ...blocks[0], basis: blocks[1].text })}
      <div class="res-content">${bodyHTML(blocks)}</div>
      <div class="rule-bottom">
        <p>只核对这份材料与基准的文字差异，不代表对你个人状态的判断。<br>如果最近确实不太好，拨打 <a href="tel:12356">12356</a> 或联系身边的支持。</p>
        <span class="line-check"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 3h7l3 3v9H4zM11 3v3h3M6.5 9h5M6.5 11.5h3.5"/></svg>文本核对 · 点选看证据</span>
      </div>
      <div class="res-details">${evidenceHTML(r)}${droppedHTML(r)}${aiHTML(r)}</div>
      <div class="stats-bar">${statsHTML(r)}</div>
    </article>`;
  for (const checkbox of (host.querySelectorAll?.('input[data-show-line]') || [])) {
    checkbox.addEventListener('change', event => {
      const active = event.currentTarget || checkbox;
      const line = Number(active.dataset.showLine);
      for (const cell of host.querySelectorAll('[data-raw-line]')) {
        if (Number(cell.dataset.rawLine) === line) cell.textContent = active.checked ? rawByLine.get(line) : '勾选此行，在本地显示原文';
      }
    });
  }
  bindAI();
}

function run() {
  const host = $('#result');
  const text = $('#src').value;
  if (!text.trim()) {
    setHint('先把题目贴进来，至少三行有题干的内容。', true);
    abortAI('输入被清空。');
    render(null);
    $('#src').focus();
    return;
  }
  abortAI('换了新的输入。');
  const r = analyze(text);
  if (text.length > MAX || r.truncated) setHint(`文本超过 ${MAX} 字，本次只核对前 ${MAX} 字，可分段查看其他部分。`, true);
  else setHint(r.verdict === 'E' ? '未找到足够的题目，可核对后重新粘贴。' : '核验完成。先看判定，再按需展开证据。');
  render(r);
  host.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function init() {
  const src = $('#src');
  src.addEventListener('input', () => {
    updateCounter();
    if (src.value.length <= MAX && $('#hint').classList.contains('is-error')) setHint('');
  });
  $('#run').addEventListener('click', run);
  $('#sample').addEventListener('click', () => {
    src.value = sampleText();
    updateCounter();
    setHint('已填入：8 道 PHQ-9 题目和一行广告。可返回核对，或直接开始。');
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
  updateCounter();
}

init();
