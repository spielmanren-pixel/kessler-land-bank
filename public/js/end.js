// End screen: quiet music once the player asks for it or clicks anywhere (ARG_SPEC §11.6),
// and a confirmation before starting over.
(function () {
  'use strict';
  var btn = document.querySelector('[data-music]');
  var audio = new Audio('/static/sound/end.mp3');
  audio.loop = true;
  audio.volume = 0.5;
  var started = false;
  function set(on) {
    if (on) { audio.play().catch(function () {}); } else { audio.pause(); }
    btn.setAttribute('aria-pressed', String(on));
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); started = true; set(audio.paused); });
  document.addEventListener('pointerdown', function first(e) {
    document.removeEventListener('pointerdown', first);
    if (!started && !e.target.closest('[data-music]')) { started = true; set(true); }
  });
  var form = document.querySelector('[data-restart]');
  form.addEventListener('submit', function (e) {
    if (!window.confirm('Start over from the beginning? All your progress will be cleared.')) e.preventDefault();
  });
})();
