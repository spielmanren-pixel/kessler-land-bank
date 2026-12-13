// The end screen (O5, D-024): play statistics after everything, the film included.
// A game screen outside the fiction, the one deliberate exception to ARG_SPEC §2.7.
import { html } from './render.js';

function dur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return ms > 0 ? 'under a minute' : '—';
  const h = Math.floor(m / 60);
  return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

export function endPage(st) {
  const max = Math.max(1, ...st.time.map(([, ms]) => ms));
  const rows = st.time.filter(([, ms]) => ms > 0).map(([label, ms]) => html`<li><span class="lbl">${label}</span><span class="bar"><i class="w${Math.max(1, Math.round((ms / max) * 20))}"></i></span><span class="val">${dur(ms)}</span></li>`);
  const found = st.found.filter(([, ok]) => ok).length;
  const finds = st.found.map(([label, ok]) => (ok ? html`<li class="ok">${label}</li>` : html`<li class="no">Not found</li>`));
  const days = st.finished ? Math.max(1, Math.round((st.finished - st.started) / 86400000) + 1) : null;
  const facts = [
    ['Days from first sign-in to the end', days ?? '—'],
    ['Pages read', st.pages],
    ['Documents, photos and recordings opened', st.opened],
    ['Photos rated', st.ratings],
    ['Messages sent', st.sent],
    ['Records requests filed', st.requests],
    ['Numbers and citations that didn’t check out', st.attempts],
    ['Letters closed as duplicates', st.closed],
    ['Hazard reported', st.hazard ? 'Yes' : 'No'],
  ].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`);
  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Thank you for playing</title>
<link rel="stylesheet" href="/static/css/end.css">
<script src="/static/js/end.js" defer></script>
</head>
<body>
<main class="end">
<header>
<p class="kicker">The end</p>
<h1>Thank you for playing</h1>
<p class="total">Active play time: <strong>${dur(st.total)}</strong></p>
<p class="note">Only time you were actually playing counts. Idle minutes and time in other windows are left out.</p>
<button type="button" class="music" data-music aria-pressed="false">♪ Music</button>
</header>
<section aria-labelledby="h-time"><h2 id="h-time">Time in each part</h2><ul class="bars">${rows}</ul></section>
<section aria-labelledby="h-found"><h2 id="h-found">Secrets found: ${found} of ${st.found.length}</h2><ul class="finds">${finds}</ul></section>
<section aria-labelledby="h-facts"><h2 id="h-facts">Your playthrough</h2><dl class="facts">${facts}</dl></section>
<footer>
<a class="btn" href="/survey">Back to the portal</a>
<form method="post" action="/preferences/reset" data-restart><input type="hidden" name="sure" value="yes"><input type="hidden" name="to" value="start"><button type="submit" class="btn primary">Play again from the start</button></form>
</footer>
</main>
</body>
</html>`;
}
