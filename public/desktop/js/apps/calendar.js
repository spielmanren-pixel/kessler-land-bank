// Calendar: month view of Carol's appointments (data/calendar.json, dates relative to today),
// repeating events, and events the player adds (store 'cal-extra'). Removed events go in 'cal-hidden'.
import { h, data, when } from '../util.js';
import * as store from '../store.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const sameDay = (a, b) => key(a) === key(b);

// The events that fall on one day.
export function eventsOn(day, cal) {
  const hidden = store.get('cal-hidden', []);
  const out = [];
  for (const e of cal.events) {
    if (hidden.includes(e.id)) continue;
    const start = when({ d: e.rel.d, t: e.rel.t === 'all' ? '00:00' : e.rel.t });
    const span = e.days || 1;
    const s0 = new Date(start); s0.setHours(0, 0, 0, 0);
    const d0 = new Date(day); d0.setHours(0, 0, 0, 0);
    const diff = Math.round((d0 - s0) / 864e5);
    if (diff >= 0 && diff < span) out.push({ ...e, t: e.rel.t === 'all' ? '' : e.rel.t });
  }
  for (const r of cal.repeat) {
    if (hidden.includes(r.id) || day.getDay() !== r.dow) continue;
    if (r.every === 'month' && Math.ceil(day.getDate() / 7) !== r.nth) continue;
    out.push({ ...r });
  }
  for (const e of store.get('cal-extra', [])) if (e.date === key(day)) out.push({ ...e, mine: true });
  return out.sort((a, b) => (a.t || '').localeCompare(b.t || ''));
}

const fmtT = (t) => {
  if (!t) return 'All day';
  const [hh, mm] = t.split(':').map(Number);
  return new Date(2000, 0, 1, hh, mm).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

export default {
  id: 'calendar', title: 'Calendar', icon: '📅', pinned: true, width: 880, height: 560,
  async open({ win, os }) {
    const cal = await data('calendar');
    const today = new Date();
    let month = new Date(today.getFullYear(), today.getMonth(), 1);
    let sel = new Date(today);
    const title = h('strong', { class: 'cal-month', 'aria-live': 'polite' });
    const grid = h('div', { class: 'cal-grid' });
    const side = h('div', { class: 'cal-side' });
    const go = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); render(); };
    win.body.append(h('div', { class: 'cal' },
      h('div', { class: 'toolbar' },
        h('button', { class: 'btn', 'aria-label': 'Previous month', onclick: () => go(-1), text: '‹' }),
        h('button', { class: 'btn', 'aria-label': 'Next month', onclick: () => go(1), text: '›' }),
        h('button', { class: 'btn', onclick: () => { month = new Date(today.getFullYear(), today.getMonth(), 1); sel = new Date(today); render(); }, text: 'Today' }),
        title, h('span', { style: { flex: 1 } }),
        h('button', { class: 'btn primary', onclick: () => renderSide(true), text: 'New event' })),
      h('div', { class: 'cal-main' }, h('div', { class: 'cal-wrap' }, h('div', { class: 'cal-head' }, DAYS.map((d) => h('span', { text: d }))), grid), side)));

    function render() {
      title.textContent = month.toLocaleDateString([], { month: 'long', year: 'numeric' });
      grid.textContent = '';
      const start = new Date(month); start.setDate(1 - month.getDay());
      for (let i = 0; i < 42; i++) {
        const day = new Date(start); day.setDate(start.getDate() + i);
        const evs = eventsOn(day, cal);
        const cell = h('button', {
          class: 'cal-day' + (day.getMonth() !== month.getMonth() ? ' out' : '') + (sameDay(day, today) ? ' today' : ''),
          'aria-pressed': String(sameDay(day, sel)),
          onclick: () => { sel = day; if (day.getMonth() !== month.getMonth()) month = new Date(day.getFullYear(), day.getMonth(), 1); render(); },
        }, h('span', { class: 'sr', text: day.toLocaleDateString([], { weekday: 'long', month: 'long' }) + ' ' }), h('span', { class: 'n', text: day.getDate() }), evs.slice(0, 3).map((e) => h('span', { class: 'chip' + (e.mine ? ' mine' : ''), text: e.title })),
        evs.length > 3 ? h('span', { class: 'more', text: `+${evs.length - 3} more` }) : null);
        grid.append(cell);
      }
      renderSide(false);
    }

    function renderSide(adding) {
      side.textContent = '';
      side.append(h('h3', { text: sel.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) }));
      if (adding) return side.append(form());
      const evs = eventsOn(sel, cal);
      if (!evs.length) side.append(h('p', { class: 'muted', text: 'Nothing planned.' }));
      for (const e of evs) {
        side.append(h('div', { class: 'cal-ev' },
          h('div', { class: 'muted', text: fmtT(e.t) + (e.days ? ` · ${e.days} days` : '') }),
          h('strong', { text: e.title }),
          e.place ? h('div', { class: 'muted', text: e.place }) : null,
          e.note ? h('p', { text: e.note }) : null,
          h('button', { class: 'btn small', onclick: () => remove(e), text: 'Delete' })));
      }
      const soon = [];
      for (let i = 1; i <= 21 && soon.length < 5; i++) {
        const d = new Date(today); d.setDate(today.getDate() + i);
        for (const e of eventsOn(d, cal)) if (soon.length < 5 && !(e.days && e.rel && e.rel.d < i - 1)) soon.push([d, e]);
      }
      side.append(h('h3', { text: 'Coming up' }), soon.length
        ? h('ul', { class: 'cal-soon' }, soon.map(([d, e]) => h('li', {}, h('span', { class: 'muted', text: d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' ' }), e.title)))
        : h('p', { class: 'muted', text: 'Nothing in the next three weeks.' }));
    }

    function form() {
      const t = h('input', { 'aria-label': 'Event title', placeholder: 'Title' });
      const d = h('input', { type: 'date', 'aria-label': 'Date', value: key(sel) });
      const tm = h('input', { type: 'time', 'aria-label': 'Time', value: '09:00' });
      const pl = h('input', { 'aria-label': 'Place', placeholder: 'Place (optional)' });
      const err = h('p', { class: 'err', role: 'alert' });
      return h('form', { class: 'cal-form', onsubmit: (ev) => {
        ev.preventDefault();
        if (!t.value.trim()) { err.textContent = 'Give the event a title.'; os.sound.play('error'); return; }
        if (!d.value) { err.textContent = 'Choose a date.'; os.sound.play('error'); return; }
        store.update('cal-extra', (xs) => [...xs, { id: 'u' + Date.now(), title: t.value.trim(), date: d.value, t: tm.value, place: pl.value.trim() }], []);
        const [y, mo, da] = d.value.split('-').map(Number);
        sel = new Date(y, mo - 1, da); month = new Date(y, mo - 1, 1);
        os.sound.play('click'); render();
      } }, t, d, tm, pl, err, h('div', {}, h('button', { class: 'btn primary', type: 'submit', text: 'Save' }), ' ', h('button', { class: 'btn', type: 'button', onclick: () => renderSide(false), text: 'Cancel' })));
    }

    function remove(e) {
      if (e.mine) store.update('cal-extra', (xs) => xs.filter((x) => x.id !== e.id), []);
      else store.update('cal-hidden', (xs) => [...xs, e.id], []);
      os.sound.play('trash'); render();
    }
    render();
  },
};
