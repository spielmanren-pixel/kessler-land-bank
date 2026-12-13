// "Add a person to this computer": Halden's shared-user setup, shown over the lock screen.
// Carol left a note as the lock-screen message asking the player to fill it in (D-023).
import { h } from '../util.js';

export default {
  id: 'setup',
  open({ root, os, done }) {
    const err = h('p', { class: 'err', role: 'alert', hidden: true });
    const name = h('input', { id: 'su-name', autocomplete: 'off', maxlength: 40, required: true });
    const call = h('input', { id: 'su-call', autocomplete: 'off', maxlength: 30, placeholder: 'Optional' });
    const rel = h('select', { id: 'su-rel' }, ['Family', 'Friend', 'Neighbor', 'Other'].map((r) => h('option', { text: r })));
    const pin = h('input', { id: 'su-pin', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', required: true });
    const pin2 = h('input', { id: 'su-pin2', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', required: true });
    const share = h('input', { id: 'su-share', type: 'checkbox', checked: true });
    const form = h('form', { novalidate: true },
      h('div', { class: 'field' }, h('label', { for: 'su-name', text: 'Your name' }), name),
      h('div', { class: 'field' }, h('label', { for: 'su-call', text: 'What should Carol’s apps call you?' }), call),
      h('div', { class: 'field' }, h('label', { for: 'su-rel', text: 'You are Carol’s' }), rel),
      h('div', { class: 'field' }, h('label', { for: 'su-pin', text: 'Choose a 4-digit passcode' }), pin),
      h('div', { class: 'field' }, h('label', { for: 'su-pin2', text: 'Type it again' }), pin2),
      h('label', { class: 'field', style: { gridTemplateColumns: 'auto 1fr', alignItems: 'start', gap: '8px' } }, share,
        h('span', { text: 'Use Carol’s shared Mail, Files, Photos, Calendar and Notes while you’re signed in. Carol turned on sharing for this computer.' })),
      err,
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px' } }, h('button', { class: 'btn primary', type: 'submit', text: 'Finish setup' })));
    const time = h('div', { class: 'time', 'aria-hidden': 'true' });
    const tick = () => { const d = new Date(); time.innerHTML = `<b>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b>${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`; };
    tick();
    const t = setInterval(tick, 10000);
    const card = h('div', { class: 'card', role: 'dialog', 'aria-labelledby': 'su-h' },
      h('div', { class: 'note', text: 'For you, love. Fill this in so the computer knows you. Everything you need is in my email. Biscuit gets fed at 7 and 5! — C.' }),
      h('h1', { id: 'su-h', text: 'Add a person to this computer' }),
      h('p', { class: 'muted', text: 'Carol Wendt invited someone to use this computer. Set up your sign-in to continue.' }),
      form);
    const hint = h('p', { class: 'lock-hint', text: 'Shared computer · To start over from the very beginning at any time, press Ctrl + Shift + Home.' });
    const lock = h('div', { class: 'lock' }, time, card, hint);
    root.append(lock);
    name.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = name.value.trim();
      const msg = !n ? 'Enter your name.'
        : !/^\d{4}$/.test(pin.value) ? 'The passcode must be 4 digits.'
          : pin.value !== pin2.value ? 'The passcodes don’t match.' : '';
      if (msg) { err.textContent = msg; err.hidden = false; os.sound.play('error'); return; }
      os.store.set('setup', { done: true, name: n, call: call.value.trim() || n.split(/\s+/)[0], rel: rel.value, share: share.checked, at: Date.now() });
      os.store.flush();
      clearInterval(t);
      lock.remove();
      done();
    });
  },
};
