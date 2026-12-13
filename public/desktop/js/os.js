// Halden desktop shell (D-023): window manager, rail, launcher, notifications, sound.
// Apps live in ./apps/*.js and export { id, title, icon, open(ctx) }.
import * as store from './store.js';
import { h, WALLS } from './util.js';
import * as sound from './sound.js';
import * as story from './story.js';
import setup from './apps/setup.js';
import { APPS } from './apps/index.js';

const root = document.getElementById('os');
const byId = Object.fromEntries(APPS.map((a) => [a.id, a]));
const wins = new Map(); // appId -> window record
let z = 10;
let focused = null;
let rail, desk, toasts, launcherEl = null, centreEl = null;

// ------------------------------------------------------------------ windows
function place(w, h2) {
  const W = desk.clientWidth, H = desk.clientHeight;
  const n = wins.size;
  const width = Math.min(w, W - 20), height = Math.min(h2, H - 20);
  return { left: Math.max(10, (W - width) / 2 + (n % 5) * 26 - 52), top: Math.max(10, (H - height) / 2 + (n % 5) * 22 - 44), width, height };
}

function focus(rec) {
  if (!rec) return;
  if (focused && focused !== rec) focused.el.classList.remove('focused');
  focused = rec;
  rec.el.classList.remove('min');
  rec.el.classList.add('focused');
  rec.el.style.zIndex = ++z;
  renderRail();
}

function close(rec) {
  rec.onClose?.();
  rec.el.remove();
  wins.delete(rec.app.id);
  if (focused === rec) focused = null;
  const top = [...wins.values()].filter((r) => !r.el.classList.contains('min')).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
  if (top) focus(top);
  renderRail();
  sound.play('close');
}

function minimise(rec) {
  rec.el.classList.add('min');
  rec.el.classList.remove('focused');
  if (focused === rec) focused = null;
  renderRail();
}

function toggleMax(rec) {
  rec.el.classList.toggle('max');
}

function drag(rec, bar) {
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || rec.el.classList.contains('max')) return;
    focus(rec);
    const r = rec.el.getBoundingClientRect(), d = desk.getBoundingClientRect();
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => {
      rec.el.style.left = Math.min(d.width - 60, Math.max(-r.width + 80, ev.clientX - d.left - ox)) + 'px';
      rec.el.style.top = Math.min(d.height - 40, Math.max(0, ev.clientY - d.top - oy)) + 'px';
    };
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) toggleMax(rec); });
}

function resize(rec, grip) {
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const sw = rec.el.offsetWidth, sh = rec.el.offsetHeight, sx = e.clientX, sy = e.clientY;
    grip.setPointerCapture(e.pointerId);
    const move = (ev) => {
      rec.el.style.width = Math.max(260, sw + ev.clientX - sx) + 'px';
      rec.el.style.height = Math.max(160, sh + ev.clientY - sy) + 'px';
    };
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
  });
}

export function open(appId, args) {
  const app = byId[appId];
  if (!app) return null;
  closeLauncher(); closeCentre();
  const existing = wins.get(appId);
  if (existing) { focus(existing); existing.onArgs?.(args); return existing; }
  const size = place(app.width || 720, app.height || 480);
  const title = h('span', { class: 't', text: app.title });
  const bar = h('div', { class: 'bar' }, h('span', { class: 'ico', 'aria-hidden': 'true', text: app.icon }), title,
    h('button', { class: 'ctl', title: 'Minimise', 'aria-label': 'Minimise', text: '–' }),
    h('button', { class: 'ctl', title: 'Maximise', 'aria-label': 'Maximise', text: '▢' }),
    h('button', { class: 'ctl close', title: 'Close', 'aria-label': 'Close', text: '✕' }));
  const body = h('div', { class: 'body' });
  const grip = h('div', { class: 'grip', 'aria-hidden': 'true' });
  const el = h('section', { class: 'win opening', role: 'dialog', 'aria-label': app.title, style: { left: size.left + 'px', top: size.top + 'px', width: size.width + 'px', height: size.height + 'px' } }, bar, body, grip);
  const rec = { app, el, body, setTitle: (t) => { title.textContent = t; el.setAttribute('aria-label', t); } };
  const [bMin, bMax, bClose] = bar.querySelectorAll('button');
  bMin.onclick = () => minimise(rec);
  bMax.onclick = () => toggleMax(rec);
  bClose.onclick = () => close(rec);
  el.addEventListener('pointerdown', () => { if (focused !== rec) focus(rec); }, true);
  drag(rec, bar);
  resize(rec, grip);
  desk.append(el);
  wins.set(appId, rec);
  if (desk.clientWidth < 700) toggleMax(rec);
  focus(rec);
  sound.play('open');
  try { app.open({ win: rec, os: api, args }); } catch (e) { body.append(h('p', { class: 'empty', text: 'This app could not start.' })); console.error(e); }
  el.tabIndex = -1;
  setTimeout(() => { el.classList.remove('opening'); if (!el.contains(document.activeElement)) el.focus({ preventScroll: true }); }, 200);
  return rec;
}

// ------------------------------------------------------------------ rail and launcher
const tipEl = h('div', { class: 'tip', 'aria-hidden': 'true', hidden: true });
function tip(btn, text) {
  btn.addEventListener('mouseenter', () => { tipEl.textContent = text; tipEl.hidden = false; tipEl.style.top = (btn.getBoundingClientRect().top + 12) + 'px'; });
  btn.addEventListener('mouseleave', () => { tipEl.hidden = true; });
}

function renderRail() {
  if (!rail) return;
  const appsBox = rail.querySelector('.apps');
  appsBox.textContent = '';
  const pinned = store.get('pinned', APPS.filter((a) => a.pinned).map((a) => a.id));
  const ids = [...new Set([...pinned, ...wins.keys()])].filter((id) => byId[id]);
  for (const id of ids) {
    const a = byId[id];
    const rec = wins.get(id);
    const badge = a.badge?.();
    const b = h('button', { 'aria-label': badge ? `${a.title}, ${badge} unread` : a.title, class: [rec ? 'running' : '', rec && rec === focused ? 'active' : ''].join(' '), text: a.icon });
    if (badge) b.append(h('span', { class: 'badge', text: badge }));
    b.onclick = () => {
      if (rec && rec === focused) minimise(rec);
      else if (rec) focus(rec);
      else open(id);
    };
    tip(b, a.title);
    appsBox.append(b);
  }
}

function closeLauncher() { launcherEl?.remove(); launcherEl = null; rail?.querySelector('.home')?.setAttribute('aria-expanded', 'false'); }
function openLauncher() {
  if (launcherEl) return closeLauncher();
  closeCentre();
  const q = h('input', { type: 'search', placeholder: 'Search apps', 'aria-label': 'Search apps' });
  const grid = h('div', { class: 'grid' });
  const fill = () => {
    grid.textContent = '';
    const term = q.value.trim().toLowerCase();
    APPS.filter((a) => !a.hidden && (!term || a.title.toLowerCase().includes(term))).forEach((a) => {
      grid.append(h('button', { onclick: () => open(a.id) }, h('span', { class: 'ico', 'aria-hidden': 'true', text: a.icon }), h('span', { text: a.title })));
    });
  };
  q.addEventListener('input', fill);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') grid.querySelector('button')?.click(); });
  const who = store.get('setup', {});
  launcherEl = h('div', { class: 'launcher', role: 'dialog', 'aria-label': 'Apps' }, q, grid,
    h('div', { class: 'who' }, h('span', { text: `Signed in: ${who.name || 'Guest'} (shared with Carol Wendt)` }), h('span', { text: 'Halden 14.2' })));
  fill();
  root.append(launcherEl);
  rail.querySelector('.home').setAttribute('aria-expanded', 'true');
  q.focus();
}

// ------------------------------------------------------------------ notifications
function closeCentre() { centreEl?.remove(); centreEl = null; }
function toastEl(n, onclick) {
  const b = h('button', { class: 'toast', onclick },
    h('span', { class: 'ico', 'aria-hidden': 'true', text: byId[n.app]?.icon || '🔔' }),
    h('span', {}, h('strong', { text: n.title }), h('p', { text: n.body })),
    h('small', { text: new Date(n.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }));
  return b;
}
export function notify(n) {
  const item = { app: n.app, title: n.title, body: n.body, at: Date.now(), open: n.open || null };
  store.update('notifications', (list) => [item, ...list].slice(0, 30), []);
  if (store.get('settings', {}).dnd) return;
  const t = toastEl(item, () => { t.remove(); if (item.open) open(item.open.app, item.open.args); });
  t.setAttribute('role', 'status');
  toasts.append(t);
  sound.play('notify');
  setTimeout(() => t.remove(), 7000);
}
function openCentre() {
  if (centreEl) return closeCentre();
  closeLauncher();
  const list = store.get('notifications', []);
  centreEl = h('aside', { class: 'centre', 'aria-label': 'Notifications' },
    h('h2', {}, h('span', { text: 'Notifications' }), h('button', { class: 'btn', onclick: () => { store.set('notifications', []); closeCentre(); }, text: 'Clear all' })),
    list.length ? list.map((n) => toastEl(n, () => { if (n.open) open(n.open.app, n.open.args); closeCentre(); })) : h('p', { class: 'muted', text: 'No notifications.' }));
  root.append(centreEl);
}

// ------------------------------------------------------------------ leaving for the website
export function leaveFor(url) {
  sound.play('close');
  store.flush();
  const f = h('div', { class: 'fade-out' });
  document.body.append(f);
  requestAnimationFrame(() => f.classList.add('on'));
  setTimeout(() => location.replace(url), 950);
}

// ------------------------------------------------------------------ settings applied
export function applySettings() {
  const s = store.get('settings', {});
  document.documentElement.style.setProperty('--accent', s.accent || '#2f5d62');
  document.documentElement.style.setProperty('--scale', s.scale || 1);
  const wp = root.querySelector('.wallpaper');
  if (wp) {
    const w = s.wallpaper || '';
    wp.classList.toggle('img', w.startsWith('photo:'));
    wp.style.backgroundImage = w.startsWith('photo:') ? `url(${w.slice(6)})` : (WALLS[w] || WALLS[''])[1];
  }
  sound.setVolume(s.volume ?? 0.6, !!s.mute);
}

const api = { open, notify, leaveFor, store, sound, applySettings, apps: APPS, close: (id) => wins.get(id) && close(wins.get(id)) };

// ------------------------------------------------------------------ boot
function buildDesktop() {
  root.textContent = '';
  const wallpaper = h('div', { class: 'wallpaper' });
  desk = h('div', { class: 'desk' });
  toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
  const clock = h('button', { class: 'clock', 'aria-label': 'Calendar and time' });
  const bell = h('button', { 'aria-label': 'Notifications', text: '🔔' });
  const home = h('button', { class: 'home', 'aria-label': 'Apps', 'aria-expanded': 'false', text: '◍' });
  tip(home, 'Apps'); tip(bell, 'Notifications');
  home.onclick = openLauncher;
  bell.onclick = openCentre;
  clock.onclick = () => open('calendar');
  rail = h('nav', { class: 'rail', 'aria-label': 'Apps and status' }, home, h('div', { class: 'sep' }), h('div', { class: 'apps' }), h('div', { class: 'status' }, bell, clock));
  const icons = h('div', { class: 'desk-icons' });
  APPS.filter((a) => a.onDesk).forEach((a) => icons.append(h('button', { class: 'desk-icon', ondblclick: () => open(a.id), onkeydown: (e) => { if (e.key === 'Enter') open(a.id); } }, h('span', { class: 'ico', 'aria-hidden': 'true', text: a.icon }), h('span', { text: a.title }))));
  desk.append(icons);
  root.append(wallpaper, desk, rail, toasts, tipEl);
  const tick = () => {
    const d = new Date();
    const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), dt = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    clock.innerHTML = `${tm}<br>${dt}`;
    clock.setAttribute('aria-label', `${tm} ${dt}, open Calendar`);
  };
  tick(); setInterval(tick, 10000);
  applySettings();
  renderRail();
  store.onChange((k) => { if (k === 'mail') renderRail(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeLauncher(); closeCentre(); }
    if (e.key === 'Meta' || (e.ctrlKey && e.key === ' ')) { e.preventDefault(); openLauncher(); }
  });
  desk.addEventListener('pointerdown', (e) => { if (e.target === desk) { closeLauncher(); closeCentre(); } });
}

// Ctrl + Shift + Home: start the whole game over (O4). Shown on the setup screen; asks first.
function startOver() {
  if (document.querySelector('.reset-veil')) return;
  const no = h('button', { class: 'btn', text: 'Cancel' });
  const yes = h('button', { class: 'btn primary', text: 'Start over' });
  const veil = h('div', { class: 'reset-veil' }, h('div', { class: 'reset-box', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'rs-h', 'aria-describedby': 'rs-p' },
    h('h2', { id: 'rs-h', text: 'Start over from the beginning?' }), h('p', { id: 'rs-p', class: 'muted', text: 'Everything on this computer and all your progress will be cleared.' }), h('div', { class: 'row' }, no, yes)));
  const close = () => veil.remove();
  no.onclick = close;
  veil.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  yes.onclick = async () => {
    yes.disabled = true;
    await fetch('/preferences/reset', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'sure=yes&to=start' });
    location.replace('/start');
  };
  document.body.append(veil);
  no.focus();
}
document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.shiftKey && e.key === 'Home') { e.preventDefault(); startOver(); } });

async function boot() {
  await store.load();
  sound.init();
  applySettings();
  if (!store.get('setup', null)?.done) {
    root.append(h('div', { class: 'wallpaper' }));
    applySettings();
    setup.open({ root, os: api, done: () => { buildDesktop(); story.start(api); sound.play('login'); } });
    return;
  }
  buildDesktop();
  story.start(api);
}

boot();
