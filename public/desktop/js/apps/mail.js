// Mail: Carol's mailbox (shared). Inbox, Drafts, Sent, Archive, Trash, Contacts.
// Message text comes from data/mail.json; what the player does (read, moved, drafts, sent)
// is kept in the desktop store under `mail`.
import { h, rich, data, when, fmtDate } from '../util.js';
import * as store from '../store.js';

const FOLDERS = [['inbox', 'Inbox'], ['drafts', 'Drafts'], ['sent', 'Sent'], ['archive', 'Archive'], ['trash', 'Trash']];
let cachedUnread = 0;

function personalise(text) {
  const s = store.get('setup', {});
  return String(text ?? '').replaceAll('{name}', s.name || '').replaceAll('{call}', s.call || s.name || 'love');
}

function allMessages(d) {
  const m = store.get('mail', {});
  const list = d.messages.map((x) => ({ ...x, date: when(x.rel), folder: m.folder?.[x.id] || x.folder }));
  if (m.request) list.push({ ...d.request, date: new Date(m.request), folder: m.folder?.request || 'inbox' });
  for (const x of m.drafts || []) list.push({ ...x, date: new Date(x.at), folder: m.folder?.[x.id] || 'drafts', mine: true });
  for (const x of m.sent || []) list.push({ ...x, date: new Date(x.at), folder: m.folder?.[x.id] || 'sent', mine: true });
  return list.sort((a, b) => b.date - a.date);
}

function isRead(x) {
  const m = store.get('mail', {});
  return x.mine || (m.read?.[x.id] ?? (x.read || false));
}

export default {
  id: 'mail', title: 'Mail', icon: '✉️', pinned: true, onDesk: false, width: 920, height: 580,
  badge: () => (cachedUnread ? String(cachedUnread) : ''),
  async open({ win, os, args }) {
    const d = await data('mail');
    let folder = 'inbox', current = null;
    const side = h('nav', { class: 'app-side', 'aria-label': 'Mail folders' });
    const list = h('div', { class: 'mail-list' });
    const view = h('div', { class: 'mail-view' });
    win.body.append(h('div', { class: 'mail' }, side, list, view));

    const counts = () => {
      const all = allMessages(d);
      cachedUnread = all.filter((x) => x.folder === 'inbox' && !isRead(x)).length;
      return all;
    };
    const mark = (id, read) => store.update('mail', (m) => ({ ...m, read: { ...(m.read || {}), [id]: read } }), {});
    const move = (id, to) => store.update('mail', (m) => ({ ...m, folder: { ...(m.folder || {}), [id]: to } }), {});

    function renderSide() {
      const all = counts();
      side.textContent = '';
      side.append(h('button', { class: 'btn primary', style: { justifyContent: 'center', marginBottom: '8px', color: '#fff' }, onclick: () => compose({}), text: 'New message' }));
      for (const [id, label] of FOLDERS) {
        const n = id === 'inbox' ? all.filter((x) => x.folder === 'inbox' && !isRead(x)).length : id === 'drafts' ? all.filter((x) => x.folder === 'drafts').length : 0;
        side.append(h('button', { 'aria-current': String(folder === id), onclick: () => { folder = id; current = null; render(); } }, h('span', { text: label }), n ? h('span', { class: 'muted', text: String(n) }) : ''));
      }
      side.append(h('h3', { text: 'People' }), h('button', { 'aria-current': String(folder === 'contacts'), onclick: () => { folder = 'contacts'; current = null; render(); }, text: 'Contacts' }));
    }

    function renderList() {
      list.textContent = '';
      if (folder === 'contacts') {
        d.contacts.forEach((c) => list.append(h('button', { class: 'mail-item' + (current === c ? ' sel' : ''), onclick: () => { current = c; render(); } },
          h('strong', { text: c.name }), h('span', { class: 'muted', text: c.email }))));
        return;
      }
      const items = counts().filter((x) => x.folder === folder);
      if (!items.length) { list.append(h('p', { class: 'empty', text: 'Nothing here.' })); return; }
      for (const x of items) {
        const who = x.mine ? `To: ${x.to || '(no recipient)'}` : x.from.name;
        list.append(h('button', { class: 'mail-item' + (isRead(x) ? '' : ' unread') + (current?.id === x.id ? ' sel' : ''), onclick: () => { current = x; if (!x.mine) mark(x.id, true); render(); } },
          h('span', { class: 'row' }, h('strong', { text: who }), h('small', { class: 'muted', text: fmtDate(x.date, false) })),
          h('span', { class: 'subj', text: personalise(x.subject) || '(no subject)' }),
          h('span', { class: 'snip muted', text: personalise(x.body).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').slice(0, 90) })));
      }
    }

    function renderView() {
      view.textContent = '';
      if (!current) { view.append(h('p', { class: 'empty', text: folder === 'contacts' ? 'Select a contact.' : 'Select a message to read it.' })); return; }
      if (folder === 'contacts') {
        const c = current;
        view.append(h('div', { class: 'mail-head' }, h('h2', { text: c.name }), h('p', { class: 'muted', text: c.email }), c.phone ? h('p', { text: c.phone }) : '', c.note ? h('p', { text: c.note }) : ''),
          h('div', { class: 'toolbar' }, h('button', { class: 'btn', onclick: () => compose({ to: c.email }), text: 'Write to ' + c.name.split(' ')[0] })));
        return;
      }
      const x = current;
      if (x.mine && x.folder === 'drafts') { compose(x); return; }
      const bar = h('div', { class: 'toolbar' },
        x.mine ? '' : h('button', { class: 'btn', onclick: () => compose({ to: x.from.email, subject: /^re:/i.test(x.subject) ? x.subject : 'Re: ' + personalise(x.subject), quote: x }), text: 'Reply' }),
        h('button', { class: 'btn', onclick: () => compose({ subject: 'Fwd: ' + personalise(x.subject), quote: x }), text: 'Forward' }),
        x.folder !== 'archive' ? h('button', { class: 'btn', onclick: () => { move(x.id, 'archive'); current = null; render(); }, text: 'Archive' }) : h('button', { class: 'btn', onclick: () => { move(x.id, 'inbox'); current = null; render(); }, text: 'Move to Inbox' }),
        x.mine ? '' : h('button', { class: 'btn', onclick: () => { mark(x.id, false); current = null; render(); }, text: 'Mark unread' }),
        x.folder !== 'trash' ? h('button', { class: 'btn', onclick: () => { move(x.id, 'trash'); os.sound.play('trash'); current = null; render(); }, text: 'Delete' }) : '');
      const body = h('div', { class: 'mail-body' });
      body.innerHTML = rich(personalise(x.body));
      body.addEventListener('click', (e) => {
        const a = e.target.closest('[data-link]');
        if (!a) return;
        e.preventDefault();
        const target = a.getAttribute('data-link');
        if (target === 'portal') os.leaveFor('/desktop/exit');
        else if (target.startsWith('file:')) os.open('files', { path: target.slice(5) });
        else os.open('browser', { url: target });
      });
      const att = (x.attachments || []).map((f) => h('button', { class: 'btn', onclick: () => os.open('files', { path: f }), text: '📎 ' + f.split('/').pop() }));
      view.append(bar, h('div', { class: 'mail-head' },
        h('h2', { text: personalise(x.subject) || '(no subject)' }),
        h('p', {}, h('strong', { text: x.mine ? 'Carol Wendt' : x.from.name }), h('span', { class: 'muted', text: ` <${x.mine ? 'carol.wendt@halden.mail' : x.from.email}>` })),
        h('p', { class: 'muted', text: `To: ${x.mine ? x.to : (x.to || 'Carol Wendt')} · ${x.date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` })),
      att.length ? h('div', { class: 'toolbar' }, att) : '', body);
    }

    function compose(init) {
      current = null;
      view.textContent = '';
      const to = h('input', { value: init.to || '', 'aria-label': 'To' });
      const subject = h('input', { value: init.subject || '', 'aria-label': 'Subject' });
      const quoted = init.quote ? `\n\n----- ${init.quote.from?.name || 'Carol Wendt'} wrote -----\n${personalise(init.quote.body).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')}` : '';
      const body = h('textarea', { 'aria-label': 'Message', rows: 14 });
      body.value = init.text ?? quoted;
      const fromData = !!init.id && d.messages.some((m) => m.id === init.id);
      const id = fromData || !init.id ? 'd' + Date.now() : init.id;
      const retire = (m) => (fromData ? { ...m, folder: { ...(m.folder || {}), [init.id]: 'gone' } } : m);
      const save = (kind) => {
        const rec = { id, to: to.value.trim(), subject: subject.value.trim(), body: body.value, text: body.value, at: Date.now() };
        store.update('mail', (m) => {
          const drafts = (m.drafts || []).filter((x) => x.id !== id);
          const sent = m.sent || [];
          return retire(kind === 'send' ? { ...m, drafts, sent: [...sent, rec] } : { ...m, drafts: [...drafts, rec] });
        }, {});
      };
      const status = h('span', { class: 'muted', role: 'status' });
      view.append(h('div', { class: 'toolbar' },
        h('button', { class: 'btn primary', onclick: () => {
          if (!/@/.test(to.value)) { status.textContent = 'Add a recipient’s email address.'; os.sound.play('error'); return; }
          save('send'); os.sound.play('click'); folder = 'sent'; render();
        }, text: 'Send' }),
        h('button', { class: 'btn', onclick: () => { save('draft'); status.textContent = 'Saved to Drafts.'; renderSide(); }, text: 'Save draft' }),
        h('button', { class: 'btn', onclick: () => { store.update('mail', (m) => retire({ ...m, drafts: (m.drafts || []).filter((x) => x.id !== id) }), {}); render(); }, text: 'Discard' }),
        status),
      h('div', { class: 'compose' }, h('label', { class: 'field' }, 'To', to), h('label', { class: 'field' }, 'Subject', subject), body));
      to.focus();
    }

    function render() { renderSide(); renderList(); renderView(); }
    const off = store.onChange((k) => { if (k === 'mail' && !view.querySelector('.compose')) { renderSide(); renderList(); } });
    win.onClose = off;
    win.onArgs = (a) => {
      if (!a?.id) return;
      const x = counts().find((m) => m.id === a.id);
      if (x) { folder = x.folder; current = x; mark(x.id, true); render(); }
    };
    render();
    win.onArgs(args);
  },
};

// Keep the rail badge current even before Mail is opened.
data('mail').then((d) => {
  const upd = () => { cachedUnread = allMessages(d).filter((x) => x.folder === 'inbox' && !isRead(x)).length; };
  upd();
  store.onChange((k) => { if (k === 'mail') upd(); });
});
