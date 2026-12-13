// Browser: a single-view web browser over fictional pages in data/browser.json.
// It renders those pages itself and never loads a real address, so nothing outside the desktop
// (the ARG site included) can be reached from here. History = Carol's (data) + the player's (store 'web-history').
import { h, data, when, rich, forecastDays } from '../util.js';
import * as store from '../store.js';

const START = 'start';
const norm = (u) => String(u || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();

function md(text) {
  return rich(text)
    .replace(/<p>## (.*?)<\/p>/g, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function forecastText() {
  const rows = forecastDays().map((f, i) => `**${i === 0 ? 'Today' : f.day.toLocaleDateString([], { weekday: 'long' })}:** ${f.kind}, high ${f.hi}°, low ${f.lo}°`);
  return `## Ardell, 7-day forecast\n\n${rows.join('\n')}\n\nKessler County Weather Service`;
}

export default {
  id: 'browser', title: 'Browser', icon: '🧭', pinned: true, width: 860, height: 600,
  async open({ win, os, args }) {
    const web = await data('browser');
    const pages = Object.fromEntries(web.pages.map((p) => [p.url, p]));
    const titleOf = (u) => (u === START ? 'Start' : u.startsWith('search:') ? `Search: ${u.slice(7)}` : pages[u]?.title || u);
    let back = [], fwd = [], cur = null;
    const addr = h('input', { class: 'web-addr', 'aria-label': 'Address', spellcheck: 'false' });
    const view = h('article', { class: 'web-view', tabindex: '-1' });
    const star = h('button', { class: 'btn', type: 'button', 'aria-label': 'Bookmark this page', onclick: toggleMark });
    const bBack = h('button', { class: 'btn', type: 'button', 'aria-label': 'Back', text: '←', onclick: () => { if (back.length) { fwd.push(cur); go(back.pop(), false); } } });
    const bFwd = h('button', { class: 'btn', type: 'button', 'aria-label': 'Forward', text: '→', onclick: () => { if (fwd.length) { back.push(cur); go(fwd.pop(), false); } } });
    const bar = h('form', { class: 'toolbar web-bar', onsubmit: (e) => { e.preventDefault(); go(addr.value); } },
      bBack, bFwd, h('button', { class: 'btn', type: 'button', 'aria-label': 'Start page', text: '⌂', onclick: () => go(START) }), addr, star,
      h('button', { class: 'btn', type: 'button', text: 'History', onclick: () => show('history') }));
    win.body.append(h('div', { class: 'web' }, bar, h('div', { class: 'web-scroll' }, view)));

    const marks = () => store.get('web-marks') ?? web.bookmarks;
    function toggleMark() {
      if (!pages[cur] && cur !== 'weather') return;
      const m = marks();
      store.set('web-marks', m.includes(cur) ? m.filter((x) => x !== cur) : [...m, cur]);
      os.sound.play('click'); paintStar();
    }
    function paintStar() {
      const on = marks().includes(cur);
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', String(on));
      star.disabled = !pages[cur];
    }

    // Decide what an address or search means.
    function resolve(input) {
      const raw = String(input || '').trim();
      if (!raw || raw === START) return START;
      if (raw.startsWith('search:')) return raw;
      const u = norm(raw);
      if (pages[u]) return u;
      if (/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(u) || /^(localhost|\d+\.\d+\.\d+\.\d+)/.test(u) || u.startsWith('/')) return 'nf:' + u;
      return 'search:' + raw;
    }

    function go(input, push = true) {
      const u = resolve(input);
      if (push && cur && cur !== u) { back.push(cur); fwd = []; }
      cur = u;
      if (!u.startsWith('nf:') && u !== START) store.update('web-history', (hs) => [...hs.slice(-199), { url: u, at: Date.now() }], []);
      show(u);
    }

    function show(u) {
      view.textContent = '';
      addr.value = u === START || u === 'history' ? '' : u.startsWith('search:') ? u.slice(7) : u.replace(/^nf:/, '');
      bBack.disabled = !back.length; bFwd.disabled = !fwd.length;
      if (u === START) startPage();
      else if (u === 'history') historyPage();
      else if (u.startsWith('search:')) searchPage(u.slice(7));
      else if (u.startsWith('nf:')) {
        view.append(h('div', { class: 'web-error' }, h('h2', { text: 'This page can’t be reached' }),
          h('p', { text: `Check that ${u.slice(3)} is spelled correctly, or search for it instead.` }),
          h('button', { class: 'btn', onclick: () => go('search:' + u.slice(3)), text: 'Search' })));
        os.sound.play('error');
      } else view.innerHTML = md(u === 'weather' ? forecastText() : pages[u].body);
      win.setTitle(`${titleOf(u === 'history' ? 'History' : u)} — Browser`);
      paintStar();
      view.parentElement.scrollTop = 0;
    }

    function startPage() {
      const q = h('input', { type: 'search', 'aria-label': 'Search the web', placeholder: 'Search or type an address', class: 'web-q' });
      view.append(h('div', { class: 'web-start' }, h('h2', { text: 'Halden Search' }),
        h('form', { onsubmit: (e) => { e.preventDefault(); go(q.value); } }, q),
        h('h3', { text: 'Bookmarks' }),
        h('div', { class: 'web-tiles' }, marks().map((m) => h('button', { class: 'web-tile', onclick: () => go(m) }, h('strong', { text: titleOf(m) }), h('small', { class: 'muted', text: pages[m]?.site || m }))))));
    }

    function searchPage(q) {
      const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
      const hits = web.pages.map((p) => {
        const t = (p.title + ' ' + p.body).toLowerCase();
        return [p, words.reduce((n, w) => n + (t.includes(w) ? 1 : 0) + (p.title.toLowerCase().includes(w) ? 2 : 0), 0)];
      }).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
      view.append(h('h2', { text: `Results for “${q}”` }));
      if (!hits.length) view.append(h('p', { class: 'muted', text: 'No results. Try different words.' }));
      for (const [p] of hits) {
        const blurb = p.body.replace(/##[^\n]*\n|\[([^\]]+)\]\([^)]+\)|\*+/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 150);
        view.append(h('div', { class: 'web-hit' }, h('a', { href: '#', 'data-link': p.url, text: p.title }), h('div', { class: 'web-url', text: p.url }), h('p', { text: blurb + '…' })));
      }
    }

    function historyPage() {
      const carol = web.history.map((x) => ({ url: x.url, at: +when(x.rel) }));
      const all = [...carol, ...store.get('web-history', [])].sort((a, b) => b.at - a.at);
      view.append(h('h2', { text: 'History' }), h('p', {}, h('button', { class: 'btn', text: 'Clear my browsing', onclick: () => { store.set('web-history', []); show('history'); } })));
      let lastDay = '';
      for (const x of all) {
        const day = new Date(x.at).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
        if (day !== lastDay) { view.append(h('h3', { class: 'web-day', text: day })); lastDay = day; }
        view.append(h('div', { class: 'web-hist' }, h('span', { class: 'muted', text: new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }),
          h('a', { href: '#', 'data-link': x.url, text: titleOf(x.url) })));
      }
    }

    view.addEventListener('click', (e) => {
      const a = e.target.closest('[data-link]');
      if (!a) return;
      e.preventDefault();
      go(a.getAttribute('data-link'));
    });
    win.onArgs = (a) => go(a?.url || START);
    win.onArgs(args);
  },
};
