// Files: Carol's home folder. Folders, documents, spreadsheets, pictures; details with sizes and
// dates; new documents and folders the player makes are kept. Tree from data/files.json.
import { h, data, when, fmtDate, fmtSize } from '../util.js';
import * as store from '../store.js';

const KIND = { folder: 'Folder', doc: 'Document', sheet: 'Spreadsheet', image: 'Picture', audio: 'Audio' };
const ICON = { folder: '📁', doc: '📄', sheet: '📊', image: '🖼️', audio: '🎵' };

export async function tree() {
  const d = await data('files');
  const extra = store.get('files-extra', []);
  const root = structuredClone(d.root);
  const walk = (node, p) => { node.path = p; (node.children || []).forEach((c) => walk(c, p ? `${p}/${c.name}` : c.name)); };
  walk(root, '');
  for (const x of extra) {
    const parent = find(root, x.parent);
    if (parent && !parent.children.some((c) => c.name === x.name)) parent.children.push({ ...x, path: `${x.parent ? x.parent + '/' : ''}${x.name}`, children: x.type === 'folder' ? [] : undefined });
  }
  return root;
}

export function find(root, p) {
  if (!p) return root;
  let node = root;
  for (const part of p.split('/')) { node = node.children?.find((c) => c.name === part); if (!node) return null; }
  return node;
}

export function openFile(os, node) {
  if (node.type === 'image') os.open('photos', { path: node.path });
  else if (node.type === 'doc' || node.type === 'sheet') os.open('writer', { path: node.path });
  else if (node.type === 'audio') os.open('music', { path: node.path });
}

export default {
  id: 'files', title: 'Files', icon: '📁', pinned: true, onDesk: true, width: 820, height: 520,
  async open({ win, os, args }) {
    let root = await tree();
    let cwd = '', selected = null;
    const side = h('nav', { class: 'app-side', 'aria-label': 'Places' });
    const crumbs = h('div', { class: 'crumbs' });
    const table = h('table', { class: 'files-table' });
    const status = h('div', { class: 'files-status muted', 'aria-live': 'polite' });
    const bar = h('div', { class: 'toolbar' },
      h('button', { class: 'btn', 'aria-label': 'Up one folder', onclick: () => { if (cwd) go(cwd.split('/').slice(0, -1).join('/')); }, text: '↑' }), crumbs,
      h('span', { style: { flex: 1 } }),
      h('button', { class: 'btn', onclick: () => make('folder'), text: 'New folder' }),
      h('button', { class: 'btn', onclick: () => make('doc'), text: 'New document' }));
    win.body.append(h('div', { class: 'app-split' }, side, h('div', { class: 'files-main' }, bar, h('div', { class: 'files-scroll' }, table), status)));

    const places = [['', 'Home'], ['Documents', 'Documents'], ['Downloads', 'Downloads'], ['Pictures', 'Pictures'], ['Music', 'Music']];
    function renderSide() {
      side.textContent = '';
      places.forEach(([p, label]) => { if (find(root, p)) side.append(h('button', { 'aria-current': String(cwd === p), onclick: () => go(p), text: label })); });
      side.append(h('h3', { text: 'Storage' }), h('p', { class: 'muted', style: { margin: '0 10px', fontSize: '12px' }, text: '38.4 GB of 100 GB used' }));
    }
    function go(p) { cwd = p; selected = null; render(); }
    function make(type) {
      const base = type === 'folder' ? 'New folder' : 'New document';
      const here = find(root, cwd);
      let name = base, i = 2;
      while (here.children.some((c) => c.name === name)) name = `${base} ${i++}`;
      store.update('files-extra', (x) => [...x, { name, type, parent: cwd, size: 0, at: Date.now(), created: Date.now() }], []);
      tree().then((r) => { root = r; render(); if (type === 'doc') openFile(os, find(root, cwd ? `${cwd}/${name}` : name)); });
    }
    function renderCrumbs() {
      crumbs.textContent = '';
      const parts = cwd ? cwd.split('/') : [];
      crumbs.append(h('button', { class: 'crumb', onclick: () => go(''), text: 'Home' }));
      parts.forEach((part, i) => { crumbs.append(' › ', h('button', { class: 'crumb', onclick: () => go(parts.slice(0, i + 1).join('/')), text: part })); });
    }
    function renderTable() {
      const here = find(root, cwd) || root;
      const kids = [...(here.children || [])].sort((a, b) => (a.type === 'folder' ? 0 : 1) - (b.type === 'folder' ? 0 : 1) || a.name.localeCompare(b.name));
      table.textContent = '';
      table.append(h('thead', {}, h('tr', {}, ['Name', 'Modified', 'Kind', 'Size'].map((c) => h('th', { scope: 'col', text: c })))));
      const tb = h('tbody');
      kids.forEach((k) => {
        const mod = k.at ? new Date(k.at) : k.rel ? when(k.rel) : null;
        const tr = h('tr', { tabindex: '0', class: selected === k.path ? 'sel' : '', 'aria-selected': String(selected === k.path) },
          h('td', {}, h('span', { 'aria-hidden': 'true', text: ICON[k.type] + ' ' }), k.name),
          h('td', { text: mod ? fmtDate(mod) : '' }), h('td', { text: KIND[k.type] }),
          h('td', { text: k.type === 'folder' ? `${(k.children || []).length} items` : fmtSize(k.size || (k.text || '').length || 0) }));
        const openIt = () => (k.type === 'folder' ? go(k.path) : openFile(os, k));
        tr.addEventListener('click', () => { selected = k.path; renderTable(); details(k, mod); });
        tr.addEventListener('dblclick', openIt);
        tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') openIt(); });
        tb.append(tr);
      });
      if (!kids.length) tb.append(h('tr', {}, h('td', { colspan: 4, class: 'empty', text: 'This folder is empty.' })));
      table.append(tb);
      status.textContent = `${kids.length} items`;
    }
    function details(k, mod) {
      const created = k.created ? new Date(k.created) : k.createdRel ? when(k.createdRel) : mod;
      status.textContent = `${k.name} · ${KIND[k.type]}${k.type === 'folder' ? '' : ' · ' + fmtSize(k.size || (k.text || '').length)} · Modified ${mod ? mod.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'} · Created ${created ? created.toLocaleDateString([], { dateStyle: 'medium' }) : '—'}`;
    }
    function render() { renderSide(); renderCrumbs(); renderTable(); win.setTitle(cwd ? `Files — ${cwd.split('/').pop()}` : 'Files'); }
    win.onArgs = (a) => {
      if (!a?.path) return;
      const node = find(root, a.path);
      if (!node) return;
      if (node.type === 'folder') go(node.path);
      else { go(node.path.split('/').slice(0, -1).join('/')); selected = node.path; renderTable(); openFile(os, node); }
    };
    render();
    win.onArgs(args);
  },
};
