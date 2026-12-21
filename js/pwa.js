// Funzioni da app installata: service worker, installazione, schermo acceso, orientamento, vibrazione.

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- Installazione ---------- */
let deferred = null;
const installListeners = new Set();
const fire = () => installListeners.forEach(f => f());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; fire(); });
addEventListener('appinstalled', () => { deferred = null; fire(); });
export const canInstall = () => !!deferred;
export const onInstallChange = f => installListeners.add(f);
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null; fire();
  return outcome === 'accepted';
}

/* ---------- Service worker e aggiornamenti ---------- */
export function registerSW(onUpdate) {
  if (!('serviceWorker' in navigator)) return;
  let wantReload = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload) location.reload(); });
  const offer = worker => onUpdate(() => { wantReload = true; worker.postMessage('skipWaiting'); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    const check = () => reg.update().catch(() => {});
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }).catch(e => console.warn('Service worker non registrato', e));
}

/* ---------- Schermo sempre acceso al tavolo ---------- */
let lock = null, wantAwake = false;
export async function keepAwake(on) {
  wantAwake = on;
  if (!('wakeLock' in navigator)) return;
  if (on && !lock && document.visibilityState === 'visible') {
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
  } else if (!on && lock) { lock.release().catch(() => {}); lock = null; }
}
document.addEventListener('visibilitychange', () => { if (wantAwake && document.visibilityState === 'visible') keepAwake(true); });

/* ---------- Blocco orientamento (solo app installata su Android) ---------- */
let locked = undefined;
export async function lockOrientation(mode) {
  const so = screen.orientation;
  if (mode === locked || !so) return;
  locked = mode;
  try {
    if (!mode) so.unlock?.();
    else if (so.lock && isStandalone()) await so.lock(mode);
  } catch { /* non supportato (iPhone, browser): resta la rotazione via CSS */ }
}

/* ---------- Vibrazione ---------- */
export const buzz = (p = 12) => { try { navigator.vibrate?.(p); } catch {} };
