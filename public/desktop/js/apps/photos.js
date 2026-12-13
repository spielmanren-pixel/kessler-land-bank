// Photos: every picture in Files, by album (folder), with a viewer (arrows, details, use as background).
import { h, when, fmtSize } from '../util.js';
import * as store from '../store.js';
import { tree, find } from './files.js';

function pictures(root) {
  const out = [];
  const walk = (n) => (n.children || []).forEach((c) => (c.type === 'image' ? out.push(c) : c.type === 'folder' && walk(c)));
  walk(find(root, 'Pictures') || root);
  return out.map((p) => ({ ...p, date: p.rel ? when(p.rel) : new Date(p.at || Date.now()) })).sort((a, b) => b.date - a.date);
}

export default {
  id: 'photos', title: 'Photos', icon: '🖼️', pinned: false, width: 820, height: 560,
  async open({ win, os, args }) {
    const all = pictures(await tree());
    const albums = [['All photos', null], ...[...new Set(all.map((p) => p.path.split('/').slice(1, -1).join('/')).filter(Boolean))].map((a) => [a, a])];
    let album = null, cur = null;
    const side = h('div', { class: 'app-side' });
    const main = h('div', { class: 'ph-main' });
    win.body.append(h('div', { class: 'app-split' }, side, main));
    const inAlbum = () => all.filter((p) => !album || p.path.startsWith(`Pictures/${album}/`));

    function render() {
      side.textContent = '';
      side.append(h('h3', { text: 'Albums' }));
      for (const [label, a] of albums) side.append(h('button', { 'aria-current': String(a === album), onclick: () => { album = a; cur = null; render(); } }, h('span', { text: label }), h('small', { class: 'muted', text: String(all.filter((p) => !a || p.path.startsWith(`Pictures/${a}/`)).length) })));
      main.textContent = '';
      if (cur) return viewer();
      win.setTitle(album ? `${album} — Photos` : 'Photos');
      const list = inAlbum();
      if (!list.length) return main.append(h('p', { class: 'empty', text: 'No photos here.' }));
      let lastMonth = '';
      const grid = h('div', { class: 'ph-grid' });
      for (const p of list) {
        const m = p.date.toLocaleDateString([], { month: 'long', year: 'numeric' });
        if (m !== lastMonth) { grid.append(h('h3', { class: 'ph-month', text: m })); lastMonth = m; }
        grid.append(h('button', { class: 'ph-thumb', 'aria-label': p.name, onclick: () => { cur = p.path; render(); } }, h('img', { src: p.thumb || p.src, alt: '', loading: 'lazy' })));
      }
      main.append(grid);
    }

    function viewer() {
      const list = inAlbum();
      let i = list.findIndex((p) => p.path === cur);
      if (i < 0) { list.splice(0, list.length, ...all); album = null; i = Math.max(0, all.findIndex((p) => p.path === cur)); }
      const p = list[i];
      win.setTitle(`${p.name} — Photos`);
      const step = (d) => { cur = list[(i + d + list.length) % list.length].path; render(); };
      const isBg = store.get('settings', {}).wallpaper === 'photo:' + p.src;
      main.append(h('div', { class: 'ph-view' },
        h('div', { class: 'toolbar' },
          h('button', { class: 'btn', text: '← All', onclick: () => { cur = null; render(); } }),
          h('button', { class: 'btn', 'aria-label': 'Previous photo', text: '‹', onclick: () => step(-1) }),
          h('button', { class: 'btn', 'aria-label': 'Next photo', text: '›', onclick: () => step(1) }),
          h('span', { class: 'muted', text: `${i + 1} of ${list.length}` }), h('span', { style: { flex: 1 } }),
          h('button', { class: 'btn', text: isBg ? 'Background ✓' : 'Use as background', disabled: isBg, onclick: () => { store.set('settings', { ...store.get('settings', {}), wallpaper: 'photo:' + p.src }); os.applySettings(); render(); } })),
        h('div', { class: 'ph-stage' }, h('img', { src: p.src, alt: p.name })),
        h('p', { class: 'ph-info muted', text: `${p.name} · ${p.date.toLocaleString([], { dateStyle: 'long', timeStyle: 'short' })} · ${fmtSize(p.size || 0)}` })));
    }

    win.el.addEventListener('keydown', (e) => {
      if (!cur) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const b = main.querySelector(`[aria-label="${e.key === 'ArrowLeft' ? 'Previous' : 'Next'} photo"]`); b?.click(); main.querySelector(`[aria-label="${e.key === 'ArrowLeft' ? 'Previous' : 'Next'} photo"]`)?.focus(); }
      if (e.key === 'Escape') { cur = null; render(); }
    });
    win.onArgs = (a) => { if (a?.path) { cur = a.path; album = null; } render(); };
    win.onArgs(args);
  },
};
