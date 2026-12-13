// Music: plays the recordings in Files > Music. Nothing plays until the player presses play.
import { h, when, fmtSize } from '../util.js';
import * as store from '../store.js';
import { tree, find } from './files.js';

const fmt = (s) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

export default {
  id: 'music', title: 'Music', icon: '🎵', width: 520, height: 440,
  async open({ win, args }) {
    const folder = find(await tree(), 'Music');
    const tracks = (folder?.children || []).filter((c) => c.type === 'audio');
    const audio = new Audio();
    audio.preload = 'none';
    let cur = -1;
    const title = h('strong', { class: 'mu-title', text: 'Nothing playing' });
    const note = h('div', { class: 'muted mu-note' });
    const play = h('button', { class: 'btn primary mu-play', 'aria-label': 'Play', text: '▶' });
    const seek = h('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Position', class: 'mu-seek' });
    const time = h('span', { class: 'muted mu-time', text: '0:00 / 0:00' });
    const list = h('ol', { class: 'mu-list' });
    win.body.append(h('div', { class: 'mu' }, h('div', { class: 'mu-now' }, title, note,
      h('div', { class: 'mu-ctl' }, h('button', { class: 'btn', 'aria-label': 'Previous', text: '⏮', onclick: () => go(cur - 1) }), play,
        h('button', { class: 'btn', 'aria-label': 'Next', text: '⏭', onclick: () => go(cur + 1) })), h('div', { class: 'mu-bar' }, seek, time)), list));

    const vol = () => { const s = store.get('settings', {}); audio.volume = s.mute ? 0 : Math.min(1, (s.volume ?? 0.6) * 1.2); };
    function go(i, autoplay = true) {
      if (!tracks.length) return;
      cur = (i + tracks.length) % tracks.length;
      const t = tracks[cur];
      audio.src = t.src;
      title.textContent = t.name.replace(/\.mp3$/, '');
      note.textContent = t.note || when(t.rel).toLocaleDateString([], { dateStyle: 'long' });
      if (autoplay) { vol(); audio.play().catch(() => {}); }
      paint();
    }
    function paint() {
      play.textContent = audio.paused ? '▶' : '⏸';
      play.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
      [...list.children].forEach((li, i) => li.setAttribute('aria-current', String(i === cur)));
    }
    play.onclick = () => { if (cur < 0) return go(0); if (audio.paused) { vol(); audio.play().catch(() => {}); } else audio.pause(); };
    tracks.forEach((t, i) => list.append(h('li', { 'aria-current': 'false' }, h('button', { onclick: () => go(i) }, h('span', { text: t.name.replace(/\.mp3$/, '') }), h('small', { class: 'muted', text: fmtSize(t.size || 0) })))));
    audio.addEventListener('play', paint);
    audio.addEventListener('pause', paint);
    audio.addEventListener('ended', () => { if (cur < tracks.length - 1) go(cur + 1); else paint(); });
    audio.addEventListener('timeupdate', () => {
      if (!win.el.isConnected) { audio.pause(); return; }
      seek.value = String(audio.duration ? Math.round((audio.currentTime / audio.duration) * 1000) : 0);
      time.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
    });
    seek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; });
    const watch = setInterval(() => { if (!win.el.isConnected) { audio.pause(); audio.src = ''; clearInterval(watch); } }, 500);
    win.onArgs = (a) => { if (a?.path) { const i = tracks.findIndex((t) => t.path === a.path); if (i >= 0) go(i); } };
    win.onArgs(args);
  },
};
