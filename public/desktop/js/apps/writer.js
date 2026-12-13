// Writer: opens documents (editable, saved) and spreadsheets (read-only table) from Files.
import { h } from '../util.js';
import * as store from '../store.js';
import { tree, find } from './files.js';

export default {
  id: 'writer', title: 'Writer', icon: '📝', hidden: false, width: 700, height: 560,
  async open({ win, os, args }) {
    const area = h('div', { class: 'writer' });
    win.body.append(area);
    async function show(path) {
      const root = await tree(); // re-read: Files may have made a new document since
      area.textContent = '';
      const node = path ? find(root, path) : null;
      if (!node) {
        area.append(h('p', { class: 'empty', text: 'Open a document from Files.' }), h('p', { style: { textAlign: 'center' } }, h('button', { class: 'btn', onclick: () => os.open('files', { path: 'Documents' }), text: 'Open Files' })));
        win.setTitle('Writer');
        return;
      }
      win.setTitle(`${node.name} — ${node.type === 'sheet' ? 'Sheets' : 'Writer'}`);
      if (node.type === 'sheet') {
        const rows = String(node.text || '').trim().split('\n').map((r) => r.split('\t'));
        const t = h('table', { class: 'sheet' }, h('thead', {}, h('tr', {}, h('th', { text: '' }), rows[0].map((_, i) => h('th', { scope: 'col', text: String.fromCharCode(65 + i) })))),
          h('tbody', {}, rows.map((r, i) => h('tr', {}, h('th', { scope: 'row', text: String(i + 1) }), r.map((c) => h('td', { class: i === 0 ? 'hd' : /^-?[$\d.,]+$/.test(c) ? 'num' : '', text: c }))))));
        area.append(h('div', { class: 'sheet-wrap' }, t));
        return;
      }
      const docs = store.get('docs', {});
      const ta = h('textarea', { class: 'writer-page', 'aria-label': node.name, spellcheck: 'true' });
      ta.value = docs[node.path] ?? node.text ?? '';
      const saved = h('span', { class: 'muted', role: 'status' });
      let t;
      ta.addEventListener('input', () => {
        clearTimeout(t);
        saved.textContent = 'Editing…';
        t = setTimeout(() => { store.update('docs', (d) => ({ ...d, [node.path]: ta.value }), {}); saved.textContent = 'All changes saved'; }, 500);
      });
      area.append(h('div', { class: 'toolbar' }, h('strong', { text: node.name }), h('span', { style: { flex: 1 } }), saved), h('div', { class: 'writer-desk' }, ta));
    }
    win.onArgs = (a) => show(a?.path);
    show(args?.path);
  },
};
