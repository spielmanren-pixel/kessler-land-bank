// Small helpers shared by the desktop apps.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Plain text with paragraphs and [label](target) links, safe to put in innerHTML.
export function rich(text) {
  return String(text ?? '').split(/\n{2,}/).map((para) => {
    const body = esc(para).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => `<a href="#" data-link="${href}">${label}</a>`).replace(/\n/g, '<br>');
    return `<p>${body}</p>`;
  }).join('');
}

const cache = {};
export function data(name) {
  if (!cache[name]) cache[name] = fetch(`/static/desktop/data/${name}.json`).then((r) => r.json());
  return cache[name];
}

// Story dates are relative to today: { d: -3, t: "09:14" } is three days ago at 9:14.
// { md: "01-14" } is the most recent past 14 January; { date: "2011-12-25" } is a fixed day.
export function when(rel) {
  const d = new Date();
  if (rel.date) { const [y, m, dd] = rel.date.split('-').map(Number); d.setFullYear(y, m - 1, dd); }
  else if (rel.md) {
    const [m, dd] = rel.md.split('-').map(Number);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    d.setMonth(m - 1, dd);
    if (d >= today) d.setFullYear(d.getFullYear() - 1);
  } else d.setDate(d.getDate() + (rel.d || 0));
  const [hh, mm] = String(rel.t || '09:00').split(':').map(Number);
  d.setHours(hh, mm, 0, 0);
  return d;
}

export function fmtDate(d, withTime = true) {
  const now = new Date();
  const same = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (same) return time;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return withTime ? `Yesterday ${time}` : 'Yesterday';
  const opts = d.getFullYear() === now.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
  return d.toLocaleDateString([], opts) + (withTime ? ` ${time}` : '');
}

export function fmtSize(n) {
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

// Wallpapers: built-in gradients; photos (from Pictures) are 'photo:<url>'.
export const WALLS = {
  '': ['Lake at dusk', 'linear-gradient(160deg, #6f8f86 0%, #2f5d62 55%, #1f3b3f 100%)'],
  meadow: ['Meadow', 'linear-gradient(170deg, #c9d6a3 0%, #7f9a5a 50%, #4a6337 100%)'],
  ember: ['Ember', 'linear-gradient(160deg, #e7b98a 0%, #b5694a 50%, #5b3030 100%)'],
  slate: ['Slate', 'linear-gradient(160deg, #9aa3ad 0%, #5b6670 55%, #2d333a 100%)'],
  plum: ['Plum', 'linear-gradient(160deg, #c3a6c0 0%, #7c5878 55%, #3d2a3e 100%)'],
};
export const ACCENTS = { '#2f5d62': 'Teal', '#3b5b8c': 'Blue', '#7a4e8a': 'Violet', '#9a4a3a': 'Brick', '#4f6f3a': 'Moss', '#5a5550': 'Graphite' };

// A plausible 7-day forecast for Ardell in the current season, the same all day.
export function forecastDays() {
  const highs = [34, 38, 48, 60, 70, 79, 83, 81, 74, 62, 50, 38];
  const kinds = ['Sunny', 'Partly cloudy', 'Cloudy', 'Rain', 'Showers', 'Clear'];
  const today = new Date();
  let seed = today.getFullYear() * 400 + today.getMonth() * 32 + today.getDate();
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today); day.setDate(today.getDate() + i);
    const hi = Math.round(highs[day.getMonth()] + (rnd() - 0.5) * 12);
    let kind = kinds[Math.floor(rnd() * kinds.length)];
    if (hi < 34 && (kind === 'Rain' || kind === 'Showers')) kind = 'Snow';
    return { day, hi, lo: hi - 8 - Math.floor(rnd() * 8), kind, wind: 3 + Math.floor(rnd() * 14), rain: Math.floor(rnd() * (kind.match(/Rain|Showers|Snow/) ? 90 : 20)) };
  });
}
