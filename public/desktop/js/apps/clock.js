// Clock: time, a few other places, a kitchen timer and a stopwatch. Timer end plays a sound
// only because the player started it.
import { h } from '../util.js';

const PLACES = [['Phoenix (Joyce)', 'America/Phoenix'], ['New York', 'America/New_York'], ['London', 'Europe/London']];

export default {
  id: 'clock', title: 'Clock', icon: '⏰', width: 520, height: 460,
  open({ win, os }) {
    const big = h('div', { class: 'clk-big', 'aria-live': 'off' });
    const date = h('div', { class: 'muted' });
    const places = h('ul', { class: 'clk-places' });
    const tOut = h('div', { class: 'clk-num', text: '5:00' });
    const sOut = h('div', { class: 'clk-num', text: '0:00.0' });
    let tLeft = 300, tEnd = 0, tRun = false, sStart = 0, sAcc = 0, sRun = false;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const tBtn = h('button', { class: 'btn primary', text: 'Start' });
    const sBtn = h('button', { class: 'btn primary', text: 'Start' });
    const adj = (d) => { if (!tRun) { tLeft = Math.max(60, Math.min(5940, tLeft + d)); tOut.textContent = fmt(tLeft); } };
    tBtn.onclick = () => {
      if (tRun) { tLeft = Math.max(0, (tEnd - Date.now()) / 1000); tRun = false; } else { tEnd = Date.now() + tLeft * 1000; tRun = true; }
      tBtn.textContent = tRun ? 'Pause' : 'Start';
    };
    sBtn.onclick = () => {
      if (sRun) { sAcc += Date.now() - sStart; sRun = false; } else { sStart = Date.now(); sRun = true; }
      sBtn.textContent = sRun ? 'Stop' : 'Start';
    };
    win.body.append(h('div', { class: 'clk' }, big, date, places,
      h('div', { class: 'clk-row' },
        h('section', { class: 'clk-box', 'aria-label': 'Timer' }, h('h3', { text: 'Timer' }), tOut,
          h('div', {}, h('button', { class: 'btn', 'aria-label': '−1 minute', text: '−1', onclick: () => adj(-60) }), ' ', tBtn, ' ',
            h('button', { class: 'btn', 'aria-label': '+1 minute', text: '+1', onclick: () => adj(60) }), ' ',
            h('button', { class: 'btn', text: 'Reset', onclick: () => { tRun = false; tLeft = 300; tBtn.textContent = 'Start'; tOut.textContent = fmt(tLeft); } }))),
        h('section', { class: 'clk-box', 'aria-label': 'Stopwatch' }, h('h3', { text: 'Stopwatch' }), sOut,
          h('div', {}, sBtn, ' ', h('button', { class: 'btn', text: 'Reset', onclick: () => { sRun = false; sAcc = 0; sBtn.textContent = 'Start'; sOut.textContent = '0:00.0'; } }))))));
    function tick() {
      if (!win.el.isConnected) return clearInterval(iv);
      const now = new Date();
      big.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
      date.textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + ' · Ardell';
      places.textContent = '';
      for (const [name, tz] of PLACES) {
        let t;
        try { t = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: tz }); } catch { t = '—'; }
        places.append(h('li', {}, h('span', { text: name }), h('strong', { text: t })));
      }
      if (tRun) {
        const left = (tEnd - Date.now()) / 1000;
        if (left <= 0) { tRun = false; tLeft = 300; tBtn.textContent = 'Start'; tOut.textContent = 'Done'; os.sound.play('notify'); os.notify({ app: 'clock', title: 'Timer', body: 'Time’s up.' }); }
        else tOut.textContent = fmt(Math.ceil(left));
      }
      if (sRun) { const s = (sAcc + Date.now() - sStart) / 1000; sOut.textContent = `${fmt(s)}.${Math.floor((s * 10) % 10)}`; }
    }
    const iv = setInterval(tick, 100);
    tick();
  },
};
