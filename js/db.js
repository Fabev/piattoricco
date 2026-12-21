// Strato dati: Firebase Realtime Database se configurato, altrimenti modalità demo locale
// (sincronizza solo tra schede dello stesso browser, utile per provare l'app).

const clean = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const parts = p => String(p || '').split('/').filter(Boolean);

export async function createDB(config) {
  if (!config || !config.apiKey || /^INSERISCI/.test(config.apiKey)) return createLocalDB();
  return createFirebaseDB(config);
}

async function createFirebaseDB(cfg) {
  const V = '10.12.2';
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  const [{ initializeApp }, A, D] = await Promise.all([
    import(`${base}/firebase-app.js`), import(`${base}/firebase-auth.js`), import(`${base}/firebase-database.js`),
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  const rdb = D.getDatabase(app);
  const r = p => D.ref(rdb, p);
  return {
    mode: 'firebase',
    uid: auth.currentUser.uid,
    sub: (p, cb) => D.onValue(r(p), snap => cb(snap.val()), err => { console.error(err); cb(null, err); }),
    get: async p => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), clean(v)),
    update: (p, o) => D.update(r(p), clean(o)),
    remove: p => D.remove(r(p)),
    newKey: p => D.push(r(p || 'k')).key,
    onConnection: cb => D.onValue(r('.info/connected'), snap => cb(snap.val() === true)),
  };
}

function createLocalDB() {
  const KEY = 'pr-demo-db';
  // In demo ogni scheda è un giocatore diverso (così si prova il multi-giocatore su un solo PC).
  let uid = sessionStorage.getItem('pr-demo-uid');
  if (!uid) { uid = 'demo_' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('pr-demo-uid', uid); }
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const at = (d, p) => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), d);
  const put = (d, p, v) => {
    const ks = parts(p);
    if (!ks.length) return v ?? {};
    let o = d;
    for (const k of ks.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; }
    if (v == null) delete o[ks.at(-1)]; else o[ks.at(-1)] = v;
    return d;
  };
  const subs = new Set();
  const notify = () => { const d = load(); subs.forEach(s => s.cb(clean(at(d, s.p)) ?? null)); };
  addEventListener('storage', e => { if (e.key === KEY) notify(); });
  const write = fn => { localStorage.setItem(KEY, JSON.stringify(fn(load()))); notify(); };
  let seq = 0;
  return {
    mode: 'local',
    uid,
    sub(p, cb) { const s = { p, cb }; subs.add(s); setTimeout(() => cb(clean(at(load(), p)) ?? null)); return () => subs.delete(s); },
    get: async p => clean(at(load(), p)) ?? null,
    set: async (p, v) => write(d => put(d, p, clean(v))),
    update: async (p, o) => write(d => { for (const [k, v] of Object.entries(o)) d = put(d, `${p}/${k}`, clean(v)); return d; }),
    remove: async p => write(d => put(d, p, null)),
    onConnection: cb => { const f = () => cb(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); f(); },
    newKey: () => Date.now().toString(36) + (seq++).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 6),
  };
}
