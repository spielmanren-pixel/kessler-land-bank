// Settings: appearance, sound, notifications, people, about. Everything lives in store 'settings'
// and is applied by os.applySettings().
import { h, WALLS, ACCENTS } from '../util.js';
import * as store from '../store.js';

const SECTIONS = [['look', 'Appearance'], ['sound', 'Sound'], ['notify', 'Notifications'], ['people', 'People'], ['about', 'About this computer']];

export default {
  id: 'settings', title: 'Settings', icon: '⚙️', pinned: false, width: 720, height: 520,
  open({ win, os, args }) {
    let sec = args?.section || 'look';
    const side = h('div', { class: 'app-side', role: 'tablist', 'aria-label': 'Settings' });
    const main = h('div', { class: 'set-main', role: 'tabpanel' });
    win.body.append(h('div', { class: 'app-split' }, side, main));
    const get = () => store.get('settings', {});
    const put = (patch) => { store.set('settings', { ...get(), ...patch }); os.applySettings(); };

    function render() {
      side.textContent = '';
      for (const [id, label] of SECTIONS) side.append(h('button', { role: 'tab', 'aria-selected': String(id === sec), 'aria-current': String(id === sec), onclick: () => { sec = id; render(); }, text: label }));
      main.textContent = '';
      ({ look, sound, notify, people, about })[sec]();
    }
    const row = (label, ...ctl) => h('div', { class: 'set-row' }, h('div', { class: 'set-label', text: label }), h('div', { class: 'set-ctl' }, ...ctl));
    const toggle = (label, on, set) => {
      const b = h('button', { class: 'set-toggle', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: () => { set(!on); os.sound.play('click'); render(); } });
      return b;
    };

    function look() {
      const s = get();
      main.append(h('h2', { text: 'Appearance' }));
      main.append(row('Background', h('div', { class: 'set-swatches' }, Object.entries(WALLS).map(([k, [name, css]]) =>
        h('button', { class: 'set-wall', 'aria-label': name, title: name, 'aria-pressed': String((s.wallpaper || '') === k), style: { backgroundImage: css }, onclick: () => { put({ wallpaper: k }); render(); } })))));
      if ((s.wallpaper || '').startsWith('photo:')) main.append(h('p', { class: 'muted', text: 'Using a photo from Pictures.' }));
      main.append(row('Accent colour', h('div', { class: 'set-swatches' }, Object.entries(ACCENTS).map(([c, name]) =>
        h('button', { class: 'set-accent', 'aria-label': name, title: name, 'aria-pressed': String((s.accent || '#2f5d62') === c), style: { background: c }, onclick: () => { put({ accent: c }); render(); } })))));
      const sizes = [[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']];
      main.append(row('Text size', h('div', { class: 'set-seg', role: 'radiogroup', 'aria-label': 'Text size' }, sizes.map(([v, name]) =>
        h('button', { role: 'radio', 'aria-checked': String((s.scale || 1) === v), onclick: () => { put({ scale: v }); render(); }, text: name })))));
    }

    function sound() {
      const s = get();
      main.append(h('h2', { text: 'Sound' }));
      main.append(row('System sounds', toggle('System sounds', !s.mute, (v) => put({ mute: !v }))));
      const vol = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round((s.volume ?? 0.6) * 100)), 'aria-label': 'Volume', disabled: !!s.mute });
      vol.addEventListener('change', () => { put({ volume: vol.value / 100 }); os.sound.play('notify'); });
      main.append(row('Volume', vol, ' ', h('button', { class: 'btn', onclick: () => os.sound.play('notify'), text: 'Test' })));
    }

    function notify() {
      const s = get();
      main.append(h('h2', { text: 'Notifications' }));
      main.append(row('Do not disturb', toggle('Do not disturb', !!s.dnd, (v) => put({ dnd: v }))));
      main.append(h('p', { class: 'muted', text: 'While Do not disturb is on, new messages arrive quietly and collect under the bell.' }));
    }

    function people() {
      const u = store.get('setup', {});
      main.append(h('h2', { text: 'People on this computer' }));
      main.append(h('div', { class: 'set-person' }, h('span', { class: 'set-avatar', text: 'C' }), h('div', {}, h('strong', { text: 'Carol Wendt' }), h('div', { class: 'muted', text: 'Owner · carol.wendt@halden.mail' }))));
      main.append(h('div', { class: 'set-person' }, h('span', { class: 'set-avatar you', text: (u.name || '?').slice(0, 1).toUpperCase() }),
        h('div', {}, h('strong', { text: u.name || 'Guest' }), h('div', { class: 'muted', text: `Shared access${u.rel ? ' · ' + u.rel : ''} · added ${u.at ? new Date(u.at).toLocaleDateString([], { dateStyle: 'medium' }) : 'today'}` }))));
      main.append(h('p', { class: 'muted', text: 'Shared people can use Carol’s apps and mail. Only the owner can remove people.' }));
    }

    function about() {
      main.append(h('h2', { text: 'About this computer' }));
      const days = Math.floor((performance.now() / 1000 + 3 * 86400 + 4 * 3600) / 86400);
      [['Name', 'CAROL-DESK'], ['System', 'Halden 7.2'], ['Model', 'Brightline A24 all-in-one'], ['Memory', '8 GB'], ['Storage', '212 GB free of 476 GB'],
        ['Last backup', 'Weekly, completed on schedule'], ['Up for', `${days} days`], ['Registered to', 'Carol Wendt']].forEach(([k, v]) => main.append(row(k, h('span', { text: v }))));
    }
    win.onArgs = (a) => { if (a?.section) { sec = a.section; render(); } };
    render();
  },
};
