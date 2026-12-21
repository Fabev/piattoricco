// Logica pura: saldi, piatto, esecuzione dei pulsanti di gioco, statistiche, saldo debiti.
// Tutti gli importi sono in centesimi (interi) per evitare errori di arrotondamento.

const F = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
export const eur = c => F.format((c || 0) / 100);
export const seur = c => (c > 0 ? '+' : c < 0 ? '−' : '') + F.format(Math.abs(c || 0) / 100);

// Firebase trasforma gli array in oggetti (e li perde se vuoti): normalizziamo sempre.
export const toArr = v => {
  if (!v) return [];
  if (Array.isArray(v)) return v.filter(x => x != null);
  return Object.keys(v).sort((a, b) => (+a) - (+b) || a.localeCompare(b)).map(k => v[k]).filter(x => x != null);
};

export const stable = v => JSON.stringify(v, (k, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => (o[key] = x[key], o), {}) : x);

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = (n = 5) => Array.from({ length: n }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const rid = (n = 8) => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');

/* ---------- Giocatori ---------- */
export function seated(s) {
  return Object.entries(s?.players || {}).map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => (a.seat || 0) - (b.seat || 0) || (a.joinedAt || 0) - (b.joinedAt || 0));
}
export const active = s => seated(s).filter(p => p.status === 'active');
export const atTable = s => seated(s).filter(p => p.status !== 'waiting');

// Successivo giocatore attivo in ordine di posto (senso antiorario al tavolo).
export function nextActive(s, from) {
  const seq = atTable(s);
  if (!seq.some(p => p.status === 'active')) return from || null;
  const i = seq.findIndex(p => p.id === from);
  for (let k = 1; k <= seq.length; k++) {
    const p = seq[(i + k + seq.length) % seq.length];
    if (p.status === 'active') return p.id;
  }
  return from;
}

/* ---------- Movimenti ---------- */
// k: 'in' giocatore → piatto, 'out' piatto → giocatore, 'p2p' giocatore → giocatore. v: annullato.
export function entries(s, withVoid = false) {
  return Object.entries(s?.ledger || {}).map(([id, e]) => ({ id, ...e }))
    .filter(e => withVoid || !e.v).sort((a, b) => (a.t || 0) - (b.t || 0) || a.id.localeCompare(b.id));
}
export function deltas(e) {
  if (e.k === 'in') return [[e.from, -e.a]];
  if (e.k === 'out') return [[e.to, e.a]];
  if (e.k === 'p2p') return [[e.from, -e.a], [e.to, e.a]];
  return [];
}
export function balances(s) {
  const b = {};
  for (const p of seated(s)) b[p.id] = 0;
  for (const e of entries(s)) for (const [p, d] of deltas(e)) b[p] = (b[p] || 0) + d;
  return b;
}
export function pot(s) {
  let c = 0;
  for (const e of entries(s)) { if (e.k === 'in') c += e.a; else if (e.k === 'out') c -= e.a; }
  return c;
}

/* ---------- Formule ---------- */
const FN = { min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil, abs: Math.abs };
export const RESERVED = new Set(['piatto', 'base', 'basePrec', 'attivi', 'input', 'vite', 'viteIniziali', 'inGioco', ...Object.keys(FN), 'true', 'false', 'null', 'undefined',
  'NaN', 'Infinity', 'this', 'new', 'function', 'return', 'var', 'let', 'const', 'if', 'else', 'for', 'while', 'do', 'in', 'of',
  'typeof', 'void', 'delete', 'instanceof', 'class', 'eval', 'arguments', 'with', 'yield', 'await']);

export function evalExpr(expr, vars) {
  const src = String(expr ?? '').trim();
  if (!src) return 0;
  if (!/^[\w\s+\-*/%().,?:<>=!&|]*$/.test(src)) throw new Error(`Formula non valida: «${src}»`);
  for (const id of src.match(/[A-Za-z_]\w*/g) || [])
    if (!Object.hasOwn(vars, id) && !Object.hasOwn(FN, id)) throw new Error(`Nella formula «${src}» non conosco «${id}»`);
  const names = [...Object.keys(FN), ...Object.keys(vars)];
  const vals = [...Object.values(FN), ...Object.values(vars)];
  let r;
  try { r = Function(...names, `"use strict";return (${src});`)(...vals); }
  catch { throw new Error(`Formula non valida: «${src}»`); }
  if (typeof r === 'boolean') r = +r;
  if (typeof r !== 'number' || !isFinite(r)) throw new Error(`La formula «${src}» non dà un numero`);
  return r;
}

/* ---------- Vite ---------- */
// Le vite stanno nello stato della mano (hand.lives) e si azzerano quando parte un nuovo gioco.
// Chi non ha ancora una voce ha le vite iniziali del gioco.
export const startLives = game => Math.max(0, parseInt(game?.lives, 10) || 0);
export const livesOf = (s, game, pid, hand = s?.hand) => hand?.lives?.[pid] ?? startLives(game);
export const inGame = (s, game, hand = s?.hand) => active(s).filter(p => livesOf(s, game, p.id, hand) > 0).length;

export function vars(s, game, inputCents = 0, potC = pot(s), hand = s?.hand || {}, actor = null) {
  const v = {};
  for (const d of toArr(game?.defs)) {
    const n = parseFloat(game.settings?.[d.key] ?? d.def);
    v[d.key] = isNaN(n) ? 0 : n;
  }
  v.piatto = potC / 100;
  v.base = (hand.base || 0) / 100;
  v.basePrec = (hand.prev || 0) / 100;
  v.attivi = active(s).length;
  v.input = (inputCents || 0) / 100;
  v.viteIniziali = startLives(game);
  v.vite = actor ? livesOf(s, game, actor, hand) : v.viteIniziali;
  v.inGioco = startLives(game) ? inGame(s, game, hand) : v.attivi;
  return v;
}

/* ---------- Pulsanti di gioco ---------- */
export const KINDS = {
  to_pot: { label: 'Giocatore → piatto', amt: true, actor: true },
  from_pot: { label: 'Piatto → giocatore', amt: true, actor: true },
  ante_all: { label: 'Tutti gli attivi → piatto', amt: true },
  ante_dealer: { label: 'Cartaro → piatto', amt: true, dealer: true },
  to_dealer: { label: 'Giocatore → cartaro', amt: true, actor: true, dealer: true },
  from_dealer: { label: 'Cartaro → giocatore', amt: true, actor: true, dealer: true },
  from_each: { label: 'Ogni altro attivo → giocatore', amt: true, actor: true },
  to_each: { label: 'Giocatore → ogni altro attivo', amt: true, actor: true },
  rotate_dealer: { label: 'Passa il cartaro al successivo' },
  become_dealer: { label: 'Il giocatore diventa cartaro', actor: true },
  new_hand: { label: 'Nuova mano' },
  lose_life: { label: 'Il giocatore perde una vita', actor: true, lives: true },
  add_life: { label: 'Il giocatore guadagna una vita', actor: true, lives: true },
  reset_lives: { label: 'Tutti tornano alle vite iniziali', lives: true },
};
// Descrizione delle variabili di sistema e delle funzioni utilizzabili nelle formule.
export const SYS_VARS = [
  { name: 'piatto', label: 'Piatto attuale', unit: '€' },
  { name: 'base', label: 'Base della mano (piatto fissato a inizio mano)', unit: '€' },
  { name: 'basePrec', label: 'Base della mano precedente (cambia solo con «Nuova mano»)', unit: '€' },
  { name: 'attivi', label: 'Giocatori attivi al tavolo', unit: '' },
  { name: 'input', label: 'Importo che digita chi preme il pulsante', unit: '€' },
  { name: 'vite', label: 'Vite di chi preme', unit: '' },
  { name: 'viteIniziali', label: 'Vite con cui parte ogni giocatore', unit: '' },
  { name: 'inGioco', label: 'Giocatori attivi che hanno ancora vite', unit: '' },
];
export const FUNCS = [
  { name: 'min', label: 'Il più piccolo: min(a, b)' },
  { name: 'max', label: 'Il più grande: max(a, b)' },
  { name: 'round', label: 'Arrotonda all\'euro' },
  { name: 'floor', label: 'Arrotonda all\'euro per difetto' },
  { name: 'ceil', label: 'Arrotonda all\'euro per eccesso' },
  { name: 'abs', label: 'Valore assoluto' },
];

export const WHO = { all: 'Ogni giocatore', dealer: 'Cartaro o host', host: 'Solo host' };

// Limite «1 volta per mano per giocatore». I pulsanti con lo stesso gruppo condividono l'utilizzo.
export const limitKey = a => (a.group && String(a.group).trim()) || a.id;
export function usedThisHand(s, game, a, who) {
  if (!a?.once) return false;
  const key = limitKey(a);
  const ids = new Set(toArr(game?.actions).filter(x => x.once && limitKey(x) === key).map(x => x.id));
  const h = s?.hand?.n || 1;
  return entries(s).some(e => e.g === s.currentGame && e.h === h && e.who === who && ids.has(e.act));
}

// «Disponibile solo se»: condizione facoltativa del pulsante, valutata per chi gioca.
export function available(s, game, a, who) {
  if (!a?.cond || !String(a.cond).trim()) return true;
  try { return !!evalExpr(a.cond, vars(s, game, 0, pot(s), s?.hand || {}, who)); } catch { return false; }
}

export const usesInput = a => toArr(a?.steps).some(st => KINDS[st.kind]?.amt && /\binput\b/.test(st.amount || ''));

export function planAction(s, game, action, actor, inputCents = 0) {
  const steps = toArr(action.steps);
  if (usedThisHand(s, game, action, actor)) throw new Error(`«${action.label}» è già stato usato in questa mano`);
  let potC = pot(s);
  if (!available(s, game, action, actor)) throw new Error(`«${action.label}» non è disponibile adesso`);
  const hand = { n: 1, dealer: null, base: 0, ...(s.hand || {}) };
  hand.lives = { ...(s.hand?.lives || {}) };
  const act = active(s).map(p => p.id);
  const out = [];
  const amount = st => Math.max(0, Math.round(evalExpr(st.amount, vars(s, game, inputCents, potC, hand, actor)) * 100));
  const isActive = id => s.players?.[id]?.status === 'active';

  for (const st of steps) {
    const K = KINDS[st.kind];
    if (!K) continue;
    if (K.actor && !isActive(actor)) throw new Error('Il giocatore scelto non è attivo al tavolo');
    if (K.dealer && !s.players?.[hand.dealer]) throw new Error('Non c\'è un cartaro: scegline uno dal pannello host');
    if ((st.kind === 'to_dealer' || st.kind === 'from_dealer') && actor === hand.dealer)
      throw new Error('Il cartaro non può giocare contro sé stesso');
    if (K.lives && !startLives(game)) throw new Error('Questo gioco non usa le vite: impostale in «Vite per giocatore»');
    const a = K.amt ? amount(st) : 0;
    switch (st.kind) {
      case 'to_pot': out.push({ k: 'in', from: actor, a }); potC += a; break;
      case 'from_pot': { const x = Math.min(a, potC); out.push({ k: 'out', to: actor, a: x }); potC -= x; break; }
      case 'ante_all': for (const p of act) { out.push({ k: 'in', from: p, a }); potC += a; } break;
      case 'ante_dealer': out.push({ k: 'in', from: hand.dealer, a }); potC += a; break;
      case 'to_dealer': out.push({ k: 'p2p', from: actor, to: hand.dealer, a }); break;
      case 'from_dealer': out.push({ k: 'p2p', from: hand.dealer, to: actor, a }); break;
      case 'from_each': for (const p of act) if (p !== actor) out.push({ k: 'p2p', from: p, to: actor, a }); break;
      case 'to_each': for (const p of act) if (p !== actor) out.push({ k: 'p2p', from: actor, to: p, a }); break;
      case 'rotate_dealer': hand.dealer = nextActive(s, hand.dealer); break;
      case 'become_dealer': hand.dealer = actor; break;
      case 'lose_life': {
        const l = livesOf(s, game, actor, hand);
        if (l <= 0) throw new Error('Non ha più vite da perdere');
        hand.lives[actor] = l - 1; break;
      }
      case 'add_life': hand.lives[actor] = livesOf(s, game, actor, hand) + 1; break;
      case 'reset_lives': hand.lives = {}; break;
      case 'new_hand':
        hand.n = (hand.n || 1) + 1;
        hand.prev = hand.base || 0; // base della mano che si chiude: nessuna puntata successiva la tocca
        if (game.rotation === 'mano') hand.dealer = nextActive(s, hand.dealer);
        hand.base = potC;
        break;
    }
    if (st.base) hand.base = potC;
  }
  if (!Object.keys(hand.lives).length) delete hand.lives;
  return { entries: out.filter(e => e.a > 0), hand };
}

export function describeStep(st) {
  const K = KINDS[st.kind];
  if (!K) return '?';
  return K.label + (K.amt ? ` · ${st.amount}` : '') + (st.base ? ' · fissa la base della mano' : '');
}

/* ---------- Saldo finale ---------- */
// Minimo (quasi) numero di trasferimenti: il debitore più grande paga il creditore più grande.
export function settle(bal) {
  const cred = [], debt = [];
  for (const [p, c] of Object.entries(bal)) { if (c > 0) cred.push([p, c]); else if (c < 0) debt.push([p, -c]); }
  cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
  const out = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const a = Math.min(debt[i][1], cred[j][1]);
    if (a > 0) out.push({ from: debt[i][0], to: cred[j][0], a });
    debt[i][1] -= a; cred[j][1] -= a;
    if (!debt[i][1]) i++;
    if (!cred[j][1]) j++;
  }
  return out;
}

/* ---------- Statistiche ---------- */
export function stats(s) {
  const P = {}, G = {}, handNet = {};
  const hands = new Set();
  let volume = 0;
  for (const p of seated(s)) P[p.id] = { net: 0, won: 0, paid: 0, hands: new Set(), best: 0, worst: 0, byGame: {} };
  for (const e of entries(s)) {
    const hk = `${e.g}|${e.h}`;
    hands.add(hk);
    volume += e.a;
    const g = (G[e.g] ??= { hands: new Set(), volume: 0, net: {} });
    g.hands.add(hk); g.volume += e.a;
    for (const [p, d] of deltas(e)) {
      const x = (P[p] ??= { net: 0, won: 0, paid: 0, hands: new Set(), best: 0, worst: 0, byGame: {} });
      x.net += d; if (d > 0) x.won += d; else x.paid -= d;
      x.hands.add(hk);
      x.byGame[e.g] = (x.byGame[e.g] || 0) + d;
      g.net[p] = (g.net[p] || 0) + d;
      handNet[`${hk}|${p}`] = (handNet[`${hk}|${p}`] || 0) + d;
    }
  }
  for (const [k, d] of Object.entries(handNet)) {
    const p = k.split('|')[2], x = P[p];
    if (d > x.best) x.best = d;
    if (d < x.worst) x.worst = d;
  }
  return { P, G, hands: hands.size, volume };
}
