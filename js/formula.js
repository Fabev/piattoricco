// Campo formula «a tag»: le variabili diventano etichette che si inseriscono dai suggerimenti
// e si cancellano intere con Backspace. Il valore salvato resta una formula testuale (es. "base / 3").

const OP_SHOW = { '*': '×', '/': '÷', '-': '−', '>=': '≥', '<=': '≤', '!=': '≠', '==': '=', '&&': 'e', '||': 'o' };
const ID = /^[A-Za-z_]\w*/;
const NUM = /^\d+(?:[.,]\d+)?/;
const OP = /^(>=|<=|==|!=|&&|\|\||[+\-*/%()?:<>,!])/;

export function tokenize(src) {
  const out = [];
  let s = String(src ?? '');
  while (s.length) {
    const sp = s.match(/^\s+/); if (sp) { s = s.slice(sp[0].length); continue; }
    let m;
    if ((m = s.match(NUM))) out.push({ t: 'num', v: m[0].replace(',', '.') });
    else if ((m = s.match(ID))) out.push({ t: 'id', v: m[0] });
    else if ((m = s.match(OP))) out.push({ t: 'op', v: m[0] });
    else { s = s.slice(1); continue; }
    s = s.slice(m[0].length);
  }
  return out;
}
export const join = toks => toks.map(t => t.v).join(' ');

let ctx = { vars: [], values: {}, onChange: () => {}, fmt: v => String(v), evaluate: () => null };
let last = null;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ctx: { vars: [{name,label,kind,shown}], onChange(path, formula), evaluate(formula) -> {ok, text} }
export function mountAll(root, context) {
  ctx = context;
  last = null;
  root.querySelectorAll('.fx[data-path]').forEach(mount);
}

function find(name) {
  const n = String(name).toLowerCase();
  return ctx.vars.find(v => v.name.toLowerCase() === n);
}

function mount(el) {
  const w = { el, path: el.dataset.path, toks: tokenize(el.dataset.value || ''), sel: null, sugIdx: 0 };
  w.toks.forEach(t => { if (t.t === 'id') { const k = find(t.v); if (k) t.v = k.name; } });
  el.innerHTML = `<div class="fx-box"><span class="fx-toks"></span><input class="fx-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(el.dataset.ph || '')}"><div class="fx-sug" hidden></div></div>
    <div class="fx-ops" hidden>${(ctx.funcs || []).map(f => `<button type="button" data-fxfn="${esc(f)}">${esc(f)}( )</button>`).join('')}</div>
    <div class="fx-res"></div>`;
  w.inp = el.querySelector('.fx-in');
  w.toksEl = el.querySelector('.fx-toks');
  w.sug = el.querySelector('.fx-sug');
  w.ops = el.querySelector('.fx-ops');
  w.res = el.querySelector('.fx-res');

  // i tocchi su suggerimenti, tasti e tag non devono togliere il focus al campo
  el.addEventListener('pointerdown', e => { if (e.target.closest('.fx-sug, .fx-ops, .fx-tok')) e.preventDefault(); });
  el.querySelector('.fx-box').addEventListener('click', e => {
    if (e.target.closest('.fx-sug')) return;
    const tok = e.target.closest('.fx-tok');
    if (tok) {
      const i = +tok.dataset.i;
      if (e.target.closest('.fx-del')) { w.toks.splice(i, 1); w.sel = null; changed(w); }
      else { w.sel = w.sel === i ? null : i; draw(w); }
    }
    w.inp.focus();
  });
  w.sug.addEventListener('click', e => { const b = e.target.closest('[data-name]'); if (b) insert(w, b.dataset.name); });
  w.ops.addEventListener('click', e => { const b = e.target.closest('[data-fxfn]'); if (b) { commitPending(w); insert(w, b.dataset.fxfn); } });
  w.inp.addEventListener('focus', () => { last = w; el.classList.add('focus'); w.ops.hidden = false; suggest(w); });
  w.inp.addEventListener('blur', () => { el.classList.remove('focus'); setTimeout(() => { if (document.activeElement !== w.inp) { commitPending(w, true); w.ops.hidden = true; w.sug.hidden = true; w.sel = null; changed(w); } }, 120); });
  w.inp.addEventListener('input', () => onType(w));
  w.inp.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !w.inp.value) {
      e.preventDefault();
      if (w.sel != null) { w.toks.splice(w.sel, 1); w.sel = null; return changed(w); }
      const t = w.toks.pop();
      if (t?.t === 'num' && t.v.length > 1) { w.inp.value = t.v.slice(0, -1).replace('.', ','); } // i numeri si correggono una cifra alla volta
      changed(w); suggest(w);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      const first = w.sug.hidden ? null : w.sug.querySelectorAll('[data-name]')[w.sugIdx];
      if (first) { e.preventDefault(); insert(w, first.dataset.name); }
      else if (e.key === 'Enter') { e.preventDefault(); commitPending(w, true); changed(w); w.inp.blur(); }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const n = w.sug.querySelectorAll('[data-name]').length;
      if (n) { e.preventDefault(); w.sugIdx = (w.sugIdx + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; suggest(w, true); }
    }
  });
  draw(w);
}

function pushOp(w, v) {
  const prev = w.toks.at(-1);
  // ricompone gli operatori a due caratteri digitati uno alla volta: > = → >=
  if (prev?.t === 'op' && ((v === '=' && ['>', '<', '!', '='].includes(prev.v)) || (v === '&' && prev.v === '&') || (v === '|' && prev.v === '|'))) { prev.v += v; return; }
  if (v === '=' || v === '&' || v === '|') { w.toks.push({ t: 'op', v: v === '=' ? '==' : v + v }); return; }
  w.toks.push({ t: 'op', v });
}
function pushId(w, raw) {
  const k = find(raw);
  w.toks.push({ t: 'id', v: k ? k.name : raw });
  if (k?.kind === 'fn') w.toks.push({ t: 'op', v: '(' });
}

// Elabora il testo digitato: chiude numeri e operatori appena completi; le parole restano in sospeso per i suggerimenti.
function onType(w) {
  let s = w.inp.value.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  let touched = false;
  for (;;) {
    const sp = s.match(/^\s+/); if (sp) { s = s.slice(sp[0].length); continue; }
    if (!s) break;
    let m;
    if ((m = s.match(/^\d+(?:[.,]\d*)?/))) {
      const rest = s.slice(m[0].length);
      if (!rest) break; // numero ancora in scrittura (anche «1,»)
      const num = m[0].replace(',', '.').replace(/\.$/, '');
      if (/[.,]$/.test(m[0]) && rest) { w.toks.push({ t: 'num', v: num }); pushOp(w, ','); s = rest; touched = true; continue; }
      w.toks.push({ t: 'num', v: num }); s = rest; touched = true; continue;
    }
    if ((m = s.match(ID))) {
      const rest = s.slice(m[0].length);
      if (!rest) break; // parola in scrittura: suggerimenti
      pushId(w, m[0]); s = rest; touched = true; continue;
    }
    if ((m = s.match(/^[+\-*/%()?:<>,!=&|]/))) { pushOp(w, m[0]); s = s.slice(1); touched = true; continue; }
    s = s.slice(1);
  }
  w.inp.value = s;
  if (touched) changed(w);
  w.sugIdx = 0;
  suggest(w);
}

function commitPending(w, force) {
  const s = w.inp.value.trim();
  if (!s) return;
  if (NUM.test(s)) w.toks.push({ t: 'num', v: s.replace(',', '.').replace(/[.,]$/, '') });
  else if (ID.test(s)) {
    // con una sola corrispondenza possibile la si prende; altrimenti resta com'è (e viene segnalata)
    const list = matches(s);
    const exact = find(s);
    if (exact) pushId(w, exact.name);
    else if (force && list.length === 1) pushId(w, list[0].name);
    else pushId(w, s);
  }
  w.inp.value = '';
}

function insert(w, name) {
  w.inp.value = '';
  pushId(w, name);
  w.sel = null;
  changed(w);
  w.inp.focus();
  suggest(w);
}

function matches(q) {
  const s = q.toLowerCase();
  return ctx.vars.filter(v => v.name.toLowerCase().includes(s))
    .sort((a, b) => (b.name.toLowerCase().startsWith(s) - a.name.toLowerCase().startsWith(s)) || a.name.length - b.name.length);
}

function suggest(w, keepIdx) {
  const q = w.inp.value.trim();
  if (!q || !ID.test(q) || document.activeElement !== w.inp) { w.sug.hidden = true; return; }
  const list = matches(q).slice(0, 6);
  if (!keepIdx) w.sugIdx = 0;
  w.sug.hidden = !list.length;
  w.sug.innerHTML = list.map((v, i) => `<button type="button" class="${i === w.sugIdx ? 'on' : ''}" data-name="${esc(v.name)}">
    <span class="fx-tag">${esc(v.name)}${v.kind === 'fn' ? '( )' : ''}</span><b>${esc(v.shown ?? '')}</b></button>`).join('');
}

function draw(w) {
  w.toksEl.innerHTML = w.toks.map((t, i) => {
    const sel = w.sel === i ? ' sel' : '';
    const del = w.sel === i ? '<i class="fx-del" aria-label="Elimina">✕</i>' : '';
    if (t.t === 'id') { const k = find(t.v); return `<span class="fx-tok fx-tag${k ? '' : ' k-err'}${sel}" data-i="${i}">${esc(t.v)}${del}</span>`; }
    if (t.t === 'num') return `<span class="fx-tok fx-num${sel}" data-i="${i}">${esc(t.v.replace('.', ','))}${del}</span>`;
    return `<span class="fx-tok fx-op${sel}" data-i="${i}">${esc(OP_SHOW[t.v] || t.v)}${del}</span>`;
  }).join('');
  const f = join(w.toks);
  const r = f ? ctx.evaluate(f) : { ok: true, text: '' };
  w.res.className = 'fx-res ' + (r.ok ? '' : 'err');
  w.res.textContent = r.text || '';
}

function changed(w) {
  const f = join(w.toks);
  w.el.dataset.value = f;
  ctx.onChange(w.path, f);
  draw(w);
}

// Inserisce una variabile nell'ultimo campo formula usato (dall'elenco «Come si scrivono gli importi»).
export function insertName(name) {
  if (!last || !document.body.contains(last.el)) return false;
  insert(last, name);
  return true;
}
export const hasTarget = () => !!(last && document.body.contains(last.el));
