// Calculator: standard four-function calculator with memory, percent and keyboard input.
import { h } from '../util.js';

export default {
  id: 'calculator', title: 'Calculator', icon: '🧮', width: 300, height: 440,
  open({ win, os }) {
    let cur = '0', prev = null, op = null, fresh = true, mem = 0;
    const exprEl = h('div', { class: 'calc-expr', 'aria-hidden': 'true' });
    const out = h('output', { class: 'calc-out', 'aria-live': 'polite' });
    const fmt = (v) => {
      if (!isFinite(v)) return 'Can’t divide by zero';
      const s = String(Number(v.toPrecision(12)));
      return s.length > 14 ? v.toExponential(8) : s;
    };
    const calc = (a, b, o) => (o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : b === 0 ? Infinity : a / b);
    const show = () => { out.textContent = cur; exprEl.textContent = prev !== null && op ? `${fmt(prev)} ${op}` : ''; };
    function press(k) {
      os.sound.play('click');
      if (!/^-?\d/.test(cur)) { cur = '0'; prev = null; op = null; fresh = true; } // after an error message
      if (/^[0-9]$/.test(k)) { cur = fresh || cur === '0' ? k : (cur.length < 15 ? cur + k : cur); fresh = false; }
      else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (!cur.includes('.')) cur += '.'; }
      else if (['+', '−', '×', '÷'].includes(k)) {
        if (prev !== null && op && !fresh) { prev = calc(prev, parseFloat(cur), op); cur = fmt(prev); } else prev = parseFloat(cur);
        op = k; fresh = true;
      } else if (k === '=') {
        if (op !== null && prev !== null) { const r = calc(prev, parseFloat(cur), op); cur = fmt(r); prev = null; op = null; fresh = true; }
      } else if (k === 'C') { cur = '0'; prev = null; op = null; fresh = true; }
      else if (k === 'CE') { cur = '0'; fresh = true; }
      else if (k === '⌫') { if (!fresh) cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
      else if (k === '±') { if (cur !== '0') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur; }
      else if (k === '%') { const v = parseFloat(cur); cur = fmt(prev !== null ? prev * v / 100 : v / 100); fresh = true; }
      else if (k === '√') { const v = parseFloat(cur); cur = v < 0 ? 'Invalid input' : fmt(Math.sqrt(v)); fresh = true; }
      else if (k === 'MC') mem = 0; else if (k === 'MR') { cur = fmt(mem); fresh = true; }
      else if (k === 'M+') { mem += parseFloat(cur) || 0; fresh = true; } else if (k === 'M−') { mem -= parseFloat(cur) || 0; fresh = true; }
      show();
    }
    const keys = ['MC', 'MR', 'M+', 'M−', '%', '√', 'CE', 'C', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '±', '0', '.', '+'];
    const pad = h('div', { class: 'calc-pad' }, keys.map((k) => h('button', { class: 'calc-key' + (/[÷×−+]/.test(k) && k.length === 1 ? ' op' : '') + (/^M/.test(k) ? ' mem' : ''), onclick: () => press(k), text: k })),
      h('button', { class: 'calc-key', onclick: () => press('⌫'), 'aria-label': 'Backspace', text: '⌫' }),
      h('button', { class: 'calc-key eq', onclick: () => press('='), text: '=' }));
    const root = h('div', { class: 'calc', tabindex: '0' }, exprEl, out, pad);
    root.addEventListener('keydown', (e) => {
      const map = { '+': '+', '-': '−', '*': '×', '/': '÷', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', Delete: 'CE', '%': '%', '.': '.', ',': '.' };
      const k = /^[0-9]$/.test(e.key) ? e.key : map[e.key];
      if (k) { e.preventDefault(); press(k); }
    });
    win.body.append(root);
    show();
    root.focus();
  },
};
