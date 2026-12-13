// Desktop state: one JSON object kept in the game's save on the server (D-023).
// Writes are debounced; the page also flushes on hide.
let data = {};
let timer = null;
const listeners = new Set();

export async function load() {
  try {
    const r = await fetch('/api/desktop', { cache: 'no-store' });
    if (r.status === 410) { location.replace('/survey'); return new Promise(() => {}); }
    data = (await r.json()) || {};
  } catch { data = {}; }
  return data;
}

export function get(key, fallback) {
  return key in data ? data[key] : fallback;
}

export function set(key, value) {
  data[key] = value;
  schedule();
  listeners.forEach((fn) => fn(key, value));
}

export function update(key, fn, fallback) {
  set(key, fn(structuredClone(get(key, fallback))));
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(flush, 600);
}

export function flush(beacon = false) {
  clearTimeout(timer);
  const body = JSON.stringify(data);
  if (body.length > 60000) return; // keep inside the server's request limit
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon('/api/desktop', new Blob([body], { type: 'application/json' }));
    return;
  }
  fetch('/api/desktop', { method: 'POST', body, headers: { 'content-type': 'application/json' } }).catch(() => {});
}

addEventListener('pagehide', () => flush(true));
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
