// Solitaire (Klondike): draw 1 or 3, drag or click-to-move, double-click to send home,
// undo, game kept between visits ('sol-game'), statistics ('sol-stats', starting from Carol's).
import { h } from '../util.js';
import * as store from '../store.js';

const SUITS = ['♠\uFE0E', '♥\uFE0E', '♦\uFE0E', '♣\uFE0E']; // text style, not emoji
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const red = (c) => c.s === 1 || c.s === 2;
const DEFAULT_STATS = { played: 1412, won: 389, best: 187, streak: 0 };

function deal(draw) {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const tab = [];
  for (let c = 0; c < 7; c++) { tab.push(deck.splice(0, c + 1)); tab[c][c].up = true; }
  return { stock: deck, waste: [], found: [[], [], [], []], tab, draw, moves: 0, t: 0, done: false };
}

export default {
  id: 'solitaire', title: 'Solitaire', icon: '🃏', width: 760, height: 580,
  open({ win, os }) {
    let g = store.get('sol-game') || deal(1);
    let undo = [], sel = null, tick = null;
    const board = h('div', { class: 'sol-board' });
    const info = h('span', { class: 'muted sol-info', 'aria-live': 'polite' });
    const drawSel = h('select', { 'aria-label': 'Draw' }, h('option', { value: '1', text: 'Draw one' }), h('option', { value: '3', text: 'Draw three' }));
    drawSel.value = String(g.draw);
    const undoBtn = h('button', { class: 'btn', text: 'Undo', onclick: () => { if (undo.length) { g = undo.pop(); sel = null; save(); render(); } } });
    win.body.append(h('div', { class: 'sol' }, h('div', { class: 'toolbar' },
      h('button', { class: 'btn', text: 'New game', onclick: newGame }), drawSel, undoBtn,
      h('button', { class: 'btn', text: 'Statistics', onclick: showStats }), h('span', { style: { flex: 1 } }), info), board));
    drawSel.addEventListener('change', () => newGame());

    const stats = () => store.get('sol-stats', DEFAULT_STATS);
    const save = () => store.set('sol-game', g);
    function newGame() {
      if (g.moves > 0 && !g.done) store.set('sol-stats', { ...stats(), played: stats().played + 1, streak: 0 });
      g = deal(Number(drawSel.value)); undo = []; sel = null; save(); render(); os.sound.play('click');
    }
    function snapshot() { undo.push(JSON.parse(JSON.stringify(g))); if (undo.length > 100) undo.shift(); }
    function startClock() {
      if (tick || g.done) return;
      tick = setInterval(() => { if (!win.el.isConnected) return clearInterval(tick); if (!document.hidden && g.moves) { g.t++; if (g.t % 10 === 0) save(); paintInfo(); } }, 1000);
    }

    // Pile addressing: ['tab', i] | ['found', i] | ['waste'] | ['stock']
    const pile = (p) => (p[0] === 'tab' ? g.tab[p[1]] : p[0] === 'found' ? g.found[p[1]] : g[p[0]]);
    function canPlace(cards, dest) {
      const c = cards[0], d = pile(dest), top = d[d.length - 1];
      if (dest[0] === 'found') return cards.length === 1 && (top ? top.s === c.s && top.r === c.r - 1 : c.r === 1);
      if (dest[0] === 'tab') return top ? top.up && red(top) !== red(c) && top.r === c.r + 1 : c.r === 13;
      return false;
    }
    function move(from, idx, dest) {
      const src = pile(from), cards = src.slice(idx);
      if (!cards.length || !canPlace(cards, dest)) return false;
      snapshot();
      src.splice(idx);
      pile(dest).push(...cards);
      if (from[0] === 'tab' && src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
      g.moves++;
      afterMove();
      return true;
    }
    function afterMove() {
      os.sound.play('click');
      if (g.found.every((f) => f.length === 13)) {
        g.done = true;
        const s = stats();
        store.set('sol-stats', { played: s.played + 1, won: s.won + 1, best: s.best ? Math.min(s.best, g.t) : g.t, streak: (s.streak || 0) + 1 });
        os.sound.play('win');
      }
      startClock(); save(); render();
    }
    function drawStock() {
      snapshot();
      if (!g.stock.length) { g.stock = g.waste.reverse().map((c) => ({ ...c, up: false })); g.waste = []; }
      else for (let i = 0; i < g.draw && g.stock.length; i++) g.waste.push({ ...g.stock.pop(), up: true });
      g.moves++; sel = null; afterMove();
    }
    function sendHome(from, idx) {
      if (idx !== pile(from).length - 1) return false;
      for (let f = 0; f < 4; f++) if (move(from, idx, ['found', f])) return true;
      return false;
    }
    // Click without a selection: pick up. With one: try to drop on the clicked pile.
    function clickPile(p, idx) {
      if (sel) {
        const ok = !(sel.from[0] === p[0] && sel.from[1] === p[1]) && move(sel.from, sel.idx, p);
        sel = null;
        if (!ok) render();
        return;
      }
      const src = pile(p);
      if (idx == null || idx < 0 || !src[idx]?.up || p[0] === 'stock') return;
      if (p[0] === 'waste' && idx !== src.length - 1) return;
      sel = { from: p, idx }; render();
    }
    function autoFinish() {
      let moved = true;
      while (moved) {
        moved = false;
        for (const p of [['waste'], ...g.tab.map((_, i) => ['tab', i])]) if (pile(p).length && sendHome(p, pile(p).length - 1)) { moved = true; break; }
      }
    }

    function cardEl(c, p, idx) {
      const el = h('div', { class: 'sol-card' + (c.up ? (red(c) ? ' red' : '') : ' down') + (sel && sel.from[0] === p[0] && sel.from[1] === p[1] && idx >= sel.idx ? ' sel' : ''),
        role: 'button', tabindex: c.up ? '0' : '-1', 'aria-label': c.up ? `${RANKS[c.r]} of ${['spades', 'hearts', 'diamonds', 'clubs'][c.s]}` : 'Face-down card' });
      if (c.up) el.append(h('span', { class: 'tl', text: RANKS[c.r] + SUITS[c.s] }), h('span', { class: 'mid', text: SUITS[c.s] }));
      el.dataset.pile = p.join(':'); el.dataset.idx = idx;
      return el;
    }
    function slot(p, label) {
      const el = h('div', { class: 'sol-slot', 'aria-label': label, role: 'group' });
      el.dataset.pile = p.join(':'); el.dataset.idx = -1;
      return el;
    }
    function render() {
      board.textContent = '';
      const top = h('div', { class: 'sol-row' });
      const stock = slot(['stock'], g.stock.length ? `Stock, ${g.stock.length} cards` : 'Turn the waste over');
      stock.classList.add('stock');
      if (g.stock.length) stock.append(h('div', { class: 'sol-card down' }));
      else stock.append(h('span', { class: 'sol-recycle', text: '↻' }));
      const waste = slot(['waste'], 'Waste');
      const shown = g.waste.slice(-Math.max(1, g.draw === 3 ? 3 : 1));
      shown.forEach((c, k) => { const el = cardEl(c, ['waste'], g.waste.length - shown.length + k); el.style.left = `${k * 18}%`; waste.append(el); });
      stock.setAttribute('role', 'button'); stock.tabIndex = 0;
      top.append(stock, waste, h('div', {}));
      g.found.forEach((f, i) => { const s = slot(['found', i], `Foundation ${i + 1}`); s.classList.add('found'); if (!f.length) { s.setAttribute('role', 'button'); s.tabIndex = 0; } if (f.length) s.append(cardEl(f[f.length - 1], ['found', i], f.length - 1)); top.append(s); });
      const row = h('div', { class: 'sol-row tab' });
      g.tab.forEach((col, i) => {
        const s = slot(['tab', i], `Column ${i + 1}`);
        let y = 0;
        col.forEach((c, k) => { const el = cardEl(c, ['tab', i], k); el.style.top = `${y}px`; s.append(el); y += c.up ? 24 : 8; });
        s.style.minHeight = `calc(var(--ch) + ${y}px)`;
        if (!col.length) { s.setAttribute('role', 'button'); s.tabIndex = 0; }
        row.append(s);
      });
      board.append(top, row);
      if (g.done) board.append(h('div', { class: 'sol-won' }, h('strong', { text: 'You won!' }), h('span', { text: ` ${g.moves} moves, ${fmt(g.t)}` }), ' ', h('button', { class: 'btn primary', text: 'Deal again', onclick: newGame })));
      else if (!g.stock.length && !g.waste.length && g.tab.every((c) => c.every((x) => x.up))) board.append(h('div', { class: 'sol-won' }, h('button', { class: 'btn primary', text: 'Finish', onclick: autoFinish })));
      undoBtn.disabled = !undo.length;
      paintInfo();
    }
    const fmt = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    function paintInfo() { info.textContent = `Moves ${g.moves} · ${fmt(g.t)}`; }
    function showStats() {
      const s = stats();
      board.querySelector('.sol-stats')?.remove();
      board.append(h('div', { class: 'sol-won sol-stats', role: 'dialog', 'aria-label': 'Statistics' },
        h('span', { text: `Played ${s.played} · Won ${s.won} (${Math.round((100 * s.won) / Math.max(1, s.played))}%) · Best time ${s.best ? fmt(s.best) : '—'} · Streak ${s.streak || 0}` }), ' ',
        h('button', { class: 'btn', text: 'Close', onclick: (e) => { e.stopPropagation(); e.target.closest('.sol-stats').remove(); } })));
    }
    // Pointer: drag a face-up card (and those on it); a short press is a click.
    const where = (el) => { const t = el?.closest('[data-pile]'); return t ? [t.dataset.pile.split(':').map((v, i) => (i ? Number(v) : v)), Number(t.dataset.idx)] : null; };
    let drag = null, lastClick = null, dropAt = -1e9;
    board.addEventListener('pointerdown', (e) => {
      const w = where(e.target);
      if (!w || e.button) return;
      const [p, idx] = w;
      if (p[0] === 'stock') return;
      const c = pile(p)[idx];
      if (!c?.up || (p[0] === 'waste' && idx !== pile(p).length - 1)) return;
      drag = { p, idx, x: e.clientX, y: e.clientY, moved: false, els: [...board.querySelectorAll(`[data-pile="${p.join(':')}"].sol-card`)].filter((el) => Number(el.dataset.idx) >= idx) };
    });
    const onMove = (e) => {
      if (!win.el.isConnected) { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); return; }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      drag.els.forEach((el) => { el.style.transform = `translate(${dx}px, ${dy}px)`; el.classList.add('drag'); });
    };
    const onUp = (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) return;
      d.els.forEach((el) => { el.style.visibility = 'hidden'; });
      const target = where(document.elementFromPoint(e.clientX, e.clientY));
      d.els.forEach((el) => { el.style.visibility = ''; });
      dropAt = e.timeStamp; // the click that may follow a drop belongs to the drag
      if (!target || (target[0][0] === d.p[0] && target[0][1] === d.p[1]) || !move(d.p, d.idx, target[0])) render();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    board.addEventListener('click', (e) => {
      if (e.timeStamp - dropAt < 30) return;
      const w = where(e.target);
      if (e.target.closest('.sol-won')) return;
      if (!w) { sel = null; render(); return; }
      if (w[0][0] === 'stock') { drawStock(); return; }
      // A second click on the same card soon after sends it home (the DOM is redrawn between clicks, so no dblclick).
      const k = w[0].join(':') + '/' + w[1], now = Date.now();
      if (lastClick && lastClick.k === k && now - lastClick.at < 400) { lastClick = null; sel = null; if (!sendHome(w[0], w[1])) render(); return; }
      lastClick = { k, at: now };
      clickPile(w[0], w[1]);
    });
    board.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } });
    render();
    if (g.moves && !g.done) startClock();
  },
};
