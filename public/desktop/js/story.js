// The desktop's own small timeline (D-023): active time is counted only while the page is
// visible and the player has used the mouse or keyboard in the last minute. After about nine
// active minutes, Carol's forwarded request arrives in Mail. Nothing else is gated.
import * as store from './store.js';
import { when } from './util.js';

const REQUEST_AFTER = 9 * 60; // seconds of active use after setup
let lastInput = Date.now();

export function start(os) {
  ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach((e) => addEventListener(e, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - lastInput > 60000) return;
    const active = store.get('active', 0) + 5;
    store.set('active', active);
    const mail = store.get('mail', {});
    if (active >= REQUEST_AFTER && !mail.request) deliverRequest(os);
  }, 5000);
}

export function deliverRequest(os) {
  store.update('mail', (m) => ({ ...m, request: Date.now() }), {});
  os.sound.play('mail');
  os.notify({ app: 'mail', title: 'Carol Wendt', body: 'Fwd: Your first batch is ready', open: { app: 'mail', args: { id: 'request' } } });
}

export { when };
