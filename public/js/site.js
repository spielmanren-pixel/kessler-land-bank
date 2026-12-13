// Small progressive enhancements. Every page works without this file.
(function () {
  'use strict';

  // Active play time (O5): a pulse every 15 s while the player is here and doing something
  // (input in the last minute and the tab visible), or while the film plays. Idle time is not sent.
  var lastInput = Date.now();
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true, capture: true });
  });
  setInterval(function () {
    var film = Array.prototype.some.call(document.querySelectorAll('video'), function (v) { return !v.paused && !v.ended; });
    if (document.hidden || (!film && Date.now() - lastInput > 60000)) return;
    fetch('/api/active' + (film ? '?film=1' : ''), { method: 'POST', keepalive: true }).catch(function () {});
  }, 15000);

  // Ctrl + Shift + Home: start the whole game over (O4). Asks first; nothing shows otherwise.
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey && e.shiftKey && e.key === 'Home') || document.querySelector('.reset-veil')) return;
    e.preventDefault();
    var veil = document.createElement('div');
    veil.className = 'reset-veil';
    veil.innerHTML = '<div class="reset-box" role="alertdialog" aria-modal="true" aria-labelledby="rs-h" aria-describedby="rs-p">' +
      '<h2 id="rs-h">Start over from the beginning?</h2><p id="rs-p">All your progress will be cleared and the game will start again.</p>' +
      '<p class="reset-row"><button type="button" data-no>Cancel</button> <button type="button" data-yes>Start over</button></p></div>';
    document.body.appendChild(veil);
    var no = veil.querySelector('[data-no]'), yes = veil.querySelector('[data-yes]');
    function close() { veil.remove(); }
    no.addEventListener('click', close);
    veil.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') close(); });
    yes.addEventListener('click', function () {
      yes.disabled = true;
      fetch('/preferences/reset', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'sure=yes&to=start' })
        .then(function () { location.replace('/start'); }, function () { location.replace('/start'); });
    });
    no.focus();
  });

  // Text size preference (Site preferences).
  try {
    var size = localStorage.getItem('kclb-textsize');
    if (size) document.documentElement.style.fontSize = (Number(size) * 100) + '%';
  } catch (e) { /* storage unavailable */ }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-textsize]');
    if (!b) return;
    var v = b.getAttribute('data-textsize');
    document.documentElement.style.fontSize = (Number(v) * 100) + '%';
    try { localStorage.setItem('kclb-textsize', v); } catch (e) { /* ignore */ }
  });


  // Site sound (D-021): a very quiet room-tone bed that follows the story and a soft chime
  // for new portal messages. Starts only after the player's first click or key press on a
  // page (ARG_SPEC §11.6), ducks under recordings and the film, and is off in Site preferences.
  var Sound = (function () {
    var KEY = 'kclb-sound';
    var enabled = function () { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } };
    var AC = window.AudioContext || window.webkitAudioContext;
    var ac = null, master = null, bed = null, bedName = null, bufs = {}, ducked = false, wantMood = null;
    var LEVEL = 0.9;
    function load(name) {
      if (!bufs[name]) {
        bufs[name] = fetch('/static/sound/' + name + '.mp3').then(function (r) { return r.arrayBuffer(); })
          .then(function (b) { return new Promise(function (ok, no) { ac.decodeAudioData(b, ok, no); }); });
      }
      return bufs[name];
    }
    function ramp(g, v, s) {
      var t = ac.currentTime;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + s);
    }
    function mediaPlaying() {
      return Array.prototype.some.call(document.querySelectorAll('audio, video'), function (m) { return !m.paused && !m.ended; });
    }
    function setDuck() {
      ducked = mediaPlaying();
      if (master) ramp(master, ducked ? 0 : LEVEL, ducked ? 0.6 : 3);
      document.documentElement.toggleAttribute('data-sound-ducked', ducked);
    }
    function savePos() {
      if (!bed) return;
      try {
        sessionStorage.setItem('kclb-sound-pos', JSON.stringify({ name: bedName, pos: (ac.currentTime - bed.t0) % bed.dur, at: Date.now() }));
      } catch (e) { /* ignore */ }
    }
    function playBed(name) {
      if (!ac || name === bedName) return;
      bedName = name;
      load('amb-' + name).then(function (buf) {
        if (bedName !== name) return;
        var off = 0, fadeIn = 6;
        try {
          var p = JSON.parse(sessionStorage.getItem('kclb-sound-pos') || 'null');
          if (p && p.name === name) {
            var gap = (Date.now() - p.at) / 1000;
            off = (p.pos + gap) % buf.duration;
            if (gap < 15) fadeIn = 2.5;
          }
        } catch (e) { /* ignore */ }
        var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        var g = ac.createGain(); g.gain.value = 0;
        src.connect(g); g.connect(master);
        src.start(0, off);
        ramp(g, 1, fadeIn);
        if (bed) { var old = bed; ramp(old.g, 0, 6); setTimeout(function () { try { old.src.stop(); } catch (e) { /* done */ } }, 6500); }
        bed = { src: src, g: g, t0: ac.currentTime - off, dur: buf.duration };
        document.documentElement.setAttribute('data-sound-bed', name);
      }).catch(function () { /* sound unavailable */ });
    }
    function start() {
      if (ac || !AC || !enabled()) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
      if (ac.resume) ac.resume();
      setDuck();
      if (wantMood) playBed(wantMood);
      else fetch('/api/pulse', { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (d) { playBed(d.mood || 'calm'); }).catch(function () { playBed('calm'); });
    }
    function stop() {
      if (!ac) return;
      var a = ac; ac = null; bed = null; bedName = null; bufs = {};
      document.documentElement.removeAttribute('data-sound-bed');
      try { a.close(); } catch (e) { /* ignore */ }
    }
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, start, true); });
    ['play', 'playing', 'pause', 'ended'].forEach(function (ev) { document.addEventListener(ev, setDuck, true); });
    window.addEventListener('pagehide', savePos);
    return {
      mood: function (m) { wantMood = m; if (ac) playBed(m); },
      chime: function () {
        if (!ac || mediaPlaying()) return;
        load('chime').then(function (buf) {
          var s = ac.createBufferSource(); s.buffer = buf;
          var g = ac.createGain(); g.gain.value = 0.8; s.connect(g); g.connect(ac.destination); s.start();
        }).catch(function () { /* ignore */ });
      },
      set: function (on) {
        try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
        if (!on) stop(); else start();
      },
      enabled: enabled,
    };
  })();

  var soundState = document.querySelector('[data-sound-state]');
  var showSound = function () { if (soundState) soundState.textContent = 'Sound is ' + (Sound.enabled() ? 'on' : 'off') + ' on this computer.'; };
  showSound();
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-sound]');
    if (!b) return;
    Sound.set(b.getAttribute('data-sound') === 'on');
    showSound();
  });

  // Portal: refresh message count and announce new activity.
  var pulse = document.querySelector('[data-pulse]');
  if (pulse) {
    var last = null, lastUnread = null;
    var tick = function () {
      fetch('/api/pulse', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        var link = document.querySelector('[data-unread-link]');
        if (link) link.textContent = 'Messages' + (d.unread ? ' (' + d.unread + ')' : '');
        if (d.mood) Sound.mood(d.mood);
        if (lastUnread !== null && d.unread > lastUnread) Sound.chime();
        lastUnread = d.unread;
        if (last !== null && d.v !== last) {
          // A page that is only waiting for a reply has no form to lose: show the reply.
          if (document.querySelector('[data-awaiting]')) { setTimeout(function () { location.reload(); }, 1200); return; }
          pulse.innerHTML = '';
          pulse.classList.add('pulse-new');
          var a = document.createElement('a');
          a.href = location.pathname + location.search;
          a.textContent = 'New activity. Refresh this page to see it.';
          pulse.appendChild(a);
        }
        last = d.v;
      }).catch(function () { /* offline or stopped */ });
    };
    tick();
    setInterval(tick, 8000);
  }

  // One recording at a time: starting one pauses the others.
  document.addEventListener('play', function (e) {
    document.querySelectorAll('audio').forEach(function (a) { if (a !== e.target) a.pause(); });
  }, true);

  // Photo viewer: zoom, exposure, pan.
  var viewer = document.querySelector('[data-viewer]');
  if (viewer) {
    var img = viewer.querySelector('[data-photo]');
    var zoom = viewer.querySelector('[data-zoom]');
    var expo = viewer.querySelector('[data-exposure]');
    var frame = viewer.querySelector('.viewer-frame');
    var px = 0, py = 0, foundDoor = false;
    var apply = function () {
      var z = Number(zoom.value);
      var lim = (z - 1) * 50;
      px = Math.max(-lim, Math.min(lim, px));
      py = Math.max(-lim, Math.min(lim, py));
      img.style.transform = 'scale(' + z + ') translate(' + (px / z) + '%,' + (py / z) + '%)';
      img.style.filter = 'brightness(' + expo.value + ')';
      if (!foundDoor && Number(expo.value) >= 2.5 && /p1418-original/.test(img.getAttribute('src') || '')) { foundDoor = true; fetch('/api/found?k=doorway', { method: 'POST' }).catch(function () {}); }
    };
    zoom.addEventListener('input', apply);
    expo.addEventListener('input', apply);
    viewer.querySelector('[data-reset]').addEventListener('click', function () { zoom.value = 1; expo.value = 1; px = py = 0; apply(); });
    frame.addEventListener('keydown', function (e) {
      var step = 8;
      if (e.key === 'ArrowLeft') px += step; else if (e.key === 'ArrowRight') px -= step;
      else if (e.key === 'ArrowUp') py += step; else if (e.key === 'ArrowDown') py -= step; else return;
      e.preventDefault(); apply();
    });
    var drag = null;
    img.draggable = false; // the browser's own image drag would cancel the pan after a few pixels
    frame.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      drag = { x: e.clientX, y: e.clientY, px: px, py: py };
      frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var r = frame.getBoundingClientRect();
      px = drag.px + (e.clientX - drag.x) / r.width * 100;
      py = drag.py + (e.clientY - drag.y) / r.height * 100;
      apply();
    });
    frame.addEventListener('pointerup', function () { drag = null; });
    frame.addEventListener('pointercancel', function () { drag = null; });
    // Mouse wheel zooms, as most photo viewers do.
    frame.addEventListener('wheel', function (e) {
      e.preventDefault();
      var z = Number(zoom.value) + (e.deltaY < 0 ? 0.25 : -0.25);
      zoom.value = Math.max(Number(zoom.min), Math.min(Number(zoom.max), z));
      apply();
    }, { passive: false });
  }

  // Recording player: segmented playback with page-drawn captions.
  var film = document.querySelector('[data-film]');
  if (film) {
    var playBtn = film.querySelector('[data-film-play]');
    var stage = film.querySelector('[data-film-stage]');
    var caption = film.querySelector('[data-film-caption]');
    var closeBtn = film.querySelector('[data-film-close]');
    var vids = stage.querySelectorAll('video');
    var layerBox = stage.querySelector('[data-film-layer]');
    var playlist = [], cues = [], idx = 0, cur = 0, layerRows = [], raf = 0;

    // System layer: the portal's own records, drawn over sound-only segments and timed to them.
    var TIMES = { vote: [1.0, 2.2, 5.0, 8.0, 10.0], o1: [0.6, 1.8, 3.2], o2: [0.6, 1.2, 2.6], c2: [0.8, 3.4, 6.0, 9.0] };
    var el = function (tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    };
    var buildLayer = function (L) {
      layerBox.textContent = '';
      layerRows = [];
      if (!L) { layerBox.hidden = true; return; }
      var t = TIMES[L.kind] || [];
      var sys = el('div', 'film-sys');
      var head = el('div', 'film-sys-head');
      head.appendChild(el('span', 'film-sys-brand', L.brand || ''));
      head.appendChild(el('span', 'film-sys-sub', L.sub || ''));
      sys.appendChild(head);
      var body = el('div', 'film-sys-body');
      var add = function (row, at, cls) {
        var r = el('p', 'film-row' + (cls ? ' ' + cls : ''), row);
        r.setAttribute('data-at', String(at));
        layerRows.push(r);
        return r;
      };
      if (L.kind === 'vote') {
        var fig = el('div', 'film-sys-photo');
        var img = el('img');
        img.src = L.photo; img.alt = '';
        fig.appendChild(img);
        body.appendChild(fig);
        var col = el('div', 'film-sys-col');
        col.appendChild(el('h2', '', L.title || ''));
        col.appendChild(el('h3', '', L.list || ''));
        L.rows.forEach(function (r, i) { col.appendChild(add(r, t[i], i === 2 ? 'film-row-mine' : '')); });
        col.appendChild(add('Status: ' + L.status, t[3], 'film-row-status'));
        if (L.extra) col.appendChild(add(L.extra, t[4]));
        body.appendChild(col);
      } else {
        var col2 = el('div', 'film-sys-col film-sys-wide');
        col2.appendChild(el('h2', '', L.title || ''));
        L.rows.forEach(function (r, i) {
          col2.appendChild(add(r, t[i] !== undefined ? t[i] : 1 + i, (L.kind === 'c2' && i === 3) ? 'film-row-status' : ''));
        });
        body.appendChild(col2);
      }
      sys.appendChild(body);
      layerBox.appendChild(sys);
      layerBox.hidden = false;
      fitLayer();
    };
    var fitLayer = function () {
      var sys = layerBox.firstChild;
      if (!sys) return;
      var k = Math.min(stage.clientWidth / 1280, stage.clientHeight / 720);
      sys.style.transform = 'translate(-50%, -50%) scale(' + k + ')';
    };
    window.addEventListener('resize', fitLayer);
    var tick = function () {
      raf = 0;
      if (layerBox.hidden) return;
      var v = vids[cur];
      var t = v.currentTime;
      layerRows.forEach(function (r) { r.classList.toggle('on', t >= Number(r.getAttribute('data-at'))); });
      var d = v.duration || 0;
      layerBox.style.opacity = String(Math.max(0, Math.min(1, t / 0.6, d ? (d - t) / 0.5 : 1)));
      if (!v.paused && !v.ended) raf = requestAnimationFrame(tick);
    };

    var parseVtt = function (text) {
      var out = [];
      var blocks = text.replace(/\r/g, '').split(/\n\n+/);
      blocks.forEach(function (b) {
        var m = /(\d+):(\d+):(\d+)\.(\d+)\s+-->\s+(\d+):(\d+):(\d+)\.(\d+)[^\n]*\n([\s\S]*)/.exec(b);
        if (!m) m = /()(\d+):(\d+)\.(\d+)\s+-->\s+()(\d+):(\d+)\.(\d+)[^\n]*\n([\s\S]*)/.exec(b);
        if (!m) return;
        var t = function (h, mi, s, ms) { return (Number(h || 0) * 3600) + Number(mi) * 60 + Number(s) + Number(ms) / 1000; };
        out.push({ start: t(m[1], m[2], m[3], m[4]), end: t(m[5], m[6], m[7], m[8]), text: m[9].trim() });
      });
      return out;
    };
    var load = function (v, i) {
      if (i >= playlist.length) return;
      v.src = playlist[i].mp4;
      v.load();
    };
    var showCaption = function () {
      var v = vids[cur];
      var t = v.currentTime;
      var list = cues[idx] || [];
      var on = list.filter(function (x) { return t >= x.start && t <= x.end; });
      var text = on.map(function (x) { return x.text; }).join('\n');
      if (caption.textContent !== text) caption.textContent = text;
    };
    var finish = function () {
      caption.textContent = '';
      buildLayer(null);
      fetch('/survey/film/ended', { method: 'POST' }).then(function () { location.assign('/end'); }).catch(function () { location.reload(); });
    };
    var playIndex = function (i) {
      idx = i;
      var v = vids[cur];
      var other = vids[1 - cur];
      v.style.visibility = 'visible';
      other.style.visibility = 'hidden';
      buildLayer(playlist[i] && playlist[i].layer);
      // A segment that already failed while preloading is skipped so the recording can still finish.
      if (v.error) { setTimeout(next, 0); return; }
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* user gesture already given */ });
      load(other, i + 1);
    };
    var next = function () {
      if (stage.hidden) return;
      if (idx + 1 >= playlist.length) { finish(); return; }
      cur = 1 - cur;
      playIndex(idx + 1);
    };
    vids.forEach(function (v, n) {
      v.addEventListener('timeupdate', function () { if (n === cur) showCaption(); });
      v.addEventListener('playing', function () { if (n === cur && !raf) raf = requestAnimationFrame(tick); });
      v.addEventListener('ended', function () { if (n === cur) next(); });
      v.addEventListener('error', function () { if (n === cur) next(); }); // a missing segment is skipped
    });
    playBtn.addEventListener('click', function () {
      playBtn.disabled = true;
      fetch('/survey/film/playlist.json', { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('unavailable');
        return r.json();
      }).then(function (list) {
        playlist = list;
        return Promise.all(list.map(function (s) {
          return fetch(s.vtt).then(function (r) { return r.ok ? r.text() : ''; }).then(parseVtt).catch(function () { return []; });
        }));
      }).then(function (all) {
        cues = all;
        stage.hidden = false;
        if (stage.requestFullscreen) stage.requestFullscreen().catch(function () { /* windowed */ });
        cur = 0;
        load(vids[0], 0);
        playIndex(0);
      }).catch(function () {
        playBtn.disabled = false;
        playBtn.textContent = 'Recording unavailable. Try again';
      });
    });
    closeBtn.addEventListener('click', function () {
      vids.forEach(function (v) { v.pause(); });
      buildLayer(null);
      if (document.fullscreenElement) document.exitFullscreen();
      stage.hidden = true;
      playBtn.disabled = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !stage.hidden) closeBtn.click();
    });
  }
})();
