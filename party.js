/* JOSE'S SUPER DUPER FUN TIME EXTRAVAGANZA, turbo edition: lights, critters, confetti, fireworks,
   a rainbow mouse trail, a pile of sound effects and a soundtrack, all made in the browser. */
(function () {
  'use strict';
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';
  var PARTY = ['🐹', '🐹', '🐹', '🦄', '🦄', '🦄', '🌈', '🌈', '🎉', '🎊', '🎈', '🎈', '✨', '⭐', '🌟', '💖', '💜', '🍭', '🍩', '🍦', '🧁', '🎂', '🚀', '🪅', '🍕', '🐸', '🦖', '🐧', '🍬', '🎁', '💥', '🥳', '🤩', '🐶', '🐱', '🦋', '🌸', '🍉', '🎸', '🥁', '🎺', '🪩', '👑', '💎', '🐬', '🦩', '🐙', '🍓'];

  /* ---------- Title: every letter bounces, flips and plays a note ---------- */
  var title = document.getElementById('title');
  var text = title.textContent; title.textContent = '';
  var letters = [];
  text.split(' ').forEach(function (word) {
    var w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
    word.split('').forEach(function (c) {
      var s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
      var idx = letters.length;
      s.style.setProperty('--h', String((idx * 29) % 360)); s.style.setProperty('--d', (-idx * 0.06).toFixed(2) + 's');
      s.addEventListener('mouseenter', function () { letterPop(s, idx); });
      s.addEventListener('pointerdown', function (e) { e.stopPropagation(); boot(); letterPop(s, idx); });
      w.appendChild(s); letters.push(s);
    });
    title.appendChild(w); title.appendChild(document.createTextNode(' '));
  });
  var KF = {
    pop: [{ transform: 'scale(1)' }, { transform: 'scale(2) rotate(25deg)', offset: 0.3 }, { transform: 'scale(.7) rotate(-15deg)', offset: 0.6 }, { transform: 'scale(1)' }],
    flip: [{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(180deg) scale(1.5)' }, { transform: 'rotateY(360deg) scale(1)' }]
  };
  function anim(s, kind, ms) { if (s.animate) s.animate(KF[kind], { duration: ms, easing: 'ease-in-out' }); }
  function letterPop(s, idx) {
    anim(s, 'pop', 600);
    tone(scaleHz(idx + 7), 'triangle', 0.35, 0.22); tone(scaleHz(idx + 14), 'sine', 0.3, 0.1);
    if (Math.random() < 0.35) sfx(pick(['boing', 'squeak', 'pop', 'coin', 'sproing', 'bubble', 'quack', 'honk']));
    var r = s.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top + r.height / 2, 16); emojiBurst(r.left + r.width / 2, r.top + r.height / 2, 3);
  }
  setInterval(function () { if (!document.hidden && !calm) anim(pick(letters), 'flip', 700); }, 220);

  /* ---------- Marquee bulbs and emoji conveyor belts ---------- */
  var bulbColors = ['#ff2bd6', '#fff02b', '#2bffea', '#6bff2b', '#ff6b2b', '#b02bff'];
  document.querySelectorAll('.bulbs').forEach(function (row) {
    var count = Math.max(12, Math.floor(innerWidth / 30));
    for (var i = 0; i < count; i++) {
      var b = document.createElement('span');
      b.style.setProperty('--c', bulbColors[i % bulbColors.length]); b.style.setProperty('--d', (i % 3) * 0.27 + 's');
      row.appendChild(b);
    }
  });
  document.querySelectorAll('.belt').forEach(function (belt) {
    var half = ''; for (var i = 0; i < Math.max(30, Math.ceil(innerWidth / 26)); i++) half += pick(PARTY) + ' ';
    belt.textContent = half + half;
  });

  /* ---------- A cursor that is a different critter every second ---------- */
  var curStyle = document.createElement('style'); document.head.appendChild(curStyle);
  var cursors = [];
  ['🦄', '🐹', '🌈', '🍭', '🚀', '⭐', '🤩', '🪅'].forEach(function (e) {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 48; var x = c.getContext('2d');
      x.font = '38px ' + EMOJI_FONT; x.textBaseline = 'top'; x.fillText(e, 2, 4);
      var px = x.getImageData(0, 0, 48, 48).data, seen = 0;
      for (var i = 3; i < px.length; i += 16) if (px[i] > 40) seen++;
      if (seen > 20) cursors.push(c.toDataURL('image/png'));
    } catch (err) { /* keep the normal pointer */ }
  });
  var curNo = 0;
  function nextCursor() {
    if (!cursors.length) return;
    curStyle.textContent = '*{cursor:url(' + cursors[curNo++ % cursors.length] + ') 6 6, auto !important}';
  }
  nextCursor(); setInterval(nextCursor, 1000);

  /* ---------- Canvas: confetti, fireworks, emoji, the mouse trail ---------- */
  var cv = document.getElementById('fx'); var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(1.5, window.devicePixelRatio || 1);
  function size() { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  size(); addEventListener('resize', size);
  var sprites = {};
  function sprite(e) {
    if (sprites[e]) return sprites[e];
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    x.font = '100px ' + EMOJI_FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 64, 71);
    return (sprites[e] = c);
  }
  var parts = [], emos = []; var MAX = calm ? 300 : 1400, MAXE = calm ? 40 : 220;
  var COLORS = ['#ff0080', '#ff8c00', '#ffe600', '#00e676', '#00b0ff', '#7c4dff', '#ff00e5', '#ffffff'];
  function add(p) { if (parts.length < MAX) parts.push(p); }
  function confetti(x, y, vx, vy) {
    add({ k: 'c', x: x, y: y, vx: vx, vy: vy, g: 0.07, life: 420, c: pick(COLORS), w: rnd(6, 13), h: rnd(3, 7), a: rnd(0, 6.28), va: rnd(-0.25, 0.25) });
  }
  function spark(x, y, vx, vy, c, life) { add({ k: 's', x: x, y: y, vx: vx, vy: vy, g: 0.045, life: life || 70, max: life || 70, c: c, r: rnd(1.5, 3.4) }); }
  function ring(x, y, c, vr) { add({ k: 'o', x: x, y: y, vx: 0, vy: 0, g: 0, r: 4, vr: vr || 3, life: 32, max: 32, c: c }); }
  function emo(x, y, vx, vy, e, s, g) {
    if (emos.length >= MAXE) return;
    emos.push({ x: x, y: y, vx: vx, vy: vy, g: g === undefined ? 0.18 : g, img: sprite(e || pick(PARTY)), s: s || rnd(22, 44), a: rnd(-0.5, 0.5), va: rnd(-0.2, 0.2), life: 110, max: 110 });
  }
  function emojiBurst(x, y, count, e) { for (var i = 0; i < count; i++) { var ang = rnd(0, 6.283), sp = rnd(3, 9); emo(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp - 3, e && Math.random() < 0.5 ? e : null, rnd(26, 52)); } }
  function burst(x, y, count) {
    var base = pick(COLORS);
    for (var i = 0; i < count; i++) {
      var ang = rnd(0, 6.283); var sp = rnd(1.5, 8);
      spark(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, Math.random() < 0.6 ? base : pick(COLORS), Math.round(rnd(50, 95)));
    }
    for (var j = 0; j < count / 3; j++) confetti(x, y, rnd(-6, 6), rnd(-9, -2));
    ring(x, y, base, 5); ring(x, y, pick(COLORS), 3.2);
  }
  function sparkle(x, y, count) { for (var i = 0; i < count; i++) spark(x, y, rnd(-2.5, 2.5), rnd(-3, 1), pick(COLORS), 40); }
  function rocket(x) {
    add({ k: 'r', x: x === undefined ? rnd(W * 0.08, W * 0.92) : x, y: H + 10, vx: rnd(-1, 1), vy: -rnd(H / 75, H / 55), g: 0.12, life: 300, c: pick(COLORS) });
    sfx('whoosh');
  }
  function cannon(left) {
    var x = left ? 0 : W;
    for (var i = 0; i < (calm ? 20 : 70); i++) confetti(x, H, (left ? 1 : -1) * rnd(4, 13), -rnd(H / 60, H / 32));
    for (var j = 0; j < 5; j++) emo(x, H, (left ? 1 : -1) * rnd(4, 11), -rnd(H / 60, H / 35));
    sfx(pick(['pop', 'boom', 'cork']));
  }
  function rain() { for (var i = 0; i < (calm ? 1 : Math.round(4 * q)); i++) confetti(rnd(0, W), -10, rnd(-1, 1), rnd(1, 3)); if (!calm && Math.random() < 0.06) emo(rnd(0, W), -30, rnd(-1, 1), rnd(1, 3), null, null, 0.05); }

  /* ---------- Critters floating up, flyers and the hamster parade (drawn on the canvas below) ---------- */
  var crits = [], flyers = [];
  function critter() {
    var e = pick(PARTY);
    crits.push({ e: e, img: sprite(e), x0: rnd(0, 0.96) * W, dx: rnd(-0.3, 0.3) * W, s: rnd(28, 96), t0: performance.now(), dur: rnd(5, 12) * 1000,
      rot: rnd(-15.7, 15.7), w: rnd(0.3, 1) * 1000, ph: rnd(0, 1) });
  }
  function critAt(c, t) {
    var p = (t - c.t0) / c.dur, wig = alt((t - c.t0) / c.w + c.ph);
    return { p: p, x: c.x0 + c.dx * p + c.s * 0.6, y: H * 1.12 - c.s * 0.6 - H * 1.3 * p, a: c.rot * p + (wig * 2 - 1) * 0.436, k: 1 + 0.3 * wig };
  }
  function alt(x) { var f = x % 2; f = f > 1 ? 2 - f : f; return 0.5 - 0.5 * Math.cos(Math.PI * f); }
  function popCritterAt(x, y) {
    var t = performance.now();
    for (var i = crits.length - 1; i >= 0; i--) {
      var c = crits[i], at = critAt(c, t), r = c.s * 0.65 * at.k;
      if ((x - at.x) * (x - at.x) + (y - at.y) * (y - at.y) < r * r) {
        crits.splice(i, 1);
        burst(x, y, 80); emojiBurst(x, y, 8, c.e);
        sfx(pick(['pop', 'squeak', 'neigh', 'honk', 'boing', 'zap', 'kaching', 'laugh', 'quack', 'sproing']));
        return true;
      }
    }
    return false;
  }
  function flyer(opts) {
    opts = opts || {};
    var e = opts.e || pick(['🦄', '🦄', '🦄', '🐹', '🚀', '🌈', '🦄', '🐬', '🦋', '🛸']);
    flyers.push({ img: sprite(e), back: opts.back !== undefined ? opts.back : Math.random() < 0.5, t0: performance.now(), dur: (opts.t || rnd(3, 6)) * 1000,
      top: opts.top !== undefined ? opts.top : rnd(10, 75), s: opts.s || Math.round(rnd(50, 110)), hop: !!opts.hop, trail: opts.trail !== false });
    if (!opts.quiet) sfx(pick(['neigh', 'whoosh', 'slideUp', 'zap', 'siren', 'pewpew']));
  }
  function parade() {
    var back = Math.random() < 0.5, top = rnd(72, 82);
    flyer({ e: '🦄', back: back, top: top - 3, s: 90, t: 6, hop: true });
    for (var i = 1; i <= 9; i++) (function (i) {
      setTimeout(function () { flyer({ e: i === 9 ? '🌈' : '🐹', back: back, top: top, s: 56, t: 6, hop: true, trail: false, quiet: true }); if (i % 3 === 0) sfx('squeak'); }, i * 160);
    })(i);
    sfx('kazoo');
  }
  function drawCritters(t) {
    for (var i = crits.length - 1; i >= 0; i--) {
      var c = crits[i], at = critAt(c, t);
      if (at.p >= 1) { crits[i] = crits[crits.length - 1]; crits.pop(); continue; }
      var sz = c.s * 1.15 * at.k, co = Math.cos(at.a) * DPR, si = Math.sin(at.a) * DPR;
      ctx.setTransform(co, si, -si, co, at.x * DPR, at.y * DPR); ctx.drawImage(c.img, -sz / 2, -sz / 2, sz, sz);
    }
    for (var j = flyers.length - 1; j >= 0; j--) {
      var f = flyers[j], p = (t - f.t0) / f.dur;
      if (p >= 1) { flyers.splice(j, 1); continue; }
      var x = (f.back ? 1.1 - 1.25 * p : -0.15 + 1.25 * p) * W + f.s * 0.6;
      var y = f.top / 100 * H + f.s * 0.6 - (f.hop ? alt((t - f.t0) / 300) * H * 0.03 : 0), fs = f.s * 1.15;
      ctx.setTransform(f.back ? -DPR : DPR, 0, 0, DPR, x * DPR, y * DPR); ctx.drawImage(f.img, -fs / 2, -fs / 2, fs, fs);
      if (f.trail && (frameNo & 1) === 0) for (var k = 0; k < 7; k++) spark(x + (f.back ? 30 : -30), y + (k - 3) * 6, rnd(-0.4, 0.4), 0, COLORS[k], 45);
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // The mouse trail: a rainbow ribbon, sparks, falling emoji, rings and orbiting friends.
  var trail = [], mouse = { x: -999, y: -999, last: 0, px: 0, py: 0 }, lastEmo = 0, lastNote = 0, hueBase = 0;
  var ORBIT = ['⭐', '🦄', '💖', '🌈', '🐹'];
  addEventListener('pointermove', function (e) {
    var now = performance.now();
    var dx = e.clientX - mouse.x, dy = e.clientY - mouse.y, dist = Math.sqrt(dx * dx + dy * dy);
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.last = now;
    trail.push({ x: e.clientX, y: e.clientY }); if (trail.length > 34) trail.shift();
    for (var i = 0; i < 3; i++) spark(e.clientX, e.clientY, rnd(-1.5, 1.5), rnd(-1.5, 1.5), 'hsl(' + ((hueBase + i * 40) % 360) + ',100%,60%)', 34);
    if (now - lastEmo > 45) { lastEmo = now; emo(e.clientX, e.clientY, rnd(-2, 2), rnd(-3, 0), null, rnd(18, 34)); }
    if (dist > 60 && dist < 2000) ring(e.clientX, e.clientY, pick(COLORS), 2.5);
    if (started && now - lastNote > 85 && dist > 6 && dist < 2000) {
      lastNote = now;
      tone(scaleHz(Math.floor((e.clientX / W) * 15) + (e.clientY < H / 2 ? 7 : 0)), pick(['triangle', 'sine', 'square']), 0.18, 0.07);
      if (dist > 90 && Math.random() < 0.3) sfx(pick(['zap', 'pewpew', 'bloop', 'squeak', 'whoosh']));
    }
  });
  function drawTrail(t) {
    if (trail.length > 1 && t - mouse.last > 30) trail.shift();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var i = 1; i < trail.length; i++) {
      var a = trail[i - 1], b = trail[i];
      ctx.strokeStyle = 'hsl(' + ((hueBase + i * 14) % 360) + ',100%,58%)'; ctx.lineWidth = 3 + i * 0.75;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    for (var j = 1; j < trail.length; j++) {
      ctx.lineWidth = 1 + j * 0.15; ctx.beginPath(); ctx.moveTo(trail[j - 1].x, trail[j - 1].y); ctx.lineTo(trail[j].x, trail[j].y); ctx.stroke();
    }
    if (mouse.x > -999 && t - mouse.last < 4000) {
      for (var k = 0; k < ORBIT.length; k++) {
        var ang = t / 260 + k * 6.283 / ORBIT.length, rad = 34 + Math.sin(t / 150 + k) * 8, s = 22;
        ctx.drawImage(sprite(ORBIT[k]), mouse.x + Math.cos(ang) * rad - s / 2, mouse.y + Math.sin(ang) * rad - s / 2, s, s);
      }
    }
  }

  var lastRocket = 0, lastCannon = 0, cannonLeft = true, frameNo = 0, prevT = 0, avgDt = 16, lastTune = 0, q = 1;
  var BASE_MAX = MAX, BASE_MAXE = MAXE;
  function tune(t) {
    var dt = prevT ? Math.min(100, t - prevT) : 16; prevT = t; avgDt = avgDt * 0.92 + dt * 0.08;
    if (t - lastTune < 700) return; lastTune = t;
    if (avgDt > 21 && q > 0.35) q = Math.max(0.35, q - 0.1); else if (avgDt < 18 && q < 1) q = Math.min(1, q + 0.05);
    MAX = Math.round(BASE_MAX * q); MAXE = Math.round(BASE_MAXE * q);
  }
  function frame(t) {
    tune(t);
    ctx.clearRect(0, 0, W, H);
    hueBase = (hueBase + 6) % 360;
    if (!document.hidden) rain();
    drawCritters(t);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.vy += p.g; p.x += p.vx; p.y += p.vy; p.life--;
      if (p.k === 'c') {
        p.vx *= 0.99; p.a += p.va;
        var sq = Math.abs(Math.cos(p.a * 2)), co = Math.cos(p.a) * DPR, si = Math.sin(p.a) * DPR;
        ctx.setTransform(co, si, -si, co, p.x * DPR, p.y * DPR); ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2 * sq, p.w, p.h * sq + 0.5);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      } else if (p.k === 's') {
        p.vx *= 0.97; p.vy *= 0.97;
        ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); ctx.globalAlpha = 1;
      } else if (p.k === 'o') {
        p.r += p.vr; ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.strokeStyle = p.c; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (p.k === 'r') {
        spark(p.x, p.y, rnd(-0.5, 0.5), rnd(0, 1), '#fff6a0', 20);
        if (p.vy >= -1) { burst(p.x, p.y, 120); emojiBurst(p.x, p.y, 4); sfx(pick(['boom', 'boom', 'crackle'])); p.life = 0; }
      }
      if (p.life <= 0 || p.y > H + 40) { parts[i] = parts[parts.length - 1]; parts.pop(); }
    }
    for (var e = emos.length - 1; e >= 0; e--) {
      var m = emos[e]; m.vy += m.g; m.x += m.vx; m.y += m.vy; m.a += m.va; m.life--;
      var mc = Math.cos(m.a) * DPR, ms = Math.sin(m.a) * DPR;
      ctx.globalAlpha = Math.min(1, m.life / 25); ctx.setTransform(mc, ms, -ms, mc, m.x * DPR, m.y * DPR);
      ctx.drawImage(m.img, -m.s / 2, -m.s / 2, m.s, m.s);
      if (m.life <= 0 || m.y > H + 60) { emos[e] = emos[emos.length - 1]; emos.pop(); }
    }
    frameNo++;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1;
    drawTrail(t);
    if (!document.hidden) {
      if (t - lastRocket > (calm ? 4000 : 650)) { lastRocket = t; rocket(); }
      if (!calm && t - lastCannon > 2600) { lastCannon = t; cannon(cannonLeft); cannonLeft = !cannonLeft; }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  for (var c0 = 0; c0 < 16; c0++) setTimeout(critter, c0 * 200);
  setInterval(function () { if (!document.hidden && crits.length < (calm ? 10 : Math.round(48 * q))) critter(); }, calm ? 1400 : 230);
  setTimeout(flyer, 800);
  setInterval(function () { if (!document.hidden) flyer(); }, calm ? 9000 : 1500);
  setTimeout(parade, 4000);
  setInterval(function () { if (!document.hidden && !calm) parade(); }, 11000);

  /* ---------- Beat bumps, shakes and the big drop (visual side) ---------- */
  var mainEl = document.querySelector('main'), raysEl = document.querySelector('.rays'), haloEl = document.querySelector('.halo');
  function beat(strong) {
    if (calm || document.hidden || !title.animate) return;
    title.animate([{ transform: 'scale(' + (strong ? 1.07 : 1.035) + ')' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    if (window.PartyBG && PartyBG.ok) PartyBG.beat(strong ? 1 : 0.6);
    else raysEl.animate([{ opacity: 0.45 }, { opacity: 0.28 }], { duration: 300 });
  }
  function shake() {
    if (calm || !mainEl.animate) return;
    mainEl.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-8px,5px) rotate(-.6deg)' }, { transform: 'translate(7px,-6px) rotate(.6deg)' },
      { transform: 'translate(-5px,-3px)' }, { transform: 'translate(0,0)' }], { duration: 380 });
  }
  function drop() {
    shake();
    for (var i = 0; i < (calm ? 1 : 5); i++) (function (i) { setTimeout(function () { burst(rnd(W * 0.1, W * 0.9), rnd(H * 0.1, H * 0.6), 130); emojiBurst(rnd(0, W), rnd(0, H * 0.5), 6); }, i * 110); })(i);
    cannon(true); cannon(false);
    if (window.PartyBG && PartyBG.ok) PartyBG.boom();
    else if (haloEl.animate) haloEl.animate([{ transform: 'scale(1.6) rotate(90deg)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0.6 }], { duration: 700, easing: 'ease-out' });
  }

  /* ---------- Sound ---------- */
  var AC = window.AudioContext || window.webkitAudioContext;
  var ac = null, musicBus = null, sfxBus = null, noiseBuf = null, started = false;
  function boot() {
    if (started || !AC) return;
    try { if (!ac) ac = new AC(); } catch (e) { return; }
    if (ac.resume) ac.resume();
    started = true;
    var comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = 0.003; comp.release.value = 0.2;
    var master = ac.createGain(); master.gain.value = 0.95;
    musicBus = ac.createGain(); musicBus.gain.value = 0.75;
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.7;
    musicBus.connect(comp); sfxBus.connect(comp); comp.connect(master); master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startMusic(); ambient(); sfx('tada'); sfx('airhorn'); drop();
  }
  // Browsers only allow sound after a click, tap or key press; start on the very first one.
  ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click'].forEach(function (ev) { addEventListener(ev, boot, { passive: true, capture: true }); });
  document.addEventListener('visibilitychange', function () {
    if (!started) return;
    if (document.hidden) ac.suspend(); else ac.resume();
  });

  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function osc(type, f, t, dur, peak, bus, a) {
    var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    env(g, t, a || 0.005, peak, dur); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + (a || 0.005) + dur + 0.05);
    return o;
  }
  function noise(t, dur, peak, type, freq, bus) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type || 'highpass'; f.frequency.value = freq || 6000;
    env(g, t, 0.002, peak, dur); s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    return f;
  }
  function lfo(target, t, rate, depth, dur) {
    var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg); lg.connect(target); l.start(t); l.stop(t + dur);
  }
  var PENTA = [0, 2, 4, 7, 9];
  var transpose = 0;
  function scaleHz(i) { var oct = Math.floor(i / 5), n = PENTA[((i % 5) + 5) % 5]; return 261.63 * Math.pow(2, (n + oct * 12 + transpose) / 12); }
  function tone(f, type, dur, vol) { if (!started) return; try { osc(type || 'triangle', f, ac.currentTime + 0.005, dur, vol); } catch (e) { /* ignore */ } }

  var SFX = {
    boing: function (t) { var o = osc('sine', 520, t, 0.45, 0.6); o.frequency.exponentialRampToValueAtTime(140, t + 0.4); lfo(o.frequency, t, 22, 40, 0.5); },
    pop: function (t) { var o = osc('sine', 900, t, 0.08, 0.7); o.frequency.exponentialRampToValueAtTime(180, t + 0.07); noise(t, 0.04, 0.3, 'bandpass', 2500); },
    squeak: function (t) { var o = osc('sine', 1800, t, 0.18, 0.35); o.frequency.linearRampToValueAtTime(2900, t + 0.07); o.frequency.linearRampToValueAtTime(2100, t + 0.17); },
    slideUp: function (t) { var o = osc('sine', 300, t, 0.6, 0.4, null, 0.05); o.frequency.exponentialRampToValueAtTime(2000, t + 0.6); },
    slideDown: function (t) { var o = osc('sine', 1800, t, 0.6, 0.4, null, 0.05); o.frequency.exponentialRampToValueAtTime(220, t + 0.6); },
    zap: function (t) { var o = osc('sawtooth', 1600, t, 0.25, 0.25); o.frequency.exponentialRampToValueAtTime(90, t + 0.25); },
    coin: function (t) { osc('square', 988, t, 0.08, 0.25); osc('square', 1319, t + 0.08, 0.35, 0.25); },
    chime: function (t) { [1047, 1319, 1568, 2093, 2637].forEach(function (f, i) { osc('triangle', f, t + i * 0.06, 0.5, 0.25); }); },
    horn: function (t) { var o = osc('sawtooth', 330, t, 0.5, 0.25, null, 0.03); o.frequency.linearRampToValueAtTime(470, t + 0.12);
      var o2 = osc('sawtooth', 333, t, 0.5, 0.2, null, 0.03); o2.frequency.linearRampToValueAtTime(475, t + 0.12); },
    airhorn: function (t) { [0, 0.25, 0.5].forEach(function (d) { [415, 419, 622, 830].forEach(function (f) { osc('sawtooth', f, t + d, d === 0.5 ? 0.8 : 0.2, 0.16, null, 0.01); }); }); },
    bubble: function (t) { for (var i = 0; i < 5; i++) { var o = osc('sine', rnd(300, 600), t + i * 0.06, 0.08, 0.3); o.frequency.exponentialRampToValueAtTime(rnd(900, 1600), t + i * 0.06 + 0.07); } },
    whoosh: function (t) { var f = noise(t, 0.6, 0.35, 'bandpass', 400); f.frequency.exponentialRampToValueAtTime(5000, t + 0.55); f.Q.value = 2; },
    boom: function (t) { var o = osc('sine', 120, t, 0.6, 0.85); o.frequency.exponentialRampToValueAtTime(35, t + 0.5); noise(t, 0.5, 0.5, 'lowpass', 1200);
      for (var i = 0; i < 8; i++) noise(t + 0.15 + Math.random() * 0.6, 0.03, 0.12, 'highpass', 5000); },
    tada: function (t) { [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(function (n) { osc('square', n[0], t + n[1], n[1] > 0.3 ? 0.9 : 0.12, 0.18); osc('triangle', n[0] / 2, t + n[1], n[1] > 0.3 ? 0.9 : 0.12, 0.2); }); },
    cowbell: function (t) { osc('square', 540, t, 0.3, 0.18); osc('square', 800, t, 0.3, 0.14); },
    sproing: function (t) { var o = osc('triangle', 180, t, 0.7, 0.45); o.frequency.exponentialRampToValueAtTime(900, t + 0.6); lfo(o.frequency, t, 28, 120, 0.75); },
    laugh: function (t) { for (var i = 0; i < 6; i++) { var o = osc('square', 760 - i * 30, t + i * 0.1, 0.07, 0.15); o.frequency.exponentialRampToValueAtTime(520 - i * 30, t + i * 0.1 + 0.07); } },
    neigh: function (t) { var o = osc('sawtooth', 900, t, 0.8, 0.18, null, 0.04); lfo(o.frequency, t, 16, 140, 0.9);
      o.frequency.linearRampToValueAtTime(1400, t + 0.2); o.frequency.exponentialRampToValueAtTime(500, t + 0.8); },
    drumroll: function (t) { for (var i = 0; i < 22; i++) noise(t + i * 0.03, 0.03, 0.12 + i * 0.012, 'bandpass', 1800); noise(t + 0.68, 0.5, 0.45, 'highpass', 3000); },
    yay: function (t) { [523, 659, 784, 1047].forEach(function (f) { var o = osc('sawtooth', f, t, 0.9, 0.08, null, 0.08); o.frequency.linearRampToValueAtTime(f * 1.06, t + 0.3); }); },
    laser: function (t) { for (var i = 0; i < 3; i++) { var o = osc('square', 2200, t + i * 0.09, 0.08, 0.15); o.frequency.exponentialRampToValueAtTime(300, t + i * 0.09 + 0.08); } },
    pewpew: function (t) { for (var i = 0; i < 2; i++) { var o = osc('sawtooth', 1400, t + i * 0.13, 0.12, 0.2); o.frequency.exponentialRampToValueAtTime(200, t + i * 0.13 + 0.12); } },
    whistle: function (t) { var o = osc('sine', 1500, t, 0.5, 0.3, null, 0.02); o.frequency.linearRampToValueAtTime(2300, t + 0.2); o.frequency.linearRampToValueAtTime(1700, t + 0.45); lfo(o.frequency, t, 30, 60, 0.55); },
    honk: function (t) { [0, 0.18].forEach(function (d) { var o = osc('square', 420, t + d, 0.14, 0.22); o.frequency.exponentialRampToValueAtTime(300, t + d + 0.14); osc('sawtooth', 210, t + d, 0.14, 0.15); }); },
    quack: function (t) { var o = osc('sawtooth', 620, t, 0.16, 0.3); o.frequency.exponentialRampToValueAtTime(380, t + 0.15); var o2 = osc('square', 640, t + 0.2, 0.14, 0.2); o2.frequency.exponentialRampToValueAtTime(400, t + 0.33); },
    kazoo: function (t) { [523, 587, 659, 784, 659, 784, 1047].forEach(function (f, i) { var o = osc('sawtooth', f, t + i * 0.13, 0.12, 0.13, null, 0.01); lfo(o.frequency, t + i * 0.13, 7, f * 0.02, 0.15); }); },
    xylo: function (t) { for (var i = 0; i < 8; i++) osc('sine', scaleHz(i + 5), t + i * 0.05, 0.25, 0.25); },
    harp: function (t) { for (var i = 0; i < 14; i++) osc('triangle', scaleHz(i + 3), t + i * 0.035, 0.6, 0.12); },
    kaching: function (t) { noise(t, 0.08, 0.4, 'highpass', 4000); osc('square', 2637, t + 0.08, 0.5, 0.15); osc('square', 3136, t + 0.12, 0.5, 0.12); },
    siren: function (t) { var o = osc('triangle', 800, t, 1.1, 0.25, null, 0.03); lfo(o.frequency, t, 4, 300, 1.2); },
    cheer: function (t) { var f = noise(t, 1.4, 0.3, 'bandpass', 1100, null); f.Q.value = 0.7; for (var i = 0; i < 3; i++) SFX.whistle(t + rnd(0.1, 0.8)); },
    applause: function (t) { for (var i = 0; i < 45; i++) noise(t + Math.random() * 1.4, 0.02, rnd(0.08, 0.2), 'bandpass', rnd(1500, 3500)); },
    bloop: function (t) { var o = osc('sine', 200, t, 0.15, 0.45); o.frequency.exponentialRampToValueAtTime(700, t + 0.12); },
    glock: function (t) { [0, 2, 4].forEach(function (k) { osc('sine', scaleHz(10 + k), t + k * 0.02, 0.7, 0.16); osc('sine', scaleHz(10 + k) * 2.76, t + k * 0.02, 0.2, 0.04); }); },
    steel: function (t) { [0, 0.15, 0.3, 0.38].forEach(function (d, i) { var f = scaleHz([7, 9, 11, 12][i]); osc('sine', f, t + d, 0.4, 0.22); osc('sine', f * 2.01, t + d, 0.2, 0.08); }); },
    hiccup: function (t) { [0, 0.22].forEach(function (d) { var o = osc('sine', 400, t + d, 0.07, 0.35); o.frequency.exponentialRampToValueAtTime(1100, t + d + 0.05); }); },
    crackle: function (t) { for (var i = 0; i < 30; i++) noise(t + Math.random() * 0.8, 0.012, rnd(0.1, 0.3), 'highpass', 6000); },
    riser: function (t) { var f = noise(t, 1.6, 0.25, 'bandpass', 300); f.frequency.exponentialRampToValueAtTime(9000, t + 1.6); var o = osc('sawtooth', 200, t, 1.6, 0.08, null, 1.2); o.frequency.exponentialRampToValueAtTime(1600, t + 1.6); },
    crash: function (t) { noise(t, 1.5, 0.45, 'highpass', 5000); },
    cork: function (t) { var o = osc('sine', 600, t, 0.06, 0.6); o.frequency.exponentialRampToValueAtTime(1500, t + 0.05); noise(t, 0.05, 0.35, 'bandpass', 1500); },
    tambo: function (t) { for (var i = 0; i < 4; i++) noise(t + i * 0.012, 0.06, 0.15, 'highpass', 7000); }
  };
  var NAMES = Object.keys(SFX).filter(function (n) { return n !== 'riser' && n !== 'crash'; });
  function sfx(name) { if (!started || !SFX[name]) return; try { SFX[name](ac.currentTime + 0.01); } catch (e) { /* ignore */ } }
  function ambient() {
    setTimeout(function () {
      if (!document.hidden) { sfx(pick(NAMES)); if (Math.random() < 0.3) sfx(pick(NAMES)); }
      ambient();
    }, rnd(180, 650));
  }

  /* Soundtrack: a bouncy chiptune party loop, 150 bpm, with a key change every time round */
  var NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function hz(n) { var m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69 + transpose) / 12); }
  var CHORDS = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
  var CHORD_NOTES = { C: ['C4', 'E4', 'G4', 'C5'], G: ['G3', 'B3', 'D4', 'G4'], Am: ['A3', 'C4', 'E4', 'A4'], F: ['F3', 'A3', 'C4', 'F4'], Em: ['E3', 'G3', 'B3', 'E4'] };
  var BASS = { C: 'C2', G: 'G2', Am: 'A2', F: 'F2', Em: 'E2' };
  var MEL = [
    'E5 G5 C6 G5 E5 G5 C6 D6', 'D6 . B5 . G5 B5 D6 .', 'C6 A5 E5 A5 C6 . E6 .', 'D6 C6 A5 F5 A5 . C6 .',
    'E6 . D6 C6 G5 . E5 G5', 'B5 . D6 . G6 . F6 E6', 'E6 . C6 . A5 . C6 E6', 'F6 E6 D6 C6 A5 . . .',
    'A5 C6 F6 . E6 D6 C6 A5', 'B5 D6 G6 . F6 E6 D6 B5', 'G5 B5 E6 . D6 B5 G5 E5', 'A5 C6 E6 A6 G6 E6 C6 A5',
    'F5 A5 C6 F6 E6 C6 A5 C6', 'D6 . G5 . B5 . D6 G6', 'E6 D6 C6 D6 E6 G6 E6 C6', 'C6 . . . G5 . C6 .'
  ].map(function (b) { return b.split(' '); });
  var KEYS = [0, 2, 4, 5, 7];
  var STEP = 60 / 150 / 4; // sixteenth
  var stepNo = 0, loopNo = 0, nextT = 0;
  function at(t, fn) { setTimeout(fn, Math.max(0, (t - ac.currentTime) * 1000)); }
  function startMusic() { nextT = ac.currentTime + 0.1; setInterval(schedule, 25); }
  function schedule() {
    while (nextT < ac.currentTime + 0.15) {
      playStep(stepNo, nextT); nextT += STEP; stepNo++;
      if (stepNo === 256) { stepNo = 0; loopNo++; transpose = KEYS[loopNo % KEYS.length]; }
    }
  }
  function pad(ch, t) {
    var bar = STEP * 16, g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2400; g.connect(musicBus); f.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    for (var q = 0; q < 4; q++) { g.gain.setValueAtTime(0.004, t + q * STEP * 4); g.gain.linearRampToValueAtTime(0.05, t + q * STEP * 4 + 0.16); }
    g.gain.linearRampToValueAtTime(0.0001, t + bar);
    CHORD_NOTES[ch].slice(0, 3).forEach(function (n) {
      [-8, 8].forEach(function (cents) { var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + bar + 0.05); });
    });
  }
  function playStep(s, t) {
    var bar = Math.floor(s / 16), sx = s % 16, ch = CHORDS[bar], buildBar = bar % 8 === 7;
    // drums
    if (sx % 4 === 0 && !(buildBar && sx >= 8)) { var k = osc('sine', 160, t, 0.2, 0.95, musicBus); k.frequency.exponentialRampToValueAtTime(42, t + 0.16); at(t, function () { beat(sx === 0); }); }
    if (sx === 4 || sx === 12) { noise(t, 0.14, 0.4, 'bandpass', 1800, musicBus); noise(t + 0.012, 0.1, 0.25, 'bandpass', 1200, musicBus); osc('triangle', 220, t, 0.08, 0.2, musicBus); }
    if (sx % 4 === 2) noise(t, 0.09, 0.2, 'highpass', 7000, musicBus);
    else noise(t, 0.025, 0.08, 'highpass', 9000, musicBus);
    if (bar % 16 >= 4 && sx % 2 === 1) noise(t, 0.05, 0.1, 'highpass', 6500, musicBus);
    if (buildBar) {
      if (sx >= 8) noise(t, 0.06, 0.1 + (sx - 8) * 0.04, 'bandpass', 1500 + (sx - 8) * 200, musicBus);
      if (sx === 0) at(t, function () { sfx('riser'); });
    }
    if (sx === 0 && bar % 8 === 0 && s + loopNo > 0) { noise(t, 1.4, 0.4, 'highpass', 5000, musicBus); at(t, function () { sfx('airhorn'); drop(); }); }
    if (sx === 0) pad(ch, t);
    // bass: bouncing octaves on eighths
    if (sx % 2 === 0) { var b = hz(BASS[ch]) * (sx % 4 === 2 ? 2 : 1); osc('square', b, t, STEP * 1.6, 0.17, musicBus); osc('sine', b / 2, t, STEP * 1.6, 0.25, musicBus); }
    // arpeggio, two octaves up
    var cn = CHORD_NOTES[ch]; osc('triangle', hz(cn[sx % 4]) * 2, t, STEP * 0.9, 0.08, musicBus);
    if (bar % 2 === 1) osc('sine', hz(cn[(sx * 3) % 4]) * 4, t, STEP * 0.7, 0.035, musicBus);
    // melody on eighths, '.' holds; doubled an octave up with a bell
    if (sx % 2 === 0) {
      var m = MEL[bar][sx / 2];
      if (m !== '.') {
        var len = 1; for (var j = sx / 2 + 1; j < 8 && MEL[bar][j] === '.'; j++) len++;
        var dur = STEP * 2 * len * 0.92, f = hz(m);
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.value = f; lfo(o.frequency, t, 6, f * 0.012, dur + 0.02);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.setValueAtTime(0.12, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.02);
        osc('sine', f * 2, t, Math.min(dur, 0.4), 0.06, musicBus);
        if (loopNo % 2 === 1) osc('triangle', f * 0.75, t, dur * 0.9, 0.05, musicBus);
      }
    }
    if (s % 32 === 16) at(t, function () { sfx(pick(['drumroll', 'yay', 'cheer', 'applause', 'kazoo', 'steel', 'harp', 'xylo'])); });
  }

  /* ---------- Clicks everywhere ---------- */
  addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.dl, .ch')) return;
    if (popCritterAt(e.clientX, e.clientY)) return;
    var wheels = document.querySelectorAll('.wheel');
    for (var wi = 0; wi < wheels.length; wi++) {
      var wr = wheels[wi].getBoundingClientRect();
      if (e.clientX >= wr.left && e.clientX <= wr.right && e.clientY >= wr.top && e.clientY <= wr.bottom) {
        sfx('squeak'); sfx('sproing'); burst(wr.left + wr.width / 2, wr.top + wr.height / 2, 60); emojiBurst(wr.left + wr.width / 2, wr.top, 10, '🐹'); return;
      }
    }
    burst(e.clientX, e.clientY, 100); emojiBurst(e.clientX, e.clientY, 7);
    sfx(pick(['pop', 'boing', 'zap', 'coin', 'squeak', 'laser', 'horn', 'boom', 'whistle', 'cowbell', 'honk', 'quack', 'sproing', 'kaching', 'bloop']));
    sfx(pick(['xylo', 'glock', 'chime', 'harp']));
  });
  addEventListener('keydown', function (e) {
    if (e.repeat) return;
    burst(rnd(0, W), rnd(0, H), 80); sfx(pick(NAMES));
  });
  document.querySelectorAll('.dl').forEach(function (a) {
    a.addEventListener('mouseenter', function () { sfx(pick(['boing', 'slideUp', 'chime', 'sproing', 'harp'])); var r = a.getBoundingClientRect(); sparkle(r.left + r.width / 2, r.top, 40); emojiBurst(r.left + r.width / 2, r.top, 5); });
    a.addEventListener('focus', function () { sfx('chime'); });
    a.addEventListener('click', function () {
      boot();
      var r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (var i = 0; i < 10; i++) (function (i) { setTimeout(function () { burst(rnd(0, W), rnd(0, H * 0.7), 120); sfx('boom'); }, i * 150); })(i);
      for (var j = 0; j < 300; j++) confetti(cx, cy, rnd(-15, 15), rnd(-20, -4));
      emojiBurst(cx, cy, 30); shake(); cannon(true); cannon(false);
      sfx('airhorn'); setTimeout(function () { sfx('tada'); sfx('yay'); sfx('cheer'); }, 300); setTimeout(function () { sfx('applause'); sfx('kazoo'); }, 900);
    });
  });
  document.querySelector('.restart').addEventListener('mouseenter', function () { sfx('laugh'); });
  // If the browser already allows sound (some do for sites people visit a lot), start straight away.
  try { if (AC) { ac = new AC(); if (ac.state === 'running') boot(); } } catch (e) { if (!started) ac = null; }
})();
