// Notes: Carol's notes, editable; the player's changes are kept. Starts from data/notes.json.
import { h, data, when, fmtDate } from '../util.js';
import * as store from '../store.js';

export default {
  id: 'notes', title: 'Notes', icon: '🗒️', pinned: true, width: 760, height: 500,
  async open({ win, os }) {
    if (!store.get('notes')) {
      const d = await data('notes');
      store.set('notes', d.notes.map((n) => ({ ...n, at: +when(n.rel) })));
    }
    let sel = store.get('notes')[0]?.id;
    const list = h('div', { class: 'app-side' });
    const title = h('input', { class: 'note-title', 'aria-label': 'Title' });
    const body = h('textarea', { class: 'note-body', 'aria-label': 'Note' });
    const meta = h('p', { class: 'muted note-meta' });
    const editor = h('div', { class: 'note-editor' }, meta, title, body);
    const search = h('input', { type: 'search', placeholder: 'Search notes', 'aria-label': 'Search notes', class: 'note-search' });
    win.body.append(h('div', { class: 'app-split' }, h('div', { style: { display: 'flex', flexDirection: 'column', minHeight: 0, background: '#f4f0e9', borderRight: '1px solid var(--line)' } },
      h('div', { class: 'toolbar' }, search, h('button', { class: 'btn', 'aria-label': 'New note', onclick: add, text: '＋' })), list), editor));

    const notes = () => store.get('notes', []);
    const save = (patch) => store.update('notes', (ns) => ns.map((n) => (n.id === sel ? { ...n, ...patch, at: Date.now() } : n)), []);
    function renderList() {
      list.textContent = '';
      const q = search.value.trim().toLowerCase();
      const items = notes().filter((n) => !q || (n.title + ' ' + n.body).toLowerCase().includes(q)).sort((a, b) => (b.pinned - a.pinned) || (b.at - a.at));
      items.forEach((n) => list.append(h('button', { 'aria-current': String(n.id === sel), onclick: () => { sel = n.id; render(); }, style: { display: 'grid', gap: '2px' } },
        h('strong', { text: (n.pinned ? '📌 ' : '') + (n.title || 'Untitled') }), h('small', { class: 'muted', text: fmtDate(new Date(n.at), false) + '  ' + n.body.replace(/\s+/g, ' ').slice(0, 40) }))));
      if (!items.length) list.append(h('p', { class: 'muted', style: { padding: '10px' }, text: 'No notes.' }));
    }
    function renderEditor() {
      const n = notes().find((x) => x.id === sel);
      editor.hidden = !n;
      if (!n) return;
      title.value = n.title; body.value = n.body;
      meta.textContent = '';
      meta.append(`Edited ${new Date(n.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}  `,
        h('button', { class: 'btn', onclick: () => { save({ pinned: !n.pinned }); render(); }, text: n.pinned ? 'Unpin' : 'Pin' }), ' ',
        h('button', { class: 'btn', onclick: () => { store.update('notes', (ns) => ns.filter((x) => x.id !== sel), []); os.sound.play('trash'); sel = notes()[0]?.id; render(); }, text: 'Delete' }));
    }
    function render() { renderList(); renderEditor(); }
    function add() {
      const id = 'n' + Date.now();
      store.update('notes', (ns) => [{ id, title: '', body: '', at: Date.now() }, ...ns], []);
      sel = id; render(); title.focus();
    }
    title.addEventListener('input', () => { save({ title: title.value }); renderList(); });
    body.addEventListener('input', () => { save({ body: body.value }); renderList(); });
    search.addEventListener('input', renderList);
    render();
  },
};
