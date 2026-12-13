// Minesweeper: three sizes, first click always safe, flags (right-click or long press),
// chording (click a revealed number), timer, best times kept.
import { h } from '../util.js';
import * as store from '../store.js';

const LEVELS = { beginner: [9, 9, 10], intermediate: [16, 16, 40], expert: [30, 16, 99] };
const DEFAULT_STATS = { beginner: { best: 71, played: 212, won: 131 }, intermediate: { best: 268, played: 64, won: 19 }, expert: { best: null, played: 9, won: 0 } };

export default {
  id: 'minesweeper', title: 'Minesweeper', icon: '💣', width: 420, height: 520,
  open({ win, os }) {
    let level = store.get('mines-level', 'beginner');
    let W, H, M, cells, started, over, timer, t0, flags, revealed;
    const face = h('button', { class: 'ms-face', 'aria-label': 'New game', text: '🙂' });
    const minesEl = h('span', { class: 'ms-num' }), timeEl = h('span', { class: 'ms-num' });
    const grid = h('div', { class: 'ms-grid' });
    const status = h('p', { class: 'ms-status muted', 'aria-live': 'polite' });
    const sel = h('select', { 'aria-label': 'Difficulty' }, Object.keys(LEVELS).map((k) => h('option', { value: k, selected: k === level, text: k[0].toUpperCase() + k.slice(1) })));
    const statsBtn = h('button', { class: 'btn', text: 'Statistics' });
    win.body.append(h('div', { class: 'ms' }, h('div', { class: 'toolbar' }, sel, statsBtn), h('div', { class: 'ms-top' }, minesEl, face, timeEl), h('div', { class: 'ms-wrap' }, grid), status));

    const stats = () => store.get('mines-stats', DEFAULT_STATS);
    const idx = (x, y) => y * W + x;
    const around = (i) => {
      const x = i % W, y = (i / W) | 0, out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((dx || dy) && nx >= 0 && ny >= 0 && nx < W && ny < H) out.push(idx(nx, ny));
      }
      return out;
    };
    function reset() {
      [W, H, M] = LEVELS[level];
      cells = Array.from({ length: W * H }, () => ({ mine: false, n: 0, open: false, flag: false }));
      started = false; over = false; flags = 0; revealed = 0;
      clearInterval(timer); timeEl.textContent = '000'; face.textContent = '🙂'; status.textContent = '';
      grid.style.gridTemplateColumns = `repeat(${W}, 24px)`;
      grid.textContent = '';
      cells.forEach((c, i) => {
        const b = h('button', { class: 'ms-cell', 'aria-label': `Row ${((i / W) | 0) + 1}, column ${(i % W) + 1}, hidden` });
        c.el = b;
        b.addEventListener('click', () => clickCell(i));
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); flag(i); });
        let press;
        b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') press = setTimeout(() => { press = 'done'; flag(i); }, 450); if (!over && e.button === 0) face.textContent = '😮'; });
        b.addEventListener('pointerup', () => { if (press && press !== 'done') clearTimeout(press); if (!over) face.textContent = '🙂'; });
        grid.append(b);
      });
      updateMines();
      const want = W * 26 + 40, wantH = H * 26 + 190;
      if (!win.el.classList.contains('max')) { win.el.style.width = Math.min(want, innerWidth - 90) + 'px'; win.el.style.height = Math.min(wantH, innerHeight - 20) + 'px'; }
    }
    function plant(safe) {
      const banned = new Set([safe, ...around(safe)]);
      let placed = 0;
      while (placed < M) {
        const i = Math.floor(Math.random() * W * H);
        if (!cells[i].mine && !banned.has(i)) { cells[i].mine = true; placed++; }
      }
      cells.forEach((c, i) => { c.n = around(i).filter((j) => cells[j].mine).length; });
      started = true; t0 = Date.now();
      timer = setInterval(() => { timeEl.textContent = String(Math.min(999, Math.floor((Date.now() - t0) / 1000))).padStart(3, '0'); }, 250);
    }
    function updateMines() { minesEl.textContent = String(Math.max(-99, M - flags)).padStart(3, '0'); }
    function flag(i) {
      const c = cells[i];
      if (over || c.open) return;
      c.flag = !c.flag; flags += c.flag ? 1 : -1;
      c.el.textContent = c.flag ? '🚩' : '';
      c.el.setAttribute('aria-label', c.el.getAttribute('aria-label').replace(/, (hidden|flagged)$/, c.flag ? ', flagged' : ', hidden'));
      os.sound.play('click');
      updateMines();
    }
    function show(i) {
      const stack = [i];
      while (stack.length) {
        const j = stack.pop(), c = cells[j];
        if (c.open || c.flag) continue;
        c.open = true; revealed++;
        c.el.classList.add('open');
        c.el.textContent = c.n || '';
        if (c.n) c.el.dataset.n = c.n;
        c.el.setAttribute('aria-label', c.el.getAttribute('aria-label').replace(/hidden$/, c.n ? `${c.n}` : 'empty'));
        if (!c.n) stack.push(...around(j));
      }
    }
    function clickCell(i) {
      if (over) return;
      const c = cells[i];
      if (c.flag) return;
      if (!started) plant(i);
      if (c.open) { // chord
        const nb = around(i);
        if (c.n && nb.filter((j) => cells[j].flag).length === c.n) {
          for (const j of nb) {
            if (cells[j].open || cells[j].flag) continue;
            if (cells[j].mine) return lose(j);
            show(j);
          }
        }
      } else if (c.mine) return lose(i);
      else { show(i); os.sound.play('click'); }
      if (!over && revealed === W * H - M) win_();
    }
    function record(won) {
      const s = structuredClone(stats());
      const r = s[level] || { best: null, played: 0, won: 0 };
      r.played++;
      const secs = Math.floor((Date.now() - t0) / 1000);
      if (won) { r.won++; if (r.best === null || secs < r.best) { r.best = secs; status.textContent = `New best time: ${secs} seconds.`; } }
      s[level] = r;
      store.set('mines-stats', s);
    }
    function lose(i) {
      over = true; clearInterval(timer); face.textContent = '😵';
      cells.forEach((c) => { if (c.mine && !c.flag) { c.el.textContent = '💣'; c.el.classList.add('open'); } else if (c.flag && !c.mine) c.el.textContent = '❌'; });
      cells[i].el.classList.add('boom');
      os.sound.play('boom');
      status.textContent = 'Game over. Click the face to play again.';
      record(false);
    }
    function win_() {
      over = true; clearInterval(timer); face.textContent = '😎';
      cells.forEach((c) => { if (c.mine && !c.flag) { c.flag = true; c.el.textContent = '🚩'; } });
      flags = M; updateMines();
      os.sound.play('win');
      if (!status.textContent) status.textContent = `You cleared the board in ${Math.floor((Date.now() - t0) / 1000)} seconds.`;
      record(true);
    }
    face.onclick = reset;
    sel.onchange = () => { level = sel.value; store.set('mines-level', level); reset(); };
    statsBtn.onclick = () => {
      const s = stats();
      status.textContent = Object.entries(s).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)}: best ${v.best === null ? '—' : v.best + ' s'}, won ${v.won} of ${v.played}`).join(' · ');
    };
    reset();
  },
};
