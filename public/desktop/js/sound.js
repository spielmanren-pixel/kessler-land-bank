// System sounds. Audio starts only after the player's first click or key press (ARG_SPEC §11.6).
const NAMES = ['login', 'notify', 'mail', 'open', 'close', 'error', 'click', 'trash', 'win', 'boom'];
let ac = null, out = null, vol = 0.6, muted = false;
const bufs = {};
const queue = [];

export function init() {
  const start = () => {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : vol;
    out.connect(ac.destination);
    NAMES.forEach((n) => {
      bufs[n] = fetch(`/static/desktop/sound/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => null);
    });
    queue.splice(0).forEach(play);
  };
  ['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, start, { capture: true }));
}

export function setVolume(v, mute) {
  vol = v; muted = mute;
  if (out) out.gain.value = muted ? 0 : vol;
}

export function play(name) {
  if (!ac) { if (name === 'login') queue.push(name); return; }
  const b = bufs[name];
  if (!b) return;
  b.then((buf) => {
    if (!buf || muted) return;
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.connect(out);
    s.start();
  });
}
