import { FIREBASE_CONFIG, ADMIN_PASSWORD_SHA256 } from './config.js';
import { sha256 } from './sha256.js';
import { createDB } from './db.js';
import * as E from './engine.js';
import { DEFAULT_TEMPLATES, BLANK_TEMPLATE, COLORS } from './templates.js';
import * as PWA from './pwa.js';
import { AVATARS, avatarHTML, avatarName, randomAvatar } from './avatars.js';
import * as FX from './formula.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { eur, seur } = E;
const clone = v => JSON.parse(JSON.stringify(v ?? null));

const st = {
  db: null, uid: null, route: 'home', code: null, s: null, loaded: false, unsub: null,
  modal: null, actAs: null, undo: null,
  templates: null, autoJoin: null, online: true, offlineTimer: null, toastFns: {},
};

/* =========================== Avvio e routing =========================== */
async function boot() {
  view('<div class="center-msg"><div class="spinner"></div><p>Connessione…</p></div>');
  try { st.db = await createDB(FIREBASE_CONFIG); st.uid = st.db.uid; }
  catch (e) {
    console.error(e);
    view(`<div class="center-msg"><h2>Connessione non riuscita</h2><p>${esc(e.message)}</p><p class="muted">Controlla la configurazione Firebase in js/config.js.</p></div>`);
    return;
  }
  addEventListener('hashchange', route);
  addEventListener('resize', () => applyOrient());
  st.db.onConnection(on => {
    clearTimeout(st.offlineTimer);
    // piccola tolleranza: all'avvio Firebase impiega un attimo a collegarsi
    if (on) setOnline(true); else st.offlineTimer = setTimeout(() => setOnline(false), 2500);
  });
  PWA.onInstallChange(() => { if (st.route === 'home') renderHome(); });
  const action = new URLSearchParams(location.search).get('action');
  if (action) history.replaceState(null, '', location.pathname + location.hash);
  route();
  if (action === 'new' && profile() && !location.hash.replace(/^#\/?/, '')) create();
}

function route() {
  const [r, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const code = (arg || '').toUpperCase();
  if (st.unsub && !(r === 's' && code === st.code)) { st.unsub(); st.unsub = null; st.s = null; st.code = null; }
  closeModal();
  $('#toasts').innerHTML = ''; st.undo = null;
  if (r === 'admin') return renderAdmin();
  // Senza profilo si passa prima dal «login» (nickname + animale); poi si torna dove si voleva andare.
  if (!profile()) return renderLogin(r === 's' && code ? code : null);
  if (r === 's' && code) return openSession(code);
  if (r === 'history') { go('#/'); return; }
  renderHome();
}
const go = h => { location.hash = h; };

function view(html) { $('#view').innerHTML = html; }

function setOnline(on) {
  if (st.online === on) return;
  st.online = on;
  document.body.classList.toggle('offline', !on);
  if (!on) PWA.buzz([20, 60, 20]);
  toast(on ? 'Connessione ripristinata' : 'Sei offline: le giocate partiranno appena torna la rete', on ? 'ok' : 'err');
}

function applyOrient() {
  const root = document.documentElement;
  root.style.setProperty('--vw', innerWidth + 'px');
  root.style.setProperty('--vh', innerHeight + 'px');
  const table = st.route === 'table';
  $('#app').classList.toggle('on-table', table);
  $('#app').classList.toggle('short', innerHeight < 460);
  PWA.keepAwake(table);
  PWA.lockOrientation('portrait'); // l'app si usa sempre in verticale
}

/* =========================== Utilità UI =========================== */
function toast(msg, type = '', opts = {}) {
  const el = document.createElement('div');
  if (opts.undo) document.querySelectorAll('#toasts .toast.u').forEach(t => t.remove());
  el.className = `toast ${type}${opts.undo ? ' u' : ''}`;
  let btn = opts.undo ? '<button data-act="undo">Annulla</button>' : '';
  if (opts.action) { const id = E.rid(5); st.toastFns[id] = () => { el.remove(); opts.action.fn(); }; btn = `<button data-act="toastFn" data-id="${id}">${esc(opts.action.label)}</button>`; }
  el.innerHTML = `<span>${esc(msg)}</span>${btn}`;
  $('#toasts').appendChild(el);
  const all = $('#toasts').children;
  while (all.length > 2) all[0].remove();
  if (type === 'err') PWA.buzz([30, 40, 30]);
  if (!opts.sticky) setTimeout(() => el.remove(), opts.undo ? 8000 : 3500);
}

// Finestra di conferma/inserimento al posto di confirm()/prompt() (che sul telefono sono brutti e non ruotano).
function ask({ title, text = '', ok = 'Conferma', danger = false, input = null }) {
  return new Promise(res => {
    const el = $('#ask');
    el.innerHTML = `<div class="backdrop"></div><div class="ask-box" role="alertdialog">
      <h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}
      ${input !== null ? `<input id="askIn" value="${esc(input)}" maxlength="20">` : ''}
      <div class="row-btns end"><button class="btn ghost" data-ask="0">Annulla</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ask="1">${esc(ok)}</button></div></div>`;
    const done = yes => { el.innerHTML = ''; el.onclick = null; res(input !== null ? (yes ? $('#askIn')?.value ?? '' : null) : yes); };
    el.onclick = e => {
      const b = e.target.closest('[data-ask]');
      if (b) { const v = b.dataset.ask === '1'; const val = input !== null && v ? el.querySelector('#askIn').value : null; el.innerHTML = ''; el.onclick = null; res(input !== null ? val : v); }
      else if (e.target.classList.contains('backdrop')) done(false);
    };
    setTimeout(() => el.querySelector('#askIn')?.select(), 60);
  });
}
const fail = e => { console.error(e); toast(e?.message || 'Operazione non riuscita', 'err'); };

function openModal(kind, data = {}, live = false) { st.modal = { kind, data, live }; $('#app').classList.add('has-modal'); renderModal(true); }
function closeModal() { st.modal = null; $('#app')?.classList.remove('has-modal'); const m = $('#modal'); if (m) m.innerHTML = ''; }
function renderModal(fresh = false) {
  if (!st.modal) return;
  const root = $('#modal');
  const old = root.querySelector('.sheet');
  const scroll = old && !fresh ? old.scrollTop : 0;
  const keep = {};
  if (!fresh) root.querySelectorAll('[id]').forEach(el => { if ('value' in el) keep[el.id] = el.value; });
  const { kind, data } = st.modal;
  let body;
  try { body = MODALS[kind](data); } catch (e) { console.error(e); body = `<p>Errore: ${esc(e.message)}</p>`; }
  const wide = ['editor', 'stats', 'host', 'ledger'].includes(kind) ? 'wide' : '';
  root.innerHTML = `<div class="backdrop" data-act="closeModal"></div>
    <div class="sheet ${wide}" role="dialog"><div class="grab" aria-hidden="true"></div><button class="x" data-act="closeModal" aria-label="Chiudi">✕</button>${body}</div>`;
  for (const [id, v] of Object.entries(keep)) { const el = root.querySelector('#' + CSS.escape(id)); if (el && el.type !== 'checkbox' && el.type !== 'radio') el.value = v; }
  root.querySelector('.sheet').scrollTop = scroll;
  if (kind === 'share') drawQR();
  if (root.querySelector('.fx')) FX.mountAll(root, fxContext());
}

const nm = id => st.s?.players?.[id]?.name || '—';
const hhmm = t => t ? new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
const dateStr = t => t ? new Date(t).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
const curGame = s => (s?.currentGame && s.games?.[s.currentGame]) || null;
const isHost = (s = st.s) => s?.hostId === st.uid;
const isDealer = (s = st.s) => s?.hand?.dealer === st.uid;
const sp = (p = '') => `sessions/${st.code}${p ? '/' + p : ''}`;
/* ---------- Profilo («login» locale: nickname + animale, resta salvato sul telefono) ---------- */
// In modalità demo ogni scheda è un giocatore diverso, quindi anche il profilo è per scheda.
const profStore = () => (st.db?.mode === 'local' ? sessionStorage : localStorage);
function profile() {
  try { const p = JSON.parse(profStore().getItem('pr-profile')); return p?.name ? p : null; } catch { return null; }
}
function setProfile(p) { profStore().setItem('pr-profile', JSON.stringify(p)); }
const myAv = () => profile()?.avatar || 'gatto';
const avOf = id => st.s?.players?.[id]?.avatar || 'gatto';

function avatarPicker(sel) {
  return `<div class="av-grid" role="radiogroup">${AVATARS.map(a => `<button class="av-pick ${a.id === sel ? 'on' : ''}" data-act="pickAv" data-id="${a.id}" role="radio" aria-checked="${a.id === sel}" aria-label="${esc(a.name)}">${avatarHTML(a.id, 56)}</button>`).join('')}</div>
    <p class="av-name" id="avName">${esc(avatarName(sel))}</p>`;
}
function pickAv(el) {
  st.avSel = el.dataset.id;
  el.closest('.av-grid').querySelectorAll('.av-pick').forEach(b => { const on = b.dataset.id === st.avSel; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  const n = $('#avName'); if (n) n.textContent = avatarName(st.avSel);
  const big = $('#avBig'); if (big) big.innerHTML = avatarHTML(st.avSel, 96);
  PWA.buzz(8);
}

function renderLogin(nextCode) {
  st.route = 'login'; applyOrient();
  st.avSel = st.avSel || randomAvatar();
  st.nextCode = nextCode;
  const legacy = localStorage.getItem('pr-name') || '';
  view(`<div class="page login">
    ${demoBanner()}
    <div class="logo small">
      <h1>Piatto<span>Ricco</span></h1>
      <p>${nextCode ? `Ti stanno aspettando al tavolo <b>#${esc(nextCode)}</b>.<br>Prima presentati:` : 'Il conto del tavolo, sempre in ordine.'}</p>
    </div>
    <div class="login-card">
      <div class="av-big" id="avBig">${avatarHTML(st.avSel, 96)}</div>
      <label class="field"><span>Il tuo nickname</span><input id="nm" maxlength="20" value="${esc(legacy)}" placeholder="Es. Marco" autocomplete="nickname" enterkeyhint="go"></label>
      <h4>Scegli il tuo animale</h4>
      ${avatarPicker(st.avSel)}
      <button class="btn primary big" data-act="login">Entra</button>
    </div>
  </div>`);
}
function login() {
  const name = ($('#nm').value || '').trim().slice(0, 20);
  if (!name) { $('#nm').focus(); return toast('Scegli un nickname', 'err'); }
  setProfile({ name, avatar: st.avSel || randomAvatar() });
  PWA.buzz([10, 40, 10]);
  if (st.nextCode) { st.autoJoin = st.nextCode; const c = st.nextCode; st.nextCode = null; return openSession(c); }
  renderHome();
}

function profileModal() {
  const p = profile();
  st.avSel = st.avSel && st.modal?.data?.touched ? st.avSel : p.avatar;
  return `<h3>Il tuo profilo</h3>
    <div class="av-big" id="avBig">${avatarHTML(st.avSel, 96)}</div>
    <label class="field"><span>Nickname</span><input id="pnm" maxlength="20" value="${esc(p.name)}"></label>
    <h4>Animale</h4>
    ${avatarPicker(st.avSel)}
    <p class="hint">Il nuovo nome e l'animale compaiono anche nei tavoli ancora aperti.</p>
    <button class="btn primary big" data-act="saveProfile">Salva</button>
    <button class="btn ghost big logout" data-act="logout">Esci dal profilo</button>`;
};
async function saveProfile() {
  const name = ($('#pnm').value || '').trim().slice(0, 20);
  if (!name) return toast('Il nickname non può essere vuoto', 'err');
  const avatar = st.avSel || myAv();
  setProfile({ name, avatar });
  closeModal();
  // aggiorna nome e animale nei tavoli non ancora chiusi
  const open = Object.values(loadHist()).filter(x => !x.ended);
  await Promise.all(open.map(x => st.db.update(`sessions/${x.code}/players/${st.uid}`, { name, avatar }).catch(() => {})));
  toast('Profilo aggiornato', 'ok');
  if (st.route === 'home') renderHome();
}
async function logout() {
  if (!(await ask({ title: 'Uscire dal profilo?', text: 'Al prossimo avvio sceglierai di nuovo nickname e animale. Lo storico delle sessioni resta su questo telefono.', ok: 'Esci' }))) return;
  profStore().removeItem('pr-profile');
  closeModal();
  st.avSel = null;
  renderLogin(null);
}
const demoBanner = () => st.db?.mode === 'local'
  ? '<div class="demo">Modalità demo: i dati restano in questo browser. Apri più schede per simulare più giocatori. Per giocare davvero configura Firebase (vedi README).</div>' : '';

/* =========================== Home =========================== */
function renderHome() {
  st.route = 'home'; applyOrient();
  const p = profile();
  const list = Object.values(loadHist()).sort((a, b) => (b.date || 0) - (a.date || 0));
  const openOnes = list.filter(x => !x.ended);
  const tot = list.filter(x => x.ended).reduce((a, x) => a + x.myBal, 0);
  view(`<div class="page dash">
    ${demoBanner()}
    <header class="dash-top">
      <button class="me-btn" data-act="profile">${avatarHTML(p.avatar, 46)}<span><small>Ciao,</small><b>${esc(p.name)}</b></span></button>
      <button class="icon-btn" data-act="profile" aria-label="Impostazioni profilo">⚙</button>
    </header>

    <section class="dash-card">
      <button class="btn primary big" data-act="create">＋ Crea una sessione</button>
      <div class="or">oppure entra con il codice</div>
      <div class="join-row">
        <input id="code" maxlength="6" placeholder="CODICE" autocapitalize="characters" spellcheck="false" enterkeyhint="go">
        <button class="btn" data-act="joinCode">Entra</button>
      </div>
    </section>

    ${openOnes.length ? `<h3 class="dash-h">Tavoli aperti</h3>
      <ul class="hist">${openOnes.map(x => histRow(x)).join('')}</ul>` : ''}

    <h3 class="dash-h">Le mie sessioni ${list.some(x => x.ended) ? `<span class="tot ${tot > 0 ? 'pos' : tot < 0 ? 'neg' : ''}">${seur(tot)}</span>` : ''}</h3>
    ${list.some(x => x.ended) ? `<ul class="hist">${list.filter(x => x.ended).map(x => histRow(x)).join('')}</ul>`
      : '<p class="muted empty-hist">Qui compariranno le serate a cui partecipi. Il saldo in alto è la somma di tutte quelle chiuse.</p>'}

    ${installHTML()}
    <a class="admin-link" href="#/admin">Pannello admin</a>
  </div>`);
}

function histRow(x) {
  return `<li data-act="histOpen" data-code="${esc(x.code)}">
    <div><b>${dateStr(x.date)}</b> <small>#${esc(x.code)} · ${x.ended ? 'chiusa' : '<em class="tag">in corso</em>'}</small>
    <small>${x.players.length} giocatori · ${esc(x.games.join(', ') || 'nessun gioco')}</small></div>
    <span class="amt ${x.myBal > 0 ? 'pos' : x.myBal < 0 ? 'neg' : ''}">${seur(x.myBal)}</span></li>`;
}

function installHTML() {
  if (PWA.isStandalone()) return '';
  if (PWA.canInstall()) return '<button class="btn install" data-act="install"><span>📲</span> Installa PiattoRicco sul telefono</button>';
  return '<button class="btn ghost install" data-act="installHelp"><span>📲</span> Come installare l\'app</button>';
}

async function create() {
  const p = profile();
  if (!p) return renderLogin(null);
  const name = p.name;
  try {
    let code;
    for (let i = 0; i < 8; i++) { code = E.makeCode(); if (!(await st.db.get(`sessions/${code}/code`))) break; }
    const now = Date.now();
    await st.db.set(`sessions/${code}`, {
      code, createdAt: now, hostId: st.uid, status: 'lobby',
      players: { [st.uid]: { name, avatar: p.avatar, seat: 1, status: 'active', joinedAt: now } },
      hand: { n: 1, dealer: st.uid, base: 0 },
    });
    go('#/s/' + code);
  } catch (e) { fail(e); }
}

function joinCode() {
  const code = ($('#code').value || '').trim().toUpperCase();
  if (!code) return toast('Inserisci il codice della sessione', 'err');
  st.autoJoin = code;
  go('#/s/' + code);
}

/* =========================== Sessione =========================== */
function openSession(code) {
  st.route = 'table';
  if (st.unsub && st.code === code) return renderSession();
  st.code = code; st.loaded = false; st.s = null;
  applyOrient();
  view('<div class="center-msg"><div class="spinner"></div><p>Apro il tavolo…</p></div>');
  st.unsub = st.db.sub(sp(), (s, err) => {
    st.loaded = true; st.s = s;
    if (err) return view(`<div class="center-msg"><h2>Accesso negato</h2><p>${esc(err.message)}</p></div>`);
    renderSession();
    if (st.modal?.live) renderModal();
  });
}

function renderSession() {
  const s = st.s;
  st.route = 'table';
  if (!st.loaded) return;
  if (!s) {
    applyOrient();
    return view(`<div class="center-msg"><h2>Sessione non trovata</h2><p>Il codice <b>${esc(st.code)}</b> non corrisponde a nessun tavolo.</p><button class="btn" data-act="go" data-to="#/">Torna all'inizio</button></div>`);
  }
  saveHistory(s);
  const me = s.players?.[st.uid];
  if (s.status === 'ended') { if (st.route === 'table') { $('#toasts').innerHTML = ''; st.undo = null; } st.route = 'ended'; applyOrient(); return renderEnded(s); }
  if (!me) {
    if (st.autoJoin === s.code && profile()) { st.autoJoin = null; join(); return; }
    st.route = 'join'; applyOrient(); return renderJoin(s);
  }
  applyOrient();
  renderTable(s);
}

function renderJoin(s) {
  const host = nm(s.hostId);
  view(`<div class="page home">
    ${demoBanner()}
    <div class="logo small"><h1>Tavolo #${esc(s.code)}</h1><p>Ospitato da ${esc(host)} · ${E.seated(s).length} giocatori</p></div>
    <div class="join-me">${avatarHTML(myAv(), 72)}<b>${esc(profile().name)}</b></div>
    <div class="join-who">${E.seated(s).map(p => `<span title="${esc(p.name)}">${avatarHTML(p.avatar || 'gatto', 34)}</span>`).join('')}</div>
    <button class="btn primary big" data-act="join">Siediti al tavolo</button>
    ${s.status === 'playing' ? '<p class="muted center">Il gioco è già iniziato: l\'host ti farà sedere al posto giusto.</p>' : ''}
    <button class="btn ghost" data-act="go" data-to="#/">Annulla</button>
  </div>`);
}

async function join() {
  const p = profile();
  if (!p) return renderLogin(st.code);
  const name = p.name;
  const s = st.s;
  const lobby = s.status === 'lobby';
  const seat = Math.max(0, ...Object.values(s.players || {}).map(p => p.seat || 0)) + 1;
  try {
    await st.db.update(sp(`players/${st.uid}`), { name, avatar: p.avatar, seat, status: lobby ? 'active' : 'waiting', wantsIn: lobby ? null : true, joinedAt: Date.now() });
    if (!lobby) toast('Richiesta inviata all\'host');
  } catch (e) { fail(e); }
}

/* =========================== Tavolo =========================== */
function renderTable(s) {
  const me = s.players[st.uid];
  const game = curGame(s);
  const bal = E.balances(s);
  const requests = E.seated(s).filter(p => p.wantsIn).length;
  const host = isHost(s);
  view(`<div class="table-screen P">
    <header class="topbar">
      <button class="chip code" data-act="share" title="Invita"><i class="net"></i>#${esc(s.code)}</button>
      <div class="title">${game ? `<b>${esc(game.name)}</b><span>Mano ${s.hand?.n || 1}</span>` : '<b>In attesa del gioco</b>'}</div>
      <button class="menu-btn" data-act="menu" aria-label="Menu"><span class="burger"><i></i><i></i><i></i></span><span>Menu</span>${host && requests ? `<em class="badge">${requests}</em>` : ''}</button>
    </header>
    <main class="felt-area"><div class="rail-wood"><div class="felt"></div>${seatsHTML(s, bal)}${centerHTML(s, game)}</div></main>
    <footer class="dock">${walletHTML(bal[st.uid] || 0, me)}${actionsHTML(s, game, me)}</footer>
  </div>`);
}

function livesHTML(s, game, pid) {
  const max = E.startLives(game);
  if (!max) return '';
  const l = E.livesOf(s, game, pid);
  if (l <= 0) return '<span class="lives out">fuori</span>';
  const show = Math.max(l, max);
  return `<span class="lives">${show <= 6 ? Array.from({ length: show }, (_, i) => `<i class="${i < l ? 'on' : ''}">♥</i>`).join('') : `<i class="on">♥</i>×${l}`}</span>`;
}

function seatsHTML(s, bal) {
  const list = E.atTable(s);
  const game = curGame(s);
  const i0 = list.findIndex(p => p.id === st.uid);
  const order = i0 >= 0 ? [...list.slice(i0), ...list.slice(0, i0)] : list;
  const n = order.length;
  return order.map((p, i) => {
    // Io sempre in basso, poi in senso antiorario (come si gioca a carte in Italia).
    const th = Math.PI / 2 - i * 2 * Math.PI / n;
    const x = 50 + 50 * Math.cos(th), y = 50 + 50 * Math.sin(th);
    const b = bal[p.id] || 0;
    const dead = game && E.startLives(game) && E.livesOf(s, game, p.id) <= 0;
    const cls = ['seat', p.id === st.uid && 'me', (p.status === 'sitout' || dead) && 'out', p.id === s.hand?.dealer && 'dealer'].filter(Boolean).join(' ');
    return `<div class="${cls}" style="left:${x}%;top:${y}%">
      ${p.id === s.hand?.dealer ? '<span class="dealer-chip" title="Cartaro">C</span>' : ''}
      ${avatarHTML(p.avatar || 'gatto', 30, 'seat-av')}
      <b>${esc(p.name)}${p.id === s.hostId ? ' <span class="crown">★</span>' : ''}</b>
      <span class="bal ${b > 0 ? 'pos' : b < 0 ? 'neg' : ''}">${seur(b)}</span>
      ${game && p.status !== 'sitout' ? livesHTML(s, game, p.id) : ''}
      ${p.status === 'sitout' ? '<em>sit out</em>' : p.guest ? '<em>senza app</em>' : ''}
    </div>`;
  }).join('');
}

function pendingHTML(s, big) {
  const g = s.pendingGame;
  if (!g) return '';
  if (!isHost(s)) return `<p class="next">${big ? '' : 'Prossimo gioco: '}<b>${esc(g.name)}</b>${big ? '<br>' : ' · '}in attesa che ${esc(nm(s.hostId))} lo avvii</p>`;
  return `<div class="pending ${big ? 'big' : ''}">
    ${big ? '' : `<span>Prossimo: <b>${esc(g.name)}</b></span>`}
    <button class="btn primary ${big ? 'big' : 'sm'}" data-act="startPending">▶ Avvia ${big ? 'gioco' : ''}</button>
    <button class="btn ${big ? '' : 'sm'}" data-act="editPending">⚙ Impostazioni</button>
    <button class="btn ghost ${big ? '' : 'sm'}" data-act="${big ? 'newGame' : 'cancelPending'}">${big ? 'Cambia gioco' : '✕'}</button>
  </div>`;
}

function centerHTML(s, game) {
  const pot = E.pot(s);
  if (!game) {
    const g = s.pendingGame;
    return `<div class="felt-center">
      <div class="game-name">${g ? esc(g.name) : 'PiattoRicco'}</div>
      ${g ? pendingHTML(s, true)
        : isHost(s) ? `<p>Quando ci siete tutti, scegli il gioco.</p><button class="btn primary" data-act="newGame">Scegli il gioco</button>`
        : `<p>In attesa che ${esc(nm(s.hostId))} scelga il gioco…</p>`}
      ${pot ? `<div class="pot-lbl">nel piatto ${eur(pot)}</div>` : ''}
    </div>`;
  }
  return `<div class="felt-center">
    <div class="game-name">${esc(game.name)}</div>
    <div class="chips">${chipsHTML(pot)}</div>
    <div class="pot-amt">${eur(pot)}</div>
    <div class="pot-lbl">piatto${s.hand?.base ? ` · base mano ${eur(s.hand.base)}` : ''}</div>
    ${s.hand?.dealer ? `<div class="pot-lbl dl">cartaro: <b>${esc(nm(s.hand.dealer))}</b></div>` : ''}
    ${s.pendingGame ? `<div class="pot-lbl">poi: <b>${esc(s.pendingGame.name)}</b></div>` : ''}
  </div>`;
}

function chipsHTML(c) {
  if (c <= 0) return '<span class="no-chips">vuoto</span>';
  const den = [[2000, 'k'], [1000, 'b'], [500, 'g'], [100, 'r'], [50, 'w'], [10, 'y']];
  let r = c; const stacks = [];
  for (const [d, col] of den) { const n = Math.floor(r / d); r -= n * d; if (n) stacks.push([col, n]); }
  if (r > 0) stacks.push(['y', 1]);
  return stacks.slice(0, 5).map(([col, n]) =>
    `<div class="stack">${Array.from({ length: Math.min(n, 8) }, (_, i) => `<i class="chip-c ${col}" style="bottom:${i * 4}px"></i>`).join('')}</div>`).join('');
}

function moneyHTML(c) {
  if (c === 0) return '<div class="money"><span class="nada">pari</span></div>';
  if (c < 0) return `<div class="money"><div class="iou"><small>PAGHERÒ</small><b>${eur(-c)}</b></div></div>`;
  const den = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10];
  let r = c; const items = [];
  for (const d of den) { let n = Math.floor(r / d); r -= n * d; while (n-- > 0) items.push(d); }
  const notes = items.filter(d => d >= 500), coins = items.filter(d => d < 500);
  const shownN = notes.slice(0, 7), shownC = coins.slice(0, 6);
  const more = notes.length - shownN.length + coins.length - shownC.length;
  return `<div class="money">
    <div class="notes">${shownN.map((d, i) => `<span class="note n${d / 100}" style="--i:${i}">${d / 100}<small>€</small></span>`).join('')}</div>
    <div class="coins">${shownC.map(d => `<span class="coin ${d >= 100 ? 'bi' : 'au'}">${d >= 100 ? d / 100 : d}</span>`).join('')}${more > 0 ? `<span class="more">+${more}</span>` : ''}</div>
  </div>`;
}

function walletHTML(c, me) {
  return `<div class="wallet" data-act="ranking" title="Classifica">
    ${moneyHTML(c)}
    <div class="wallet-amt ${c > 0 ? 'pos' : c < 0 ? 'neg' : ''}">${seur(c)}</div>
    <div class="wallet-lbl">${esc(me.name)} · ${me.status === 'active' ? 'il tuo saldo' : me.status === 'sitout' ? 'sit out' : 'fuori dal tavolo'}</div>
  </div>`;
}

// Tutto ciò che non serve in modo rapido sta nel menu che sale dal basso.
function menuModal() {
  const s = st.s, me = s.players[st.uid], host = isHost(s), game = curGame(s);
  const bal = E.balances(s)[st.uid] || 0;
  const requests = E.seated(s).filter(p => p.wantsIn).length;
  const t = (act, ic, lbl, opts = {}) => `<button class="tile${opts.cls ? ' ' + opts.cls : ''}" data-act="${act}"${opts.close ? ' data-close="1"' : ''}>
    <i>${ic}</i><span>${lbl}</span>${opts.badge ? `<em class="badge">${opts.badge}</em>` : ''}</button>`;
  const sit = me.status === 'active' ? t('sitout', '⏸', 'Sit out', { close: true })
    : me.wantsIn ? t('cancelReq', '⏳', 'Annulla richiesta', { close: true }) : t('askIn', '▶', 'Chiedi di rientrare', { close: true });
  return `<div class="menu-head">
      ${avatarHTML(me.avatar || 'gatto', 48)}
      <div><b>${esc(me.name)}</b>${host ? ' <span class="crown">★ host</span>' : ''}<small>${me.status === 'active' ? 'al tavolo' : me.status === 'sitout' ? 'in sit out' : 'fuori dal tavolo'} · #${esc(s.code)}</small></div>
      <span class="amt ${bal > 0 ? 'pos' : bal < 0 ? 'neg' : ''}">${seur(bal)}</span>
    </div>
    ${host ? `<h4>Host</h4><div class="menu-grid">
      ${t('host', '⚙', 'Pannello host', { badge: requests, cls: requests ? 'hl' : '' })}
      ${t('newGame', '🃏', game || s.pendingGame ? 'Cambia gioco' : 'Scegli il gioco')}
      ${game ? t('editGame', '🎛', 'Impostazioni gioco') : ''}
      ${game ? t('passDealer', '🔁', 'Passa il cartaro', { close: true }) : ''}
      ${game ? t('vars', '🧮', 'Variabili') : ''}
    </div>` : ''}
    <h4>Tavolo</h4>
    <div class="menu-grid">
      ${t('ledger', '🧾', 'Giocate')}
      ${t('ranking', '🏆', 'Classifica')}
      ${t('stats', '📊', 'Statistiche')}
      ${t('games', '🎲', 'Giochi')}
      ${t('rules', '📜', 'Regole')}
      ${t('share', '🔗', 'Invita')}
    </div>
    <h4>Io</h4>
    <div class="menu-grid">
      ${sit}
      ${t('leave', '⎋', 'Esci dal tavolo', { close: true })}
    </div>`;
};

function canPick(s = st.s) { return isHost(s) || isDealer(s); }
function actor(s = st.s) {
  const act = E.active(s);
  if (canPick(s) && act.some(p => p.id === st.actAs)) return st.actAs;
  if (act.some(p => p.id === st.uid)) return st.uid;
  return canPick(s) ? act[0]?.id || st.uid : st.uid;
}

function actionsHTML(s, game, me) {
  if (!game || s.status !== 'playing')
    return `<div class="actions empty">${isHost(s) ? 'Scegli il gioco per far comparire i pulsanti.' : 'In attesa del gioco…'}</div>`;
  const host = isHost(s), pick = canPick(s);
  const all = E.toArr(game.actions).map((a, i) => ({ ...a, i }));
  const acts = all.filter(a => a.who === 'host' ? host : a.who === 'dealer' ? pick : (me.status === 'active' || pick));
  if (!acts.length)
    return `<div class="actions empty">${me.status === 'sitout' ? 'Sei in sit out: premi «Rientra» per tornare in gioco.' : 'Sei fuori dal tavolo: l\'host ti farà sedere.'}</div>`;
  const who = actor(s);
  const picker = pick ? `<label class="actas">Giocata per
      <select id="actas" data-change="actas">${E.active(s).map(p => `<option value="${p.id}" ${p.id === who ? 'selected' : ''}>${esc(p.name)}${p.id === st.uid ? ' (io)' : ''}</option>`).join('')}</select>
    </label>` : '';
  const dealer = s.hand?.dealer;
  const next = host && s.pendingGame ? `<div class="pending-strip"><span>Prossimo: <b>${esc(s.pendingGame.name)}</b></span>
      <button class="btn primary sm" data-act="startPending">▶ Avvia</button><button class="btn sm" data-act="editPending" aria-label="Impostazioni">⚙</button><button class="btn ghost sm" data-act="cancelPending" aria-label="Annulla">✕</button></div>` : '';
  return `<div class="actions">${next}${picker}<div class="act-grid">${acts.map(a => {
    const vsDealer = E.toArr(a.steps).some(x => x.kind === 'to_dealer' || x.kind === 'from_dealer');
    const dis = vsDealer && who === dealer && a.who === 'all';
    const used = E.usedThisHand(s, game, a, who);
    const off = !E.available(s, game, a, who);
    return `<button class="act c-${esc(a.color || 'green')}${used ? ' used' : ''}${off ? ' off' : ''}" data-act="doAction" data-i="${a.i}" ${dis || used || off ? 'disabled' : ''}>${used ? '✓ ' : ''}${esc(a.label)}</button>`;
  }).join('')}</div></div>`;
}

/* ---------- Esecuzione pulsanti ---------- */
function doAction(el) {
  const s = st.s, game = curGame(s);
  const a = E.toArr(game?.actions)[+el.dataset.i];
  if (!a) return;
  const who = actor(s);
  if (a.who === 'host' && !isHost(s)) return toast('Solo l\'host può usare questo pulsante', 'err');
  if (a.who === 'dealer' && !canPick(s)) return toast('Solo il cartaro o l\'host', 'err');
  if (!E.available(s, game, a, who)) return toast(`«${a.label}» non è disponibile adesso`, 'err');
  if (E.usedThisHand(s, game, a, who)) return toast(`${who === st.uid ? 'Hai' : nm(who) + ' ha'} già usato «${a.label}» in questa mano`, 'err');
  if (E.usesInput(a)) return openModal('amount', { i: +el.dataset.i, actor: who });
  exec(a, who, 0);
}

async function exec(a, who, inputCents) {
  const s = st.s, game = curGame(s);
  let plan;
  try { plan = E.planAction(s, game, a, who, inputCents); } catch (e) { return toast(e.message, 'err'); }
  const upd = {}, keys = [];
  const t = Date.now(), h = s.hand?.n || 1, grp = E.rid(6);
  plan.entries.forEach((e, j) => {
    const k = st.db.newKey(sp('ledger'));
    keys.push(k);
    upd['ledger/' + k] = { ...e, t: t + j, g: s.currentGame, h, by: st.uid, lbl: a.label, grp, act: a.id || null, who };
  });
  const prevHand = s.hand || null;
  if (E.stable(plan.hand) !== E.stable(prevHand)) upd.hand = plan.hand;
  if (!Object.keys(upd).length) return toast('Nessun movimento da registrare');
  // Non si aspetta la conferma del server: offline Firebase applica subito in locale e invia dopo.
  st.db.update(sp(), upd).catch(fail);
  PWA.buzz(15);
  st.undo = { keys, prevHand, newHand: upd.hand || null, exp: Date.now() + 8000 };
  const tot = plan.entries.reduce((x, e) => x + e.a, 0);
  toast(`${a.label}${who !== st.uid ? ' · ' + nm(who) : ''}${tot ? ' · ' + eur(tot) : ''}`, 'ok', { undo: true });
}

async function undo() {
  const u = st.undo;
  if (!u || Date.now() > u.exp) return toast('Troppo tardi per annullare: chiedi all\'host');
  st.undo = null;
  const upd = {};
  u.keys.forEach(k => { upd[`ledger/${k}/v`] = true; });
  if (u.newHand && E.stable(st.s.hand) === E.stable(u.newHand)) upd.hand = u.prevHand;
  try { await st.db.update(sp(), upd); toast('Giocata annullata'); } catch (e) { fail(e); }
}

/* =========================== Pannelli =========================== */
const MODALS = {};
MODALS.menu = menuModal;
MODALS.profile = profileModal;

MODALS.vars = () => {
  const s = st.s, g = curGame(s);
  if (!g) return '<h3>Variabili</h3><p class="muted">Nessun gioco in corso.</p>';
  const v0 = E.vars(s, g);
  const rows = E.toArr(g.actions).map(a => {
    let inp = 0, note = '';
    if (E.usesInput(a)) { try { inp = Math.round(E.evalExpr(a.input || '1', v0) * 100); } catch {} note = ` · con input = ${eur(inp)}`; }
    const steps = E.toArr(a.steps).map(st2 => {
      const K = E.KINDS[st2.kind];
      if (!K?.amt) return `<li><span>${esc(K?.label || '?')}</span></li>`;
      let val;
      try { val = eur(Math.round(Math.max(0, E.evalExpr(st2.amount, E.vars(s, g, inp))) * 100)); } catch (e) { val = '⚠ ' + e.message; }
      return `<li><span>${esc(K.label)} <code>${esc(st2.amount)}</code></span><b>${esc(val)}</b></li>`;
    }).join('');
    return `<div class="var-act"><span class="act mini c-${esc(a.color)}">${esc(a.label)}</span><small>${esc(E.WHO[a.who] || '')}${note}</small><ul>${steps}</ul></div>`;
  }).join('');
  return `<h3>Variabili · ${esc(g.name)}</h3>
    <p class="muted">Mano ${s.hand?.n || 1} · cartaro ${esc(nm(s.hand?.dealer))}. I valori si aggiornano da soli a ogni giocata.</p>
    <h4>Valori attuali</h4>
    ${varTable(g, false)}
    ${E.startLives(g) ? `<h4>Vite</h4><div class="var-list">${E.active(s).map(p => `<div class="var-row"><span class="who row">${avatarHTML(p.avatar || 'gatto', 26)}<b>${esc(p.name)}</b></span><small></small><b>${E.livesOf(s, g, p.id)} / ${E.startLives(g)}</b></div>`).join('')}</div>` : ''}
    <h4>Cosa sposterebbe ora ogni pulsante</h4>
    ${rows}`;
};

MODALS.amount = d => {
  const s = st.s, g = curGame(s), a = E.toArr(g.actions)[d.i];
  const v = E.vars(s, g);
  let def = 1, max = null;
  try { def = E.evalExpr(a.input || '1', v) || 1; } catch {}
  try { if (a.inputMax) max = E.evalExpr(a.inputMax, v) || null; } catch {}
  const quick = [...new Set([def, def * 2, def * 3, max].filter(x => x && (!max || x <= max)))];
  return `<h3>${esc(a.label)}</h3>
    <p class="muted">Giocata per <b>${esc(nm(d.actor))}</b>. Quanto?</p>
    <div class="amount-in">
      <button class="btn round" data-act="amtStep" data-d="-0.5">−</button>
      <input id="amt" type="number" inputmode="decimal" step="0.5" min="0" value="${def}">
      <button class="btn round" data-act="amtStep" data-d="0.5">+</button>
    </div>
    <div class="quick">${quick.map(x => `<button class="chip" data-act="amtSet" data-v="${x}">${eur(Math.round(x * 100))}</button>`).join('')}</div>
    ${max ? `<p class="muted center">Massimo ${eur(Math.round(max * 100))}</p>` : ''}
    <button class="btn primary big" data-act="amtOk">Conferma</button>`;
};

function amtOk() {
  const d = st.modal.data, s = st.s, g = curGame(s), a = E.toArr(g.actions)[d.i];
  const val = parseFloat(String($('#amt').value).replace(',', '.'));
  if (!(val > 0)) return toast('Inserisci un importo valido', 'err');
  let max = null;
  try { if (a.inputMax) max = E.evalExpr(a.inputMax, E.vars(s, g)); } catch {}
  if (max && val > max + 1e-9) return toast(`Il massimo è ${eur(Math.round(max * 100))}`, 'err');
  closeModal();
  exec(a, d.actor, Math.round(val * 100));
}

MODALS.install = () => PWA.isIOS() ? `<h3>Installa su iPhone</h3>
  <ol class="steps-help">
    <li>Apri questa pagina con <b>Safari</b>.</li>
    <li>Tocca <b>Condividi</b> <span class="ios-share">⬆︎</span> nella barra in basso.</li>
    <li>Scorri e scegli <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b>.</li>
  </ol>
  <p class="muted">PiattoRicco si aprirà a tutto schermo come un'app, anche senza rete.</p>`
  : `<h3>Installa l'app</h3>
  <ol class="steps-help">
    <li>Apri il menu del browser <b>⋮</b>.</li>
    <li>Scegli <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.</li>
  </ol>
  <p class="muted">Con Chrome su Android comparirà anche il pulsante «Installa» direttamente qui.</p>`;

MODALS.rules = () => {
  const g = curGame(st.s) || st.s?.pendingGame;
  if (!g) return '<h3>Regole</h3><p class="muted">Nessun gioco in corso.</p>';
  const defs = E.toArr(g.defs);
  return `<h3>${esc(g.name)}</h3>
    <div class="rules">${esc(g.rules || 'Nessuna regola scritta per questo gioco.')}</div>
    <h4>Impostazioni del tavolo</h4>
    <ul class="kv">${defs.map(d => `<li><span>${esc(d.label || d.key)}</span><b>${esc(g.settings?.[d.key] ?? d.def)}</b></li>`).join('')}
      <li><span>Rotazione cartaro</span><b>${g.rotation === 'mano' ? 'automatica a ogni mano' : 'manuale'}</b></li>
      ${E.startLives(g) ? `<li><span>Vite per giocatore</span><b>${E.startLives(g)}</b></li>` : ''}</ul>
    <h4>Pulsanti</h4>
    <ul class="btn-desc">${E.toArr(g.actions).map(a => `<li><span class="act mini c-${esc(a.color)}">${esc(a.label)}</span>
      <small>${E.WHO[a.who] || ''} — ${E.toArr(a.steps).map(E.describeStep).map(esc).join(' → ')}</small></li>`).join('')}</ul>`;
};

MODALS.ledger = d => {
  const s = st.s, host = isHost(s) && s.status !== 'ended';
  let list = E.entries(s, true).reverse();
  if (d.mine) list = list.filter(e => e.from === st.uid || e.to === st.uid);
  const gname = id => s.games?.[id]?.name || '';
  const flow = e => e.k === 'in' ? `${esc(nm(e.from))} → piatto` : e.k === 'out' ? `piatto → ${esc(nm(e.to))}` : `${esc(nm(e.from))} → ${esc(nm(e.to))}`;
  return `<h3>Giocate</h3>
    <div class="tabs"><button class="${d.mine ? '' : 'on'}" data-act="ledgerTab" data-v="0">Tutte</button><button class="${d.mine ? 'on' : ''}" data-act="ledgerTab" data-v="1">Solo mie</button></div>
    ${list.length ? `<ul class="ledger">${list.map(e => {
      const mine = e.from === st.uid ? 'neg' : e.to === st.uid ? 'pos' : '';
      return `<li class="${e.v ? 'void' : ''}">
        <span class="t">${hhmm(e.t)}</span>
        <span class="what"><b>${esc(e.lbl || '')}</b><small>${esc(gname(e.g))} · mano ${e.h || 1} · ${flow(e)}</small></span>
        <span class="amt ${mine}">${eur(e.a)}</span>
        ${host && !e.v ? `<button class="mini-x" data-act="voidEntry" data-k="${e.id}" title="Annulla">✕</button>` : '<span></span>'}
      </li>`;
    }).join('')}</ul>` : '<p class="muted">Ancora nessuna giocata.</p>'}`;
};

MODALS.games = () => {
  const s = st.s;
  const st2 = E.stats(s);
  const games = Object.entries(s.games || {}).map(([id, g]) => ({ id, ...g })).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  return `<h3>Giochi della sessione</h3>
    ${isHost(s) && s.status !== 'ended' ? '<div class="row-btns"><button class="btn primary" data-act="newGame">Scegli un altro gioco</button>' + (curGame(s) ? '<button class="btn" data-act="editGame">Modifica impostazioni</button>' : '') + '</div>' : ''}
    ${games.length ? `<ul class="games">${games.map(g => {
      const G = st2.G[g.id];
      const my = st2.P[st.uid]?.byGame[g.id] || 0;
      return `<li class="${g.id === s.currentGame && s.status === 'playing' ? 'current' : ''}">
        <div><b>${esc(g.name)}</b>${g.id === s.currentGame && s.status === 'playing' ? ' <em class="tag">in corso</em>' : ''}
        <small>${hhmm(g.startedAt)}${g.endedAt ? '–' + hhmm(g.endedAt) : ''} · ${G ? G.hands.size : 0} mani · ${eur(G?.volume || 0)} movimentati</small>
        <small>${E.toArr(g.defs).map(df => `${esc(df.label || df.key)}: ${esc(g.settings?.[df.key] ?? df.def)}`).join(' · ')}</small></div>
        <span class="amt ${my > 0 ? 'pos' : my < 0 ? 'neg' : ''}">${seur(my)}</span>
      </li>`;
    }).join('')}</ul>` : '<p class="muted">Nessun gioco ancora.</p>'}`;
};

MODALS.ranking = () => {
  const s = st.s, bal = E.balances(s), pot = E.pot(s);
  const rows = E.seated(s).map(p => ({ ...p, b: bal[p.id] || 0 })).sort((a, b) => b.b - a.b);
  const maxAbs = Math.max(1, ...rows.map(r => Math.abs(r.b)));
  return `<h3>Classifica</h3>
    <ol class="ranking">${rows.map((r, i) => `<li class="${r.id === st.uid ? 'me' : ''}">
      <span class="pos-n">${['🥇', '🥈', '🥉'][i] || i + 1}</span>
      <span class="who row">${avatarHTML(r.avatar || 'gatto', 30)}<span><b>${esc(r.name)}</b>${r.status !== 'active' ? `<small>${r.status === 'sitout' ? 'sit out' : 'fuori'}</small>` : ''}</span></span>
      <span class="bar"><i class="${r.b >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(r.b) / maxAbs * 50}%;${r.b >= 0 ? 'left:50%' : 'right:50%'}"></i></span>
      <span class="amt ${r.b > 0 ? 'pos' : r.b < 0 ? 'neg' : ''}">${seur(r.b)}</span>
    </li>`).join('')}</ol>
    ${pot ? `<p class="muted center">Nel piatto: ${eur(pot)}</p>` : ''}`;
};

MODALS.stats = () => {
  const s = st.s, S = E.stats(s);
  const players = E.seated(s);
  const games = Object.entries(s.games || {}).map(([id, g]) => ({ id, ...g })).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
  const dur = (s.endedAt || Date.now()) - (s.createdAt || Date.now());
  const hm = `${Math.floor(dur / 3600000)}h ${String(Math.floor(dur / 60000) % 60).padStart(2, '0')}m`;
  return `<h3>Statistiche</h3>
    <div class="tiles">
      <div><b>${S.hands}</b><span>mani giocate</span></div>
      <div><b>${games.length}</b><span>giochi</span></div>
      <div><b>${eur(S.volume)}</b><span>movimentati</span></div>
      <div><b>${hm}</b><span>durata</span></div>
    </div>
    <h4>Giocatori</h4>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Giocatore</th><th>Saldo</th><th>Vinto</th><th>Pagato</th><th>Mani</th><th>Mano migliore</th><th>Mano peggiore</th></tr></thead>
    <tbody>${players.map(p => { const x = S.P[p.id] || { net: 0, won: 0, paid: 0, hands: new Set(), best: 0, worst: 0 };
      return `<tr class="${p.id === st.uid ? 'me' : ''}"><td>${esc(p.name)}</td><td class="${x.net > 0 ? 'pos' : x.net < 0 ? 'neg' : ''}">${seur(x.net)}</td><td>${eur(x.won)}</td><td>${eur(x.paid)}</td><td>${x.hands.size}</td><td>${x.best ? seur(x.best) : '—'}</td><td>${x.worst ? seur(x.worst) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
    <h4>Per gioco</h4>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Gioco</th><th>Mani</th><th>Movimentato</th><th>Ha vinto di più</th>${players.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead>
    <tbody>${games.map(g => { const G = S.G[g.id] || { hands: new Set(), volume: 0, net: {} };
      const top = Object.entries(G.net).sort((a, b) => b[1] - a[1])[0];
      return `<tr><td>${esc(g.name)}</td><td>${G.hands.size}</td><td>${eur(G.volume)}</td><td>${top && top[1] > 0 ? esc(nm(top[0])) + ' ' + seur(top[1]) : '—'}</td>${players.map(p => { const v = G.net[p.id] || 0; return `<td class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v ? seur(v) : '·'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>`;
};

const shareUrl = () => location.href.split('#')[0] + '#/s/' + st.code;
MODALS.share = () => `<h3>Invita al tavolo</h3>
  <p class="muted center">Fai inquadrare il QR, oppure manda il link o il codice.</p>
  <div class="big-code">${esc(st.code)}</div>
  <div id="qr" class="qr"></div>
  <input class="link" readonly value="${esc(shareUrl())}" onclick="this.select()">
  <div class="row-btns center"><button class="btn" data-act="copyLink">Copia link</button>${navigator.share ? '<button class="btn primary" data-act="nativeShare">Condividi…</button>' : ''}</div>`;

function drawQR() {
  const el = $('#qr');
  if (!el) return;
  if (window.QRCode) { el.innerHTML = ''; new window.QRCode(el, { text: shareUrl(), width: 180, height: 180, colorDark: '#0b2a18', colorLight: '#f6efd9' }); }
  else el.remove();
}

/* ---------- Pannello host ---------- */
MODALS.host = () => {
  const s = st.s, bal = E.balances(s), game = curGame(s);
  const list = E.seated(s);
  const table = list.filter(p => p.status !== 'waiting');
  const reqs = list.filter(p => p.wantsIn);
  const posSel = (id, exclude) => `<select id="${id}">${table.filter(p => p.id !== exclude).map(p => `<option value="${p.id}">prima di ${esc(p.name)}</option>`).join('')}<option value="end" selected>in fondo (dopo ${esc(table.filter(p => p.id !== exclude).at(-1)?.name || '—')})</option></select>`;
  return `<h3>Pannello host</h3>
    <section><h4>Gioco</h4><div class="row-btns">
      <button class="btn primary" data-act="newGame">${game ? 'Cambia gioco' : 'Scegli il gioco'}</button>
      ${game ? '<button class="btn" data-act="editGame">Impostazioni gioco</button><button class="btn" data-act="passDealer">Passa il cartaro</button>' : ''}
    </div></section>
    ${reqs.length ? `<section class="hl"><h4>Richieste di ingresso</h4>${reqs.map(p => `<div class="req">
      <b>${esc(p.name)}</b>${p.status === 'sitout' ? ' <small>(rientro)</small>' : ''}
      ${p.status === 'sitout' ? '' : `<label>Posizione ${posSel('pos-' + p.id, p.id)}</label>`}
      <button class="btn primary sm" data-act="approve" data-p="${p.id}">Fai sedere</button>
      <button class="btn ghost sm" data-act="reject" data-p="${p.id}">Rifiuta</button></div>`).join('')}</section>` : ''}
    <section><h4>Giocatori (in ordine di giro)</h4>
      <ul class="plist">${list.map(p => `<li class="${p.status}">
        <span class="seatn">${p.status === 'waiting' ? '–' : table.findIndex(x => x.id === p.id) + 1}</span>
        <span class="who row">${avatarHTML(p.avatar || 'gatto', 30)}<span><b>${esc(p.name)}</b><small>${{ active: 'al tavolo', sitout: 'sit out', waiting: 'fuori dal tavolo' }[p.status]}${p.guest ? ' · senza app' : ''}${p.id === s.hostId ? ' · host' : ''}${p.id === s.hand?.dealer ? ' · cartaro' : ''}</small></span></span>
        <span class="amt ${bal[p.id] > 0 ? 'pos' : bal[p.id] < 0 ? 'neg' : ''}">${seur(bal[p.id] || 0)}</span>
        <span class="ctl">
          <button data-act="mv" data-p="${p.id}" data-d="-1" title="Sposta prima">↑</button>
          <button data-act="mv" data-p="${p.id}" data-d="1" title="Sposta dopo">↓</button>
          <button data-act="toggleSit" data-p="${p.id}">${p.status === 'active' ? 'Sit out' : 'Al tavolo'}</button>
          <button data-act="setDealer" data-p="${p.id}" title="Fai cartaro" ${p.status === 'waiting' ? 'disabled' : ''}>C</button>
          ${p.guest ? `<button data-act="renameGuest" data-p="${p.id}" title="Rinomina">✎</button>` : `<button data-act="makeHost" data-p="${p.id}" title="Rendi host" ${p.id === s.hostId ? 'disabled' : ''}>★</button>`}
        </span></li>`).join('')}</ul>
    </section>
    <section><h4>Aggiungi chi è al tavolo senza app</h4>
      <p class="muted">Giocherai tu i suoi pulsanti con «Giocata per».</p>
      <div class="row-btns"><input id="guestName" placeholder="Nome" maxlength="20">${posSel('guestPos')}<button class="btn" data-act="addGuest">Aggiungi</button></div>
    </section>
    <section class="danger"><button class="btn danger" data-act="endAsk">Termina la sessione</button></section>`;
};

const reorderUpd = ids => Object.fromEntries(ids.map((id, i) => [`players/${id}/seat`, i + 1]));
const hostUpd = async upd => { try { await st.db.update(sp(), upd); } catch (e) { fail(e); } };

const H = {
  passDealer() { const s = st.s; hostUpd({ 'hand/dealer': E.nextActive(s, s.hand?.dealer) }); },
  setDealer(el) { hostUpd({ 'hand/dealer': el.dataset.p }); },
  mv(el) {
    const ids = E.seated(st.s).map(p => p.id);
    const i = ids.indexOf(el.dataset.p), j = i + +el.dataset.d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    hostUpd(reorderUpd(ids));
  },
  toggleSit(el) {
    const p = st.s.players[el.dataset.p];
    hostUpd({ [`players/${el.dataset.p}/status`]: p.status === 'active' ? 'sitout' : 'active', [`players/${el.dataset.p}/wantsIn`]: null });
  },
  approve(el) {
    const pid = el.dataset.p, p = st.s.players[pid];
    let upd = { [`players/${pid}/status`]: 'active', [`players/${pid}/wantsIn`]: null };
    if (p.status === 'waiting') {
      const before = $('#pos-' + pid)?.value || 'end';
      const ids = E.seated(st.s).map(x => x.id).filter(id => id !== pid);
      ids.splice(before === 'end' ? ids.length : Math.max(0, ids.indexOf(before)), 0, pid);
      upd = { ...upd, ...reorderUpd(ids) };
    }
    hostUpd(upd);
  },
  reject(el) { hostUpd({ [`players/${el.dataset.p}/wantsIn`]: null }); },
  async makeHost(el) {
    if (!(await ask({ title: `Passare il ruolo di host a ${nm(el.dataset.p)}?`, text: 'Non potrai più gestire il tavolo, a meno che te lo ripassi.', ok: 'Passa il ruolo' }))) return;
    closeModal();
    hostUpd({ hostId: el.dataset.p });
  },
  async renameGuest(el) {
    const n = await ask({ title: 'Nuovo nome', input: nm(el.dataset.p), ok: 'Salva' });
    if (n && n.trim()) hostUpd({ [`players/${el.dataset.p}/name`]: n.trim().slice(0, 20) });
  },
  addGuest() {
    const name = ($('#guestName').value || '').trim().slice(0, 20);
    if (!name) return toast('Scrivi il nome', 'err');
    const pid = 'g_' + E.rid(8);
    const before = $('#guestPos').value;
    const ids = E.seated(st.s).map(x => x.id);
    ids.splice(before === 'end' ? ids.length : Math.max(0, ids.indexOf(before)), 0, pid);
    $('#guestName').value = '';
    hostUpd({ [`players/${pid}`]: { name, avatar: randomAvatar(), seat: 0, status: 'active', guest: true, joinedAt: Date.now() }, ...reorderUpd(ids) });
  },
  async voidEntry(el) {
    if (!(await ask({ title: 'Annullare questa giocata?', text: 'Resterà nello storico, barrata, e non conterà più nei saldi.', ok: 'Annulla giocata', danger: true }))) return;
    hostUpd({ [`ledger/${el.dataset.k}/v`]: true });
  },
};

/* ---------- Fine sessione ---------- */
MODALS.end = () => {
  const s = st.s, pot = E.pot(s), act = E.active(s);
  const bal = E.balances(s);
  return `<h3>Termina la sessione</h3>
    ${pot > 0 ? `<p>Nel piatto restano <b>${eur(pot)}</b>. Come li distribuisco?</p>
      <label class="radio"><input type="radio" name="potmode" value="split" checked> Dividi in parti uguali tra i ${act.length} giocatori attivi</label>
      <label class="radio"><input type="radio" name="potmode" value="one"> Assegna tutto a <select id="potTo">${act.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>`
      : '<p>Il piatto è vuoto.</p>'}
    ${pot === 0 ? `<h4>Come si salderanno i conti</h4>${settleHTML(E.settle(bal))}` : '<p class="muted">Dopo la distribuzione del piatto vedrete come saldare i conti.</p>'}
    <p class="muted">Tutti vedranno il riepilogo finale e la sessione finirà nel loro storico.</p>
    <button class="btn danger big" data-act="endSession">Termina e mostra i conti</button>`;
};

function settleHTML(list, names = nm) {
  if (!list.length) return '<p class="muted">Tutti pari: nessuno deve niente a nessuno. 🎉</p>';
  return `<ul class="settle">${list.map(t => {
    const mine = typeof names === 'function' && (t.from === st.uid || t.to === st.uid);
    return `<li class="${mine ? 'me' : ''}"><b>${esc(names(t.from))}</b><span class="arrow">paga ${eur(t.a)} a</span><b>${esc(names(t.to))}</b></li>`;
  }).join('')}</ul>`;
}

async function endSession() {
  const s = st.s, pot = E.pot(s), now = Date.now();
  const upd = {};
  if (pot > 0) {
    const mode = $('input[name=potmode]:checked')?.value || 'split';
    const act = E.active(s);
    if (!act.length) return toast('Nessun giocatore attivo a cui dare il piatto', 'err');
    const shares = mode === 'one' ? [[$('#potTo').value, pot]]
      : act.map((p, i) => [p.id, Math.floor(pot / act.length) + (i < pot % act.length ? 1 : 0)]);
    shares.forEach(([pid, a], j) => { upd['ledger/' + st.db.newKey(sp('ledger'))] = { k: 'out', to: pid, a, t: now + j, g: s.currentGame || null, h: s.hand?.n || 1, by: st.uid, lbl: 'Divisione piatto finale', grp: 'end' }; });
  }
  upd.status = 'ended'; upd.endedAt = now + 100;
  if (s.currentGame) upd[`games/${s.currentGame}/endedAt`] = now;
  closeModal();
  await hostUpd(upd);
}

function renderEnded(s) {
  const bal = E.balances(s);
  const rows = E.seated(s).map(p => ({ ...p, b: bal[p.id] || 0 })).sort((a, b) => b.b - a.b);
  const me = s.players?.[st.uid];
  const myB = bal[st.uid] || 0;
  view(`<div class="page ended">
    <div class="logo small"><h1>Fine della sessione</h1><p>#${esc(s.code)} · ${dateStr(s.createdAt)}</p></div>
    ${me ? `<div class="final-me ${myB > 0 ? 'pos' : myB < 0 ? 'neg' : ''}">${avatarHTML(me.avatar || 'gatto', 64)}${moneyHTML(myB)}<b>${seur(myB)}</b><span>${myB > 0 ? 'hai vinto' : myB < 0 ? 'hai perso' : 'sei pari'}</span></div>` : ''}
    <h3>Come saldare i conti</h3>
    ${settleHTML(E.settle(bal))}
    <h3>Classifica finale</h3>
    <ol class="ranking compact">${rows.map((r, i) => `<li class="${r.id === st.uid ? 'me' : ''}"><span class="pos-n">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="who row">${avatarHTML(r.avatar || 'gatto', 28)}<b>${esc(r.name)}</b></span><span class="amt ${r.b > 0 ? 'pos' : r.b < 0 ? 'neg' : ''}">${seur(r.b)}</span></li>`).join('')}</ol>
    <div class="row-btns center">
      <button class="btn" data-act="ledger">Giocate</button><button class="btn" data-act="games">Giochi</button><button class="btn" data-act="stats">Statistiche</button>
    </div>
    <div class="row-btns center">
      <button class="btn primary" data-act="go" data-to="#/">Torna alla home</button>
    </div>
  </div>`);
}

/* =========================== Editor giochi =========================== */
async function loadTemplates() {
  try {
    const raw = await st.db.get('templates');
    const arr = raw ? Object.entries(raw).map(([id, t]) => normTpl({ ...t, id })) : [];
    st.templates = (arr.length ? arr : DEFAULT_TEMPLATES.map(normTpl)).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
  } catch { st.templates = DEFAULT_TEMPLATES.map(normTpl); }
  return st.templates;
}
function normTpl(t) {
  return {
    id: t.id, name: t.name || 'Senza nome', rotation: t.rotation || 'manuale', rules: t.rules || '', order: t.order, lives: Math.max(0, parseInt(t.lives, 10) || 0),
    defs: E.toArr(t.defs).map(d => ({ key: d.key || '', label: d.label || '', def: d.def ?? 0 })),
    actions: E.toArr(t.actions).map(a => ({ id: a.id || E.rid(4), label: a.label || '', color: a.color || 'green', who: a.who || 'all', input: a.input || '', inputMax: a.inputMax || '', once: !!a.once, group: a.group || '', cond: a.cond || '', steps: E.toArr(a.steps).map(x => ({ kind: x.kind || 'to_pot', amount: x.amount || '', base: !!x.base })) })),
  };
}
const toDraft = (t, settings) => {
  const n = normTpl(clone(t));
  return { ...n, templateId: t.templateId || t.id, settings: { ...Object.fromEntries(n.defs.map(d => [d.key, d.def])), ...(settings || {}) } };
};

function validate(x) {
  if (!x.name.trim()) return 'Dai un nome al gioco';
  const keys = new Set();
  for (const d of x.defs) {
    if (!/^[A-Za-z_]\w*$/.test(d.key)) return `Nome parametro non valido: «${d.key}» (solo lettere, numeri e _ , senza spazi)`;
    if (E.RESERVED.has(d.key)) return `«${d.key}» è una parola riservata, scegli un altro nome`;
    if (keys.has(d.key)) return `Parametro duplicato: «${d.key}»`;
    keys.add(d.key);
  }
  if (!x.actions.length) return 'Serve almeno un pulsante';
  const v = { piatto: 1, base: 1, basePrec: 1, attivi: 3, input: 1, vite: 1, viteIniziali: 3, inGioco: 2, ...Object.fromEntries(x.defs.map(d => [d.key, 1])) };
  for (const a of x.actions) {
    if (!a.label.trim()) return 'Ogni pulsante deve avere un nome';
    if (!a.steps.length) return `Il pulsante «${a.label}» non fa niente: aggiungi un passo`;
    try {
      if (a.input) E.evalExpr(a.input, v);
      if (a.inputMax) E.evalExpr(a.inputMax, v);
      if (a.cond && String(a.cond).trim()) E.evalExpr(a.cond, v);
      if (!(parseInt(x.lives, 10) > 0) && a.steps.some(st2 => E.KINDS[st2.kind]?.lives)) throw new Error('usa le vite: imposta «Vite per giocatore» nella scheda Impostazioni');
      for (const s of a.steps) if (E.KINDS[s.kind]?.amt) { if (!s.amount.trim()) throw new Error(`Manca l'importo in «${a.label}»`); E.evalExpr(s.amount, v); }
    } catch (e) { return `Pulsante «${a.label}»: ${e.message}`; }
  }
  return null;
}
function finalize(x) {
  const out = clone(x);
  out.defs = out.defs.map(d => ({ ...d, def: isNaN(parseFloat(d.def)) ? 0 : parseFloat(d.def) }));
  const settings = {};
  for (const d of out.defs) { const n = parseFloat(out.settings?.[d.key]); settings[d.key] = isNaN(n) ? d.def : n; }
  out.settings = settings;
  out.lives = Math.max(0, parseInt(out.lives, 10) || 0);
  out.actions = out.actions.map(a => ({ ...a, cond: String(a.cond || '').trim(), once: !!a.once, group: a.once ? String(a.group || '').trim() : '', steps: a.steps.map(s => ({ kind: s.kind, amount: E.KINDS[s.kind]?.amt ? s.amount : '', base: !!s.base })) }));
  return out;
}

/* ---------- Valori disponibili nelle formule ---------- */
// Per un gioco (o una bozza) restituisce tutte le variabili con descrizione e valore attuale.
function varInfo(g) {
  const atTable = !!st.s && (st.route === 'table' || st.route === 'ended') && st.modal?.data?.mode !== 'tpl';
  const defs = E.toArr(g?.defs);
  const live = atTable ? E.vars(st.s, { defs, settings: g.settings || {} }) : null;
  const money = v => eur(Math.round(v * 100));
  const list = defs.filter(d => d.key).map(d => {
    const v = parseFloat(String((g.settings || {})[d.key] ?? d.def).replace(',', '.')) || 0;
    return { name: d.key, label: d.label || 'Parametro del gioco', kind: 'param', value: v, shown: money(v) };
  });
  for (const v of E.SYS_VARS) {
    if (v.name === 'input') { list.push({ ...v, kind: 'sys', value: null, shown: 'lo digita chi preme' }); continue; }
    if (v.name === 'viteIniziali') { const n = parseInt(g?.lives, 10) || 0; list.push({ ...v, kind: 'sys', value: n, shown: String(n) }); continue; }
    if (v.name === 'vite') { list.push({ ...v, kind: 'sys', value: parseInt(g?.lives, 10) || 0, shown: 'di chi preme' }); continue; }
    const val = live ? live[v.name] : null;
    list.push({ ...v, kind: 'sys', value: val, shown: val == null ? 'al tavolo' : v.unit ? money(val) : String(val) });
  }
  for (const f of E.FUNCS) list.push({ ...f, kind: 'fn', value: null, shown: '' });
  return { list, live: !!live };
}
function varTable(g, insertable) {
  const { list } = varInfo(g);
  return `<div class="var-list">${list.map(v => `<${insertable ? `button type="button" data-act="fxInsert" data-keepfocus="1" data-name="${esc(v.name)}"` : 'div'} class="var-row">
    <span class="fx-tag">${esc(v.name)}${v.kind === 'fn' ? '()' : ''}</span><small>${esc(v.label)}</small><b>${esc(v.shown)}</b></${insertable ? 'button' : 'div'}>`).join('')}</div>`;
}
function fxContext() {
  const draft = st.modal?.data?.draft;
  const info = varInfo(draft);
  return {
    funcs: E.FUNCS.map(f => f.name),
    vars: info.list,
    onChange: (path, f) => { if (st.modal?.data?.draft) setPath(st.modal.data.draft, path, f); },
    evaluate: f => {
      const vals = {};
      for (const v of info.list) if (v.kind !== 'fn') vals[v.name] = v.value ?? 0;
      vals.input = 1;
      try {
        const r = E.evalExpr(f, vals);
        const notes = [];
        if (/\binput\b/.test(f)) notes.push('con input = 1 €');
        if (!info.live && /\b(piatto|base|basePrec|attivi)\b/.test(f)) notes.push('fuori dal tavolo piatto, basi e attivi valgono 0');
        return { ok: true, text: `= ${eur(Math.round(r * 100))}${notes.length ? ' (' + notes.join('; ') + ')' : ''}` };
      } catch (e) { return { ok: false, text: e.message }; }
    },
  };
}

const fmtNum = v => { const n = parseFloat(v); return isNaN(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ','); };
const ROT = { mano: 'Automatica a ogni mano', manuale: 'Manuale' };
const LIMIT = { no: 'Senza limite', once: '1 volta per mano' };

function actionSummary(a) {
  const steps = a.steps.map(s => E.KINDS[s.kind] ? E.KINDS[s.kind].label + (E.KINDS[s.kind].amt ? ` (${s.amount || '?'})` : '') : '?').join(' → ');
  return `${E.WHO[a.who] || ''}${a.once ? ' · 1 volta per mano' + (a.group ? ` (gruppo «${a.group}»)` : '') : ''}${a.cond ? ` · solo se ${a.cond}` : ''} · ${steps}`;
}

MODALS.editor = d => {
  const x = d.draft, tab = d.tab || 'set';
  const seg = (path, obj, cur) => `<div class="seg">${Object.entries(obj).map(([k, l]) =>
    `<button class="${k === cur ? 'on' : ''}" data-op="set" data-path="${path}" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;
  const title = d.mode === 'tpl' ? 'Modello di gioco' : 'Impostazioni di ' + (x.name || 'gioco');
  const saveLbl = d.mode === 'tpl' ? 'Salva modello' : 'Salva impostazioni';

  const setTab = `
    <label class="field"><span>Nome del gioco</span><input data-f="name" value="${esc(x.name)}" maxlength="40"></label>
    ${x.defs.length ? `<h4>Puntate e parametri</h4>
    <div class="steppers">${x.defs.map((df, i) => {
      const path = d.mode === 'tpl' ? `defs.${i}.def` : `settings.${df.key}`;
      const val = d.mode === 'tpl' ? df.def : (x.settings[df.key] ?? df.def);
      return `<div class="stepper"><span>${esc(df.label || df.key)}</span>
        <button class="btn round" data-op="step" data-path="${esc(path)}" data-d="-0.5" aria-label="meno">−</button>
        <input type="number" inputmode="decimal" step="0.5" data-f="${esc(path)}" value="${esc(val)}">
        <button class="btn round" data-op="step" data-path="${esc(path)}" data-d="0.5" aria-label="più">+</button></div>`;
    }).join('')}</div>` : ''}
    <h4>Rotazione del cartaro</h4>
    ${seg('rotation', ROT, x.rotation)}
    <p class="hint">${x.rotation === 'mano' ? 'A ogni «Nuova mano» il mazzo passa al giocatore attivo successivo.' : 'Il cartaro cambia solo dal pannello host o con un pulsante che lo prevede.'}</p>
    <h4>Vite</h4>
    <div class="stepper"><span>Vite per giocatore<small>0 = gioco senza vite</small></span>
      <button class="btn round" data-op="step" data-path="lives" data-d="-1" aria-label="meno">−</button>
      <input type="number" inputmode="numeric" step="1" min="0" data-f="lives" value="${esc(x.lives || 0)}">
      <button class="btn round" data-op="step" data-path="lives" data-d="1" aria-label="più">+</button></div>
    ${x.lives > 0 ? '<p class="hint">Le vite compaiono come cuori sopra ogni giocatore. Nei pulsanti usa i passi «perde una vita», «guadagna una vita» e «tutti tornano alle vite iniziali», e nelle formule <code>vite</code>, <code>viteIniziali</code>, <code>inGioco</code>.</p>' : ''}
    ${d.mode === 'tpl' ? `<label class="field"><span>Posizione nell'elenco dei giochi</span><input type="number" data-f="order" value="${esc(x.order ?? '')}"></label>` : ''}
    <details ${d.params ? 'open' : ''}><summary data-op="toggle" data-key="params">Aggiungi o rinomina parametri</summary>
      <p class="hint">Il <b>nome</b> si usa nelle formule dei pulsanti (una parola, senza spazi); l'<b>etichetta</b> è quello che vedono i giocatori.</p>
      ${x.defs.map((df, i) => `<div class="def-row">
        <input data-f="defs.${i}.key" value="${esc(df.key)}" placeholder="nome" spellcheck="false" autocapitalize="off">
        <input data-f="defs.${i}.label" value="${esc(df.label)}" placeholder="Etichetta">
        <input type="number" step="0.5" data-f="defs.${i}.def" value="${esc(df.def)}" placeholder="valore">
        <button class="mini-x" data-op="delDef" data-i="${i}" aria-label="Elimina">✕</button></div>`).join('')}
      <button class="btn sm" data-op="addDef">+ Parametro</button>
    </details>`;

  const kinds = Object.fromEntries(Object.entries(E.KINDS).map(([k, v]) => [k, v.label]));
  const btnTab = `
    <p class="hint">Tocca un pulsante per modificarlo. Ogni pulsante esegue i suoi passi in ordine.</p>
    ${x.actions.map((a, i) => {
      const open = d.open === i;
      return `<div class="act-card ${open ? 'open' : ''}">
        <div class="ac-head" data-op="openBtn" data-i="${i}">
          <span class="act mini c-${esc(a.color)}">${esc(a.label || '…')}</span>
          <small>${esc(actionSummary(a))}</small>
          <span class="chev">${open ? '▴' : '▾'}</span>
        </div>
        ${open ? `<div class="ac-body">
          <label class="field"><span>Nome sul pulsante</span><input data-f="actions.${i}.label" value="${esc(a.label)}" maxlength="24" data-rerender-blur="1"></label>
          <h5>Colore</h5>
          <div class="swatches">${Object.entries(COLORS).map(([k, l]) => `<button class="sw c-${k} ${k === a.color ? 'on' : ''}" data-op="set" data-path="actions.${i}.color" data-v="${k}" aria-label="${esc(l)}"></button>`).join('')}</div>
          <h5>Chi può premerlo</h5>
          ${seg(`actions.${i}.who`, E.WHO, a.who)}
          <h5>Quante volte</h5>
          ${seg(`actions.${i}.once`, LIMIT, a.once ? 'once' : 'no')}
          ${a.once ? `<label class="field sm"><span>Gruppo (facoltativo): i pulsanti con lo stesso gruppo condividono l'unico utilizzo per mano</span><input data-f="actions.${i}.group" value="${esc(a.group || '')}" placeholder="es. esito" spellcheck="false" autocapitalize="off"></label>
          <p class="hint">Il limite vale per ogni giocatore e si azzera con «Nuova mano». Conta solo se il pulsante sposta dei soldi; se la giocata viene annullata, il pulsante torna disponibile.</p>` : ''}
          <h5>Disponibile solo se (facoltativo)</h5>
          <div class="fx" data-path="actions.${i}.cond" data-value="${esc(a.cond || '')}" data-ph="sempre, oppure es. vite > 0"></div>
          <h5>Passi</h5>
          <ol class="steps">${a.steps.map((s, j) => `<li>
            <select data-f="actions.${i}.steps.${j}.kind" data-rerender="1">${Object.entries(kinds).map(([k, l]) => `<option value="${k}" ${k === s.kind ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
            ${E.KINDS[s.kind]?.amt ? `<div class="fx" data-path="actions.${i}.steps.${j}.amount" data-value="${esc(s.amount)}" data-ph="importo: scrivi o scegli"></div>` : ''}
            <label class="chk"><input type="checkbox" data-f="actions.${i}.steps.${j}.base" ${s.base ? 'checked' : ''}> fissa base</label>
            <button class="mini-x" data-op="delStep" data-i="${i}" data-j="${j}" aria-label="Elimina passo">✕</button></li>`).join('')}</ol>
          <button class="btn sm ghost" data-op="addStep" data-i="${i}">+ Passo</button>
          ${E.usesInput(a) || a.input ? `<div class="grid2">
            <div class="field sm"><span>Importo proposto (per «input»)</span><div class="fx" data-path="actions.${i}.input" data-value="${esc(a.input)}" data-ph="es. puntata"></div></div>
            <div class="field sm"><span>Importo massimo</span><div class="fx" data-path="actions.${i}.inputMax" data-value="${esc(a.inputMax)}" data-ph="es. puntataMax"></div></div>
          </div>` : ''}
          <div class="row-btns">
            <button class="btn sm ghost" data-op="upAction" data-i="${i}">↑ Sposta su</button>
            <button class="btn sm ghost" data-op="dupAction" data-i="${i}">Duplica</button>
            <button class="btn sm danger" data-op="delAction" data-i="${i}">Elimina</button>
          </div>
        </div>` : ''}
      </div>`;
    }).join('')}
    <button class="btn" data-op="addAction">+ Nuovo pulsante</button>
    <details ${d.help ? 'open' : ''}><summary data-op="toggle" data-key="help">Come si scrivono gli importi</summary>
      <p class="hint">Scrivi le prime lettere di un valore e scegli il suggerimento: diventa un'etichetta, che Backspace cancella intera. Numeri e operatori (+ − × ÷ ( ) , ? :) si scrivono normalmente o con i tasti sotto il campo. Sotto ogni campo vedi il risultato calcolato con i valori di adesso. Tocca un valore qui sotto per inserirlo nel campo che stai modificando.</p>
      ${varTable(x, true)}
      <p class="hint">Esempi: <code>input × 2</code> · <code>base ÷ 3</code> · <code>piatto ÷ 2</code> · <code>invito × attivi</code> · <code>limiteBestia > 0 ? min(basePrec, limiteBestia) : basePrec</code> (se c'è un tetto, il più piccolo tra base precedente e tetto, altrimenti la base precedente). «Fissa base»: dopo quel passo il piatto attuale diventa la base della mano.</p>
    </details>`;

  const rulesTab = `<label class="field"><span>Regole (visibili a tutti dal pulsante «Regole»)</span><textarea data-f="rules" rows="14">${esc(x.rules)}</textarea></label>`;

  return `<h3>${esc(title)}</h3>
    <div class="tabs full">
      <button class="${tab === 'set' ? 'on' : ''}" data-op="tab" data-v="set">Impostazioni</button>
      <button class="${tab === 'btn' ? 'on' : ''}" data-op="tab" data-v="btn">Pulsanti (${x.actions.length})</button>
      <button class="${tab === 'rules' ? 'on' : ''}" data-op="tab" data-v="rules">Regole</button>
    </div>
    <div class="tab-body">${tab === 'set' ? setTab : tab === 'btn' ? btnTab : rulesTab}</div>
    <div class="sheet-foot"><button class="btn primary big" data-act="saveEditor">${saveLbl}</button></div>`;
};

function setPath(obj, path, val) {
  const ks = path.split('.');
  let o = obj;
  for (const k of ks.slice(0, -1)) o = o[k] ??= {};
  o[ks.at(-1)] = val;
}
const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);

const OPS = {
  tab: (x, el, d) => { d.tab = el.dataset.v; },
  toggle: (x, el, d) => { d[el.dataset.key] = !d[el.dataset.key]; },
  openBtn: (x, el, d) => { const i = +el.dataset.i; d.open = d.open === i ? null : i; },
  set: (x, el) => {
    let v = el.dataset.v;
    if (/\.once$/.test(el.dataset.path)) v = v === 'once';
    setPath(x, el.dataset.path, v);
  },
  step: (x, el) => {
    const cur = parseFloat(String(getPath(x, el.dataset.path) ?? 0).replace(',', '.')) || 0;
    setPath(x, el.dataset.path, Math.max(0, Math.round((cur + +el.dataset.d) * 100) / 100));
  },
  addDef: (x, el, d) => { x.defs.push({ key: 'param' + (x.defs.length + 1), label: '', def: 1 }); d.params = true; },
  delDef: (x, el) => x.defs.splice(+el.dataset.i, 1),
  addAction: (x, el, d) => { x.actions.push({ id: E.rid(5), label: 'Nuovo', color: 'green', who: 'all', input: '', inputMax: '', once: false, group: '', steps: [{ kind: 'to_pot', amount: '1', base: false }] }); d.open = x.actions.length - 1; },
  dupAction: (x, el, d) => { const i = +el.dataset.i; x.actions.splice(i + 1, 0, { ...clone(x.actions[i]), id: E.rid(5), label: x.actions[i].label + ' 2' }); d.open = i + 1; },
  delAction: (x, el, d) => { x.actions.splice(+el.dataset.i, 1); d.open = null; },
  upAction: (x, el, d) => { const i = +el.dataset.i; if (i > 0) { [x.actions[i - 1], x.actions[i]] = [x.actions[i], x.actions[i - 1]]; d.open = i - 1; } },
  addStep: (x, el) => x.actions[+el.dataset.i].steps.push({ kind: 'to_pot', amount: 'input', base: false }),
  delStep: (x, el) => x.actions[+el.dataset.i].steps.splice(+el.dataset.j, 1),
};

/* ---------- Scelta del gioco: pulsantoni → «Avvia gioco» sul tavolo ---------- */
async function newGame() {
  await loadTemplates();
  openModal('pick');
}
MODALS.pick = () => `<h3>Scegli il gioco</h3>
  <div class="game-picks">
    ${st.templates.map(t => `<button class="game-pick" data-act="pickGame" data-id="${esc(t.id)}">
      <b>${esc(t.name)}</b><small>${esc((t.rules || '').split(/[.\n]/)[0].slice(0, 70))}</small></button>`).join('')}
    <button class="game-pick custom" data-act="pickGame" data-id="__blank"><b>Personalizzato</b><small>Crei tu parametri, pulsanti e regole</small></button>
  </div>
  ${st.s?.currentGame && st.s.status === 'playing' ? '<p class="hint center">Il gioco in corso continua finché non premi «Avvia» sul nuovo.</p>' : ''}`;

async function pickGame(el) {
  const id = el.dataset.id;
  const t = id === '__blank' ? BLANK_TEMPLATE : st.templates.find(x => x.id === id);
  const g = finalize(toDraft(t));
  g.templateId = id;
  closeModal();
  await hostUpd({ pendingGame: g });
  if (id === '__blank') openModal('editor', { mode: 'pending', tab: 'set', draft: toDraft(g, g.settings) });
}
function editPending() {
  const g = st.s.pendingGame;
  if (g) openModal('editor', { mode: 'pending', tab: 'set', draft: toDraft(g, g.settings) });
}
function editGame() {
  const g = curGame(st.s);
  if (g) openModal('editor', { mode: 'edit', tab: 'set', draft: toDraft(g, g.settings) });
}
async function startPending() {
  const s = st.s;
  if (!s.pendingGame) return;
  const raw = toDraft(s.pendingGame, s.pendingGame.settings);
  const err = validate(raw);
  if (err) { toast(err, 'err'); return editPending(); }
  const x = finalize(raw);
  const gid = st.db.newKey(sp('games')), now = Date.now();
  const act = E.active(s);
  const dealer = act.some(p => p.id === s.hand?.dealer) ? s.hand.dealer : act[0]?.id || null;
  const upd = {
    [`games/${gid}`]: { ...x, startedAt: now },
    currentGame: gid, status: 'playing', pendingGame: null,
    hand: { n: 1, dealer, base: E.pot(s) },
  };
  if (s.currentGame) upd[`games/${s.currentGame}/endedAt`] = now;
  closeModal();
  await hostUpd(upd);
  PWA.buzz([15, 40, 15]);
  toast(`Si gioca a ${x.name}!`, 'ok');
}
async function saveEditor() {
  const d = st.modal.data;
  if (d.mode === 'tpl') return ADM.saveTpl();
  const err = validate(d.draft);
  if (err) return toast(err, 'err');
  const x = finalize(d.draft);
  closeModal();
  if (d.mode === 'pending') await hostUpd({ pendingGame: x });
  else { const s = st.s; await hostUpd({ [`games/${s.currentGame}`]: { ...x, startedAt: curGame(s).startedAt } }); }
  toast('Impostazioni salvate', 'ok');
}

/* =========================== Admin =========================== */
/* ---------- Password del pannello admin ---------- */
// È un blocco lato app: chi legge il codice vede solo l'impronta della password.
// Con Firebase la protezione vera resta nelle regole del database (elenco «admins»).
const ADMIN_KEY = 'pr-admin-ok';
const adminUnlocked = () => sessionStorage.getItem(ADMIN_KEY) === ADMIN_PASSWORD_SHA256;
let adminFails = 0;
function renderAdminLock() {
  view(`<div class="page login">
    <div class="login-card admin-lock">
      <div class="lock-ic">🔒</div>
      <h2>Pannello admin</h2>
      <p class="muted">Inserisci la password per gestire i giochi predefiniti.</p>
      <label class="field"><span>Password</span><input id="admPw" type="password" autocomplete="current-password" enterkeyhint="go"></label>
      <button class="btn primary big" data-act="adminUnlock">Entra</button>
      <button class="btn ghost" data-act="go" data-to="#/">Torna all'inizio</button>
    </div>
  </div>`);
  setTimeout(() => $('#admPw')?.focus(), 50);
}
async function adminUnlock() {
  const el = $('#admPw');
  const pw = el?.value || '';
  if (!pw) return;
  const btn = $('[data-act=adminUnlock]');
  if (btn) btn.disabled = true;
  // piccola attesa crescente dopo ogni errore, per scoraggiare i tentativi a raffica
  await new Promise(r => setTimeout(r, Math.min(4000, 300 + adminFails * 700)));
  if (btn) btn.disabled = false;
  if (sha256(pw) !== ADMIN_PASSWORD_SHA256) {
    adminFails++;
    el.value = ''; el.focus();
    return toast('Password sbagliata', 'err');
  }
  adminFails = 0;
  sessionStorage.setItem(ADMIN_KEY, ADMIN_PASSWORD_SHA256);
  renderAdmin();
}
MODALS.adminPw = () => `<h3>Cambia password admin</h3>
  <p class="hint">La password non viene salvata da nessuna parte: l'app conserva solo la sua impronta, scritta nel file <code>js/config.js</code>. Scegli la nuova password, copia l'impronta e incollala in <code>ADMIN_PASSWORD_SHA256</code>, poi ripubblica l'app.</p>
  <label class="field"><span>Nuova password</span><input id="newPw" type="password" autocomplete="new-password"></label>
  <label class="field"><span>Ripeti la password</span><input id="newPw2" type="password" autocomplete="new-password"></label>
  <button class="btn primary" data-act="adminHash">Calcola l'impronta</button>
  <div id="pwOut"></div>`;
function adminHash() {
  const a = $('#newPw').value, b = $('#newPw2').value;
  if (a.length < 8) return toast('Usa almeno 8 caratteri', 'err');
  if (a !== b) return toast('Le due password non coincidono', 'err');
  const h = sha256(a);
  $('#pwOut').innerHTML = `<label class="field"><span>Impronta da incollare in js/config.js</span><input class="link" readonly value="${h}" onclick="this.select()"></label>
    <pre class="code">export const ADMIN_PASSWORD_SHA256 = '${h}';</pre>
    <button class="btn" data-act="copyHash" data-h="${h}">Copia la riga</button>`;
}

async function renderAdmin() {
  st.route = 'admin'; applyOrient();
  if (!adminUnlocked()) return renderAdminLock();
  view('<div class="center-msg"><div class="spinner"></div></div>');
  let admin = st.db.mode === 'local', raw = null;
  try { if (!admin) admin = !!(await st.db.get('admins/' + st.uid)); } catch {}
  try { raw = await st.db.get('templates'); } catch {}
  if (!admin) {
    return view(`<div class="page">
      <h2>Pannello admin</h2>
      <p>Questo dispositivo non è amministratore.</p>
      <p>Il suo identificativo è:</p><p><code class="uid">${esc(st.uid)}</code> <button class="btn sm" data-act="copyUid">Copia</button></p>
      <p class="muted">Per renderlo admin: Console Firebase → Realtime Database → Dati → aggiungi un nodo <code>admins</code> con figlio <code>${esc(st.uid)}</code> = <code>true</code>. Poi ricarica la pagina.</p>
      <button class="btn ghost" data-act="go" data-to="#/">Torna all'inizio</button></div>`);
  }
  const inDb = raw ? Object.entries(raw).map(([id, t]) => normTpl({ ...t, id })).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name)) : [];
  st.templates = inDb.length ? inDb : DEFAULT_TEMPLATES.map(normTpl);
  view(`<div class="page admin">
    ${demoBanner()}
    <h2>Pannello admin · giochi predefiniti</h2>
    <p class="muted">Questi sono i giochi che ogni host trova in «Parti da» quando crea un gioco.</p>
    ${inDb.length ? '' : `<div class="note-box">Il database non contiene ancora modelli: l'app usa quelli integrati (qui sotto). Modificandone uno, vengono copiati tutti nel database.
      <div><button class="btn sm" data-act="seedTpl">Copia i predefiniti nel database</button></div></div>`}
    <ul class="tpl-list">${st.templates.map(t => `<li>
      <div><b>${esc(t.name)}</b><small>${t.actions.length} pulsanti · ${t.defs.map(d => esc(d.label || d.key)).join(', ')}</small></div>
      <span class="ctl"><button class="btn sm" data-act="editTpl" data-id="${esc(t.id)}">Modifica</button>
      ${inDb.length ? `<button class="btn sm ghost" data-act="delTpl" data-id="${esc(t.id)}">Elimina</button>` : ''}</span></li>`).join('')}</ul>
    <div class="row-btns">
      <button class="btn primary" data-act="newTpl">+ Nuovo gioco predefinito</button>
      <button class="btn ghost" data-act="adminPw">Cambia password</button>
      <button class="btn ghost" data-act="adminLock">Esci dal pannello</button>
      ${inDb.length ? '<button class="btn ghost" data-act="resetTpl">Ripristina i predefiniti integrati</button>' : ''}
    </div>
    <button class="btn ghost" data-act="go" data-to="#/">Torna all'inizio</button>
  </div>`);
}
const tplToDb = t => { const { id, ...rest } = finalize({ ...t, settings: {} }); delete rest.settings; delete rest.templateId; return rest; };
async function seedTpl() {
  const all = {};
  DEFAULT_TEMPLATES.forEach((t, i) => { all[t.id] = tplToDb({ ...normTpl(t), order: i + 1 }); });
  await st.db.set('templates', all);
}
const ADM = {
  async seedTpl() { try { await seedTpl(); toast('Predefiniti copiati', 'ok'); renderAdmin(); } catch (e) { fail(e); } },
  async editTpl(el) {
    try {
      if (!(await st.db.get('templates'))) await seedTpl();
      await loadTemplates();
      const t = st.templates.find(x => x.id === el.dataset.id);
      openModal('editor', { mode: 'tpl', tab: 'set', tplId: t.id, draft: toDraft(t) });
    } catch (e) { fail(e); }
  },
  newTpl() { openModal('editor', { mode: 'tpl', tab: 'set', tplId: null, draft: toDraft({ ...BLANK_TEMPLATE, id: null }) }); },
  async delTpl(el) {
    if (!(await ask({ title: 'Eliminare questo gioco predefinito?', text: 'Le sessioni già giocate non cambiano.', ok: 'Elimina', danger: true }))) return;
    try { await st.db.remove('templates/' + el.dataset.id); renderAdmin(); } catch (e) { fail(e); }
  },
  async resetTpl() {
    if (!(await ask({ title: 'Ripristinare i predefiniti?', text: 'Tutti i modelli del database verranno sostituiti da quelli integrati.', ok: 'Ripristina', danger: true }))) return;
    try { await seedTpl(); renderAdmin(); } catch (e) { fail(e); }
  },
  async saveTpl() {
    const d = st.modal.data;
    const err = validate(d.draft);
    if (err) return toast(err, 'err');
    try {
      if (!d.tplId && !(await st.db.get('templates'))) await seedTpl();
      const id = d.tplId || (d.draft.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gioco') + '-' + E.rid(4);
      const data = tplToDb(d.draft);
      const ord = parseFloat(d.draft.order);
      data.order = isNaN(ord) ? null : ord;
      await st.db.set('templates/' + id, data);
      closeModal(); toast('Modello salvato', 'ok'); renderAdmin();
    } catch (e) { fail(e); }
  },
};

/* =========================== Storico =========================== */
const loadHist = () => { try { return JSON.parse(localStorage.getItem('pr-history')) || {}; } catch { return {}; } };
function saveHistory(s) {
  if (!s.players?.[st.uid]) return;
  const bal = E.balances(s);
  const name = id => s.players?.[id]?.name || '—';
  const h = loadHist();
  h[s.code] = {
    code: s.code, date: s.createdAt, ended: s.status === 'ended' ? s.endedAt || Date.now() : null,
    me: name(st.uid), myBal: bal[st.uid] || 0, host: name(s.hostId),
    players: E.seated(s).map(p => ({ n: p.name, a: p.avatar || 'gatto', b: bal[p.id] || 0 })).sort((a, b) => b.b - a.b),
    games: Object.values(s.games || {}).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0)).map(g => g.name),
    settle: s.status === 'ended' ? E.settle(bal).map(t => ({ f: name(t.from), t: name(t.to), a: t.a, me: t.from === st.uid || t.to === st.uid })) : null,
  };
  localStorage.setItem('pr-history', JSON.stringify(h));
}

MODALS.hist = d => {
  const x = loadHist()[d.code];
  if (!x) return '<p>Sessione non trovata.</p>';
  return `<h3>Sessione del ${dateStr(x.date)}</h3>
    <p class="muted">#${esc(x.code)} · host ${esc(x.host)} · giocavi come ${esc(x.me)}</p>
    <p class="muted">Giochi: ${esc(x.games.join(', ') || '—')}</p>
    <h4>Classifica</h4>
    <ol class="ranking compact">${x.players.map((p, i) => `<li class="${p.n === x.me ? 'me' : ''}"><span class="pos-n">${i + 1}</span><span class="who row">${avatarHTML(p.a || 'gatto', 28)}<b>${esc(p.n)}</b></span><span class="amt ${p.b > 0 ? 'pos' : p.b < 0 ? 'neg' : ''}">${seur(p.b)}</span></li>`).join('')}</ol>
    ${x.settle ? `<h4>Saldi</h4>${x.settle.length ? `<ul class="settle">${x.settle.map(t => `<li class="${t.me ? 'me' : ''}"><b>${esc(t.f)}</b><span class="arrow">paga ${eur(t.a)} a</span><b>${esc(t.t)}</b></li>`).join('')}</ul>` : '<p class="muted">Tutti pari.</p>'}` : ''}
    <div class="row-btns">
      <button class="btn primary" data-act="go" data-to="#/s/${esc(x.code)}">${x.ended ? 'Apri dettaglio completo' : 'Torna al tavolo'}</button>
      <button class="btn ghost" data-act="histDel" data-code="${esc(x.code)}">Rimuovi dallo storico</button>
    </div>`;
};

/* =========================== Eventi =========================== */
const ACT = {
  go: el => { closeModal(); go(el.dataset.to); },
  closeModal,
  create, joinCode, join: () => join(), undo,
  doAction, amtOk,
  amtStep: el => { const i = $('#amt'); i.value = Math.max(0, (parseFloat(i.value) || 0) + +el.dataset.d); },
  amtSet: el => { $('#amt').value = el.dataset.v; },
  sitout: () => hostUpd({ [`players/${st.uid}/status`]: 'sitout', [`players/${st.uid}/wantsIn`]: null }),
  askIn: () => { hostUpd({ [`players/${st.uid}/wantsIn`]: true }); toast('Richiesta inviata all\'host'); },
  cancelReq: () => hostUpd({ [`players/${st.uid}/wantsIn`]: null }),
  ledger: () => openModal('ledger', { mine: false }, true),
  ledgerTab: el => { st.modal.data.mine = el.dataset.v === '1'; renderModal(); },
  games: () => openModal('games', {}, true),
  ranking: () => openModal('ranking', {}, true),
  stats: () => openModal('stats', {}, true),
  rules: () => openModal('rules', {}, true),
  share: () => openModal('share'),
  host: () => openModal('host', {}, true),
  menu: () => { PWA.buzz(8); openModal('menu', {}, true); },
  vars: () => openModal('vars', {}, true),
  fxInsert: el => { if (!FX.insertName(el.dataset.name)) toast('Tocca prima il campo importo in cui inserirlo'); },
  leave: async () => { if (await ask({ title: 'Lasciare il tavolo?', text: 'Torni alla schermata iniziale; puoi rientrare quando vuoi con lo stesso codice o da «Le mie sessioni».', ok: 'Esci' })) go('#/'); },
  install: async () => { if (await PWA.promptInstall()) toast('PiattoRicco installata!', 'ok'); },
  installHelp: () => openModal('install'),
  toastFn: el => { const f = st.toastFns[el.dataset.id]; delete st.toastFns[el.dataset.id]; f?.(); },
  copyLink: async () => { try { await navigator.clipboard.writeText(shareUrl()); toast('Link copiato', 'ok'); } catch { toast('Copia non riuscita: seleziona il link a mano'); } },
  nativeShare: () => navigator.share({ title: 'PiattoRicco', text: `Siediti al tavolo! Codice ${st.code}`, url: shareUrl() }).catch(() => {}),
  copyUid: async () => { try { await navigator.clipboard.writeText(st.uid); toast('Copiato', 'ok'); } catch {} },
  newGame, editGame, pickGame, editPending, startPending, saveEditor,
  cancelPending: () => hostUpd({ pendingGame: null }),
  endAsk: () => openModal('end'),
  endSession,
  advToggle: () => { if (st.modal) st.modal.data.adv = !st.modal.data.adv; },
  histOpen: el => openModal('hist', { code: el.dataset.code }),
  histDel: el => { const h = loadHist(); delete h[el.dataset.code]; localStorage.setItem('pr-history', JSON.stringify(h)); closeModal(); renderHome(); },
  login, pickAv, saveProfile, logout, adminUnlock, adminHash,
  adminPw: () => openModal('adminPw'),
  adminLock: () => { sessionStorage.removeItem(ADMIN_KEY); go('#/'); },
  copyHash: async el => { try { await navigator.clipboard.writeText(`export const ADMIN_PASSWORD_SHA256 = '${el.dataset.h}';`); toast('Copiata', 'ok'); } catch { toast('Copia non disponibile qui: seleziona il testo a mano'); } },
  profile: () => { st.avSel = null; openModal('profile', {}); },
  ...H, ...ADM,
};

const CHANGE = {
  actas: el => { st.actAs = el.value; renderSession(); },
};

function onClick(ev) {
  const op = ev.target.closest('[data-op]');
  if (op && st.modal?.data?.draft) { ev.preventDefault(); OPS[op.dataset.op]?.(st.modal.data.draft, op, st.modal.data); renderModal(); return; }
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.dataset.close) closeModal();
  const fn = ACT[el.dataset.act];
  if (fn) Promise.resolve(fn(el, ev)).catch(fail);
}
function onInput(ev) {
  const el = ev.target;
  const f = el.dataset?.f;
  if (f && st.modal?.data?.draft) {
    setPath(st.modal.data.draft, f, el.type === 'checkbox' ? el.checked : el.value);
    if (ev.type === 'change' && (el.dataset.rerender || el.dataset.rerenderBlur || /^defs\.\d+\.(key|label)$/.test(f) || /\.amount$/.test(f))) renderModal();
    return;
  }
  if (ev.type === 'change' && el.dataset?.change) CHANGE[el.dataset.change]?.(el);
}
/* ---------- Chiusura dei pannelli trascinando in giù ---------- */
let drag = null;
function onTouchStart(ev) {
  const sheet = ev.target.closest('.sheet');
  if (!sheet || !ev.target.closest('.grab, .sheet > h3') || matchMedia('(min-width: 900px) and (pointer: fine)').matches) return;
  const t = ev.touches[0];
  drag = { sheet, x: t.clientX, y: t.clientY, d: 0 };
  sheet.style.transition = 'none';
}
function onTouchMove(ev) {
  if (!drag) return;
  const t = ev.touches[0];
  // se lo schermo è ruotato via CSS, il «giù» del contenuto è la sinistra dello schermo
  const d = t.clientY - drag.y;
  drag.d = Math.max(0, d);
  drag.sheet.style.setProperty('--drag', drag.d + 'px');
}
function onTouchEnd() {
  if (!drag) return;
  const { sheet, d } = drag;
  drag = null;
  sheet.style.transition = '';
  if (d > 90) closeModal(); else sheet.style.setProperty('--drag', '0px');
}

function onKey(ev) {
  if (ev.key === 'Escape' && st.modal) closeModal();
  if (ev.key === 'Enter' && ev.target.id === 'amt') amtOk();
  if (ev.key === 'Enter' && ev.target.id === 'code') joinCode();
  if (ev.key === 'Enter' && ev.target.id === 'nm' && st.route === 'login') login();
  if (ev.key === 'Enter' && ev.target.id === 'admPw') adminUnlock();
}

const app = $('#app');
app.addEventListener('click', onClick);
app.addEventListener('input', onInput);
app.addEventListener('change', onInput);
addEventListener('keydown', onKey);
app.addEventListener('pointerdown', e => { if (e.target.closest('[data-keepfocus]')) e.preventDefault(); });
app.addEventListener('touchstart', onTouchStart, { passive: true });
app.addEventListener('touchmove', onTouchMove, { passive: true });
app.addEventListener('touchend', onTouchEnd);
app.addEventListener('touchcancel', onTouchEnd);
// Niente menu contestuale da pressione lunga sul tavolo (sembra un'app, non una pagina).
app.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea, .link')) e.preventDefault(); });
PWA.registerSW(apply => toast('È disponibile una nuova versione', '', { action: { label: 'Aggiorna', fn: apply }, sticky: true }));
boot();
