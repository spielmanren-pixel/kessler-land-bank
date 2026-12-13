/* JOSE'S SUPER DUPER FUN TIME EXTRAVAGANZA: lights, critters, confetti, fireworks,
   a happy chiptune soundtrack and a pile of sound effects, all made in the browser. */
(function () {
  'use strict';
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Title: every letter bounces in its own colour ---------- */
  var title = document.getElementById('title');
  var text = title.textContent; title.textContent = '';
  var n = 0;
  text.split(' ').forEach(function (word) {
    var w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
    word.split('').forEach(function (c) {
      var s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
      s.style.setProperty('--h', String((n * 29) % 360)); s.style.setProperty('--d', (-n * 0.07).toFixed(2) + 's');
      s.addEventListener('mouseenter', function () { letterPop(s); });
      s.addEventListener('click', function () { letterPop(s); });
      w.appendChild(s); n++;
    });
    title.appendChild(w); title.appendChild(document.createTextNode(' '));
  });
  function letterPop(s) {
    s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
    setTimeout(function () { s.classList.remove('pop'); }, 600);
    sfx(pick(['boing', 'squeak', 'pop', 'coin', 'spring', 'bubble']));
    var r = s.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top + r.height / 2, 14);
  }

  /* ---------- Marquee bulbs ---------- */
  var bulbColors = ['#ff2bd6', '#fff02b', '#2bffea', '#6bff2b', '#ff6b2b', '#b02bff'];
  document.querySelectorAll('.bulbs').forEach(function (row) {
    var count = Math.max(12, Math.floor(innerWidth / 34));
    for (var i = 0; i < count; i++) {
      var b = document.createElement('span');
      b.style.setProperty('--c', bulbColors[i % bulbColors.length]); b.style.setProperty('--d', (i % 3) * 0.3 + 's');
      row.appendChild(b);
    }
  });

  /* ---------- Critters floating up ---------- */
  var critters = document.getElementById('critters');
  var EMOJI = ['🐹', '🐹', '🐹', '🦄', '🦄', '🦄', '🌈', '🌈', '🎉', '🎊', '🎈', '✨', '⭐', '🌟', '💖', '🍭', '🍩', '🍦', '🧁', '🎂', '🚀', '🪅', '🍕', '🐸', '🦖', '🐧', '🍬', '🎁', '💥', '🥳'];
  function critter() {
    var el = document.createElement('div'); el.className = 'critter';
    var i = document.createElement('i'); i.textContent = pick(EMOJI); el.appendChild(i);
    el.style.left = rnd(0, 96) + 'vw';
    el.style.setProperty('--s', Math.round(rnd(32, 92)) + 'px');
    el.style.setProperty('--t', rnd(7, 15).toFixed(1) + 's');
    el.style.setProperty('--x', Math.round(rnd(-30, 30)) + 'vw');
    el.style.setProperty('--r', Math.round(rnd(-720, 720)) + 'deg');
    el.style.setProperty('--w', rnd(0.4, 1.2).toFixed(2) + 's');
    el.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      burst(e.clientX, e.clientY, 70); sfx(pick(['pop', 'squeak', 'neigh', 'horn', 'boing', 'zap', 'coin', 'laugh']));
      el.remove();
    });
    el.addEventListener('animationend', function (e) { if (e.target === el) el.remove(); });
    critters.appendChild(el);
  }
  for (var c = 0; c < 10; c++) setTimeout(critter, c * 300);
  setInterval(function () { if (!document.hidden && critters.childElementCount < (calm ? 10 : 34)) critter(); }, calm ? 1400 : 420);

  /* ---------- Unicorns (and friends) flying across with rainbow trails ---------- */
  var flyers = [];
  function flyer() {
    var el = document.createElement('div'); var back = Math.random() < 0.5;
    el.className = 'flyer' + (back ? ' back' : '');
    el.textContent = pick(['🦄', '🦄', '🦄', '🐹', '🚀', '🌈', '🦄']);
    el.style.top = rnd(12, 70) + 'vh';
    document.body.appendChild(el); flyers.push(el);
    el.addEventListener('animationend', function () { el.remove(); flyers.splice(flyers.indexOf(el), 1); });
    sfx(pick(['neigh', 'whoosh', 'slideUp', 'zap']));
  }
  setTimeout(flyer, 1200);
  setInterval(function () { if (!document.hidden) flyer(); }, calm ? 9000 : 3200);

  /* ---------- Canvas: confetti, fireworks, sparkles ---------- */
  var cv = document.getElementById('fx'); var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1);
  function size() { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  size(); addEventListener('resize', size);
  var parts = []; var MAX = calm ? 300 : 900;
  var COLORS = ['#ff0080', '#ff8c00', '#ffe600', '#00e676', '#00b0ff', '#7c4dff', '#ff00e5', '#ffffff'];
  function add(p) { if (parts.length < MAX) parts.push(p); }
  function confetti(x, y, vx, vy) {
    add({ k: 'c', x: x, y: y, vx: vx, vy: vy, g: 0.06, life: 400, c: pick(COLORS), w: rnd(6, 12), h: rnd(3, 7), a: rnd(0, 6.28), va: rnd(-0.2, 0.2) });
  }
  function spark(x, y, vx, vy, c, life) { add({ k: 's', x: x, y: y, vx: vx, vy: vy, g: 0.045, life: life || 70, max: life || 70, c: c, r: rnd(1.5, 3.2) }); }
  function burst(x, y, count) {
    var base = pick(COLORS);
    for (var i = 0; i < count; i++) {
      var ang = rnd(0, 6.283); var sp = rnd(1.5, 7.5);
      spark(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, Math.random() < 0.6 ? base : pick(COLORS), Math.round(rnd(50, 95)));
    }
    for (var j = 0; j < count / 3; j++) confetti(x, y, rnd(-6, 6), rnd(-9, -2));
  }
  function sparkle(x, y, count) { for (var i = 0; i < count; i++) spark(x, y, rnd(-2.5, 2.5), rnd(-3, 1), pick(COLORS), 40); }
  function rocket() {
    var x = rnd(W * 0.1, W * 0.9);
    add({ k: 'r', x: x, y: H + 10, vx: rnd(-1, 1), vy: -rnd(9, 13), g: 0.12, life: 300, c: pick(COLORS) });
    sfx('whoosh');
  }
  function rain() { for (var i = 0; i < (calm ? 1 : 3); i++) confetti(rnd(0, W), -10, rnd(-1, 1), rnd(1, 3)); }
  var mouse = { x: -99, y: -99 };
  addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; spark(e.clientX, e.clientY, rnd(-1, 1), rnd(-1, 1), pick(COLORS), 30); });
  var last = 0, frameNo = 0;
  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    if (!document.hidden) rain();
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.vy += p.g; p.x += p.vx; p.y += p.vy; p.life--;
      if (p.k === 'c') {
        p.vx *= 0.99; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.a * 2)), p.w, p.h * Math.abs(Math.cos(p.a * 2)) + 0.5); ctx.restore();
      } else if (p.k === 's') {
        p.vx *= 0.97; p.vy *= 0.97;
        ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      } else if (p.k === 'r') {
        spark(p.x, p.y, rnd(-0.5, 0.5), rnd(0, 1), '#fff6a0', 20);
        if (p.vy >= -1) { burst(p.x, p.y, 110); sfx('boom'); p.life = 0; }
      }
      if (p.life <= 0 || p.y > H + 40) parts.splice(i, 1);
    }
    // rainbow trails behind flyers
    if ((frameNo++ & 1) === 0) flyers.forEach(function (el) {
      var r = el.getBoundingClientRect();
      for (var k = 0; k < 6; k++) spark(r.left + r.width / 2 + (el.classList.contains('back') ? 30 : -30), r.top + r.height / 2 + (k - 3) * 6, rnd(-0.4, 0.4), 0, COLORS[k], 45);
    });
    if (t - last > (calm ? 4000 : 1100)) { last = t; rocket(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- Sound ---------- */
  var AC = window.AudioContext || window.webkitAudioContext;
  var ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null, on = true, started = false;
  var soundBtn = document.getElementById('sound');
  function boot() {
    if (started || !AC) return;
    started = true;
    ac = new AC();
    var comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0;
    musicBus = ac.createGain(); musicBus.gain.value = 0.55;
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.6;
    musicBus.connect(comp); sfxBus.connect(comp); comp.connect(master); master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startMusic(); ambient(); sfx('tada');
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { addEventListener(ev, boot, { passive: true }); });
  soundBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!started) { boot(); return; }
    on = !on; soundBtn.textContent = on ? '🔊' : '🔇'; soundBtn.classList.toggle('off', !on);
    master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05);
    if (on) sfx('tada');
  });

  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function osc(type, f, t, dur, peak, bus, a) {
    var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    env(g, t, a || 0.005, peak, dur); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + (a || 0.005) + dur + 0.05);
    return o;
  }
  function noise(t, dur, peak, type, freq, bus) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type || 'highpass'; f.frequency.value = freq || 6000;
    env(g, t, 0.002, peak, dur); s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t); s.stop(t + dur + 0.05);
    return f;
  }
  var SFX = {
    boing: function (t) { var o = osc('sine', 520, t, 0.45, 0.6); o.frequency.exponentialRampToValueAtTime(140, t + 0.4);
      var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 22; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.5); },
    pop: function (t) { var o = osc('sine', 900, t, 0.08, 0.7); o.frequency.exponentialRampToValueAtTime(180, t + 0.07); noise(t, 0.04, 0.3, 'bandpass', 2500); },
    squeak: function (t) { var o = osc('sine', 1800, t, 0.18, 0.35); o.frequency.linearRampToValueAtTime(2900, t + 0.07); o.frequency.linearRampToValueAtTime(2100, t + 0.17); },
    slideUp: function (t) { var o = osc('sine', 300, t, 0.6, 0.4, null, 0.05); o.frequency.exponentialRampToValueAtTime(2000, t + 0.6); },
    slideDown: function (t) { var o = osc('sine', 1800, t, 0.6, 0.4, null, 0.05); o.frequency.exponentialRampToValueAtTime(220, t + 0.6); },
    zap: function (t) { var o = osc('sawtooth', 1600, t, 0.25, 0.25); o.frequency.exponentialRampToValueAtTime(90, t + 0.25); },
    coin: function (t) { osc('square', 988, t, 0.08, 0.25); osc('square', 1319, t + 0.08, 0.35, 0.25); },
    chime: function (t) { [1047, 1319, 1568, 2093, 2637].forEach(function (f, i) { osc('triangle', f, t + i * 0.06, 0.5, 0.25); }); },
    horn: function (t) { var o = osc('sawtooth', 330, t, 0.5, 0.25, null, 0.03); o.frequency.linearRampToValueAtTime(470, t + 0.12);
      var o2 = osc('sawtooth', 333, t, 0.5, 0.2, null, 0.03); o2.frequency.linearRampToValueAtTime(475, t + 0.12); },
    airhorn: function (t) { [0, 0.28, 0.56].forEach(function (d) { [415, 419, 830].forEach(function (f) { osc('sawtooth', f, t + d, d === 0.56 ? 0.7 : 0.22, 0.18, null, 0.01); }); }); },
    bubble: function (t) { for (var i = 0; i < 4; i++) { var o = osc('sine', rnd(300, 600), t + i * 0.07, 0.08, 0.3); o.frequency.exponentialRampToValueAtTime(rnd(900, 1500), t + i * 0.07 + 0.07); } },
    whoosh: function (t) { var f = noise(t, 0.6, 0.35, 'bandpass', 400); f.frequency.exponentialRampToValueAtTime(5000, t + 0.55); f.Q.value = 2; },
    boom: function (t) { var o = osc('sine', 120, t, 0.6, 0.8); o.frequency.exponentialRampToValueAtTime(35, t + 0.5); noise(t, 0.5, 0.5, 'lowpass', 1200);
      for (var i = 0; i < 6; i++) noise(t + 0.15 + Math.random() * 0.5, 0.03, 0.12, 'highpass', 5000); },
    tada: function (t) { [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(function (n) { osc('square', n[0], t + n[1], n[1] > 0.3 ? 0.9 : 0.12, 0.18); osc('triangle', n[0] / 2, t + n[1], n[1] > 0.3 ? 0.9 : 0.12, 0.2); }); },
    cowbell: function (t) { osc('square', 540, t, 0.3, 0.18); osc('square', 800, t, 0.3, 0.14); },
    spring: function (t) { var o = osc('triangle', 200, t, 0.5, 0.45); for (var i = 0; i < 8; i++) o.frequency.setValueAtTime(i % 2 ? 260 + i * 40 : 200 + i * 50, t + i * 0.05); },
    laugh: function (t) { for (var i = 0; i < 5; i++) { var o = osc('square', 700 - i * 30, t + i * 0.11, 0.08, 0.15); o.frequency.exponentialRampToValueAtTime(500 - i * 30, t + i * 0.11 + 0.08); } },
    neigh: function (t) { var o = osc('sawtooth', 900, t, 0.8, 0.18, null, 0.04);
      var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 16; lg.gain.value = 140; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.9);
      o.frequency.linearRampToValueAtTime(1400, t + 0.2); o.frequency.exponentialRampToValueAtTime(500, t + 0.8); },
    drumroll: function (t) { for (var i = 0; i < 18; i++) noise(t + i * 0.035, 0.03, 0.12 + i * 0.01, 'bandpass', 1800); noise(t + 0.65, 0.4, 0.4, 'highpass', 3000); },
    yay: function (t) { [523, 659, 784, 1047].forEach(function (f) { var o = osc('sawtooth', f, t, 0.9, 0.08, null, 0.08); o.frequency.linearRampToValueAtTime(f * 1.06, t + 0.3); }); },
    laser: function (t) { for (var i = 0; i < 3; i++) { var o = osc('square', 2200, t + i * 0.09, 0.08, 0.15); o.frequency.exponentialRampToValueAtTime(300, t + i * 0.09 + 0.08); } },
    whistle: function (t) { var o = osc('sine', 1500, t, 0.5, 0.3, null, 0.02); o.frequency.linearRampToValueAtTime(2300, t + 0.2); o.frequency.linearRampToValueAtTime(1700, t + 0.45); }
  };
  var NAMES = Object.keys(SFX);
  function sfx(name) { if (!started || !on || !SFX[name]) return; try { SFX[name](ac.currentTime + 0.01); } catch (e) { /* ignore */ } }
  function ambient() { setTimeout(function () { if (!document.hidden) sfx(pick(NAMES)); ambient(); }, rnd(450, 1600)); }

  /* Soundtrack: a bouncy chiptune loop in C major, 140 bpm */
  var NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function hz(n) { var m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); }
  var CHORDS = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
  var CHORD_NOTES = { C: ['C4', 'E4', 'G4', 'C5'], G: ['G3', 'B3', 'D4', 'G4'], Am: ['A3', 'C4', 'E4', 'A4'], F: ['F3', 'A3', 'C4', 'F4'], Em: ['E3', 'G3', 'B3', 'E4'] };
  var BASS = { C: 'C2', G: 'G2', Am: 'A2', F: 'F2', Em: 'E2' };
  var MEL = [
    'E5 G5 C6 G5 E5 G5 C6 D6', 'D6 . B5 . G5 B5 D6 .', 'C6 A5 E5 A5 C6 . E6 .', 'D6 C6 A5 F5 A5 . C6 .',
    'E6 . D6 C6 G5 . E5 G5', 'B5 . D6 . G6 . F6 E6', 'E6 . C6 . A5 . C6 E6', 'F6 E6 D6 C6 A5 . . .',
    'A5 C6 F6 . E6 D6 C6 A5', 'B5 D6 G6 . F6 E6 D6 B5', 'G5 B5 E6 . D6 B5 G5 E5', 'A5 C6 E6 A6 G6 E6 C6 A5',
    'F5 A5 C6 F6 E6 C6 A5 C6', 'D6 . G5 . B5 . D6 G6', 'E6 D6 C6 D6 E6 G6 E6 C6', 'C6 . . . G5 . C6 .'
  ].map(function (b) { return b.split(' '); });
  var STEP = 60 / 140 / 4; // sixteenth
  var stepNo = 0, nextT = 0;
  function startMusic() { nextT = ac.currentTime + 0.1; setInterval(schedule, 25); }
  function schedule() {
    while (nextT < ac.currentTime + 0.12) { playStep(stepNo, nextT); nextT += STEP; stepNo = (stepNo + 1) % (16 * 16); }
  }
  function playStep(s, t) {
    var bar = Math.floor(s / 16), sx = s % 16, ch = CHORDS[bar];
    // drums
    if (sx % 4 === 0) { var k = osc('sine', 150, t, 0.18, 0.9, musicBus); k.frequency.exponentialRampToValueAtTime(45, t + 0.15); }
    if (sx === 4 || sx === 12) { noise(t, 0.12, 0.35, 'bandpass', 1800, musicBus); osc('triangle', 220, t, 0.08, 0.2, musicBus); }
    if (sx % 2 === 0) noise(t, 0.03, sx % 4 === 2 ? 0.22 : 0.1, 'highpass', 8000, musicBus);
    // bass: bouncing octaves on eighths
    if (sx % 2 === 0) { var b = hz(BASS[ch]) * (sx % 4 === 2 ? 2 : 1); osc('square', b, t, STEP * 1.6, 0.16, musicBus); }
    // arpeggio
    var cn = CHORD_NOTES[ch]; osc('triangle', hz(cn[sx % 4]) * 2, t, STEP * 0.9, 0.09, musicBus);
    // melody on eighths, '.' holds
    if (sx % 2 === 0) {
      var m = MEL[bar][sx / 2];
      if (m !== '.') {
        var len = 1; for (var j = sx / 2 + 1; j < 8 && MEL[bar][j] === '.'; j++) len++;
        var dur = STEP * 2 * len * 0.92;
        var o = ac.createOscillator(), g = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain();
        o.type = 'square'; o.frequency.value = hz(m); v.frequency.value = 6; vg.gain.value = hz(m) * 0.012;
        v.connect(vg); vg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.01); g.gain.setValueAtTime(0.13, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(musicBus); o.start(t); v.start(t); o.stop(t + dur + 0.02); v.stop(t + dur + 0.02);
      }
    }
    if (s % 64 === 0 && s > 0) setTimeout(function () { sfx(pick(['airhorn', 'drumroll', 'yay'])); }, Math.max(0, (t - ac.currentTime) * 1000));
  }

  /* ---------- Clicks everywhere ---------- */
  addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.dl, .sound, .critter, .ch')) return;
    burst(e.clientX, e.clientY, 90); sfx(pick(['pop', 'boing', 'zap', 'coin', 'squeak', 'laser', 'horn', 'boom', 'whistle', 'cowbell']));
  });
  document.querySelectorAll('.dl').forEach(function (a) {
    a.addEventListener('mouseenter', function () { sfx(pick(['boing', 'slideUp', 'chime', 'spring'])); var r = a.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top, 30); });
    a.addEventListener('focus', function () { sfx('chime'); });
    a.addEventListener('click', function () {
      boot();
      var r = a.getBoundingClientRect();
      for (var i = 0; i < 6; i++) (function (i) { setTimeout(function () { burst(rnd(0, W), rnd(0, H * 0.7), 120); sfx('boom'); }, i * 180); })(i);
      for (var j = 0; j < 260; j++) confetti(r.left + r.width / 2, r.top + r.height / 2, rnd(-14, 14), rnd(-18, -4));
      sfx('airhorn'); setTimeout(function () { sfx('tada'); sfx('yay'); }, 300);
    });
  });
  document.querySelector('.restart').addEventListener('mouseenter', function () { sfx('laugh'); });
  document.querySelectorAll('.wheel').forEach(function (w) {
    w.style.pointerEvents = 'auto'; w.style.cursor = 'pointer';
    w.addEventListener('pointerdown', function (e) { e.stopPropagation(); sfx('squeak'); sfx('spring'); var r = w.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 60); });
  });
})();
