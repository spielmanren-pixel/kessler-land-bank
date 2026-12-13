// HTTP application: routing, security checks, gated content, media with Range.

import fs from 'node:fs';
import path from 'node:path';
import { SaveStore } from './save.js';
import * as S from './state.js';
import { makeCtx, loadWorld } from './ctx.js';
import * as site from './pages-site.js';
import * as portal from './pages-portal.js';
import { partOfDay } from './dates.js';
import { endPage } from './page-end.js';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.vtt': 'text/vtt; charset=utf-8',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const CSP = "default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self'; script-src 'self'; "
  + "connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

export function createApp({
  root, savePath, clock = () => Date.now(), rng = Math.random, timeScale = 1, migrations, stopToken = null, onStop = null,
}) {
  const world = loadWorld(root);
  const store = new SaveStore(savePath, migrations ? { migrations } : {});
  const loaded = store.load(clock());
  let state = loaded.state;
  let lastWritten = JSON.stringify(state);
  const opts = { rng, timeScale };
  const saveDir = path.dirname(savePath);
  const playlogFlag = path.join(saveDir, 'playtest.on');
  const playlogFile = path.join(saveDir, 'playtest-log.txt');

  function persist() {
    const s = JSON.stringify(state);
    if (s !== lastWritten) {
      store.write(state);
      lastWritten = s;
    }
  }

  function flushPlaylog() {
    state.playlog.enabled = fs.existsSync(playlogFlag);
    if (state.playlog.events.length) {
      if (state.playlog.enabled) {
        const lines = state.playlog.events.map((e) => `${new Date(e.at).toISOString()}\t${e.what}\n`).join('');
        fs.appendFileSync(playlogFile, lines);
      }
      state.playlog.events = [];
    }
  }

  function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
    res.writeHead(status, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': CSP,
      ...extra,
    });
    res.end(body);
  }

  function redirect(res, to) {
    res.writeHead(303, { Location: to, 'Cache-Control': 'no-store' });
    res.end();
  }

  function sendFile(req, res, file, { cache = 'no-cache' } = {}) {
    let st;
    try { st = fs.statSync(file); } catch { return false; }
    if (!st.isFile()) return false;
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = {
      'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff',
      'Last-Modified': st.mtime.toUTCString(),
    };
    const range = req.headers.range;
    let start = 0;
    let end = st.size - 1;
    let status = 200;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!m || (!m[1] && !m[2])) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        res.end();
        return true;
      }
      if (m[1]) {
        start = Number(m[1]);
        end = m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
      } else {
        start = Math.max(0, st.size - Number(m[2]));
      }
      if (start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        res.end();
        return true;
      }
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
    }
    headers['Content-Length'] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === 'HEAD') { res.end(); return true; }
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
    return true;
  }

  // Resolve a path inside a directory, refusing traversal.
  function inside(dir, rel) {
    const p = path.resolve(dir, '.' + path.posix.normalize('/' + rel));
    return p.startsWith(path.resolve(dir) + path.sep) ? p : null;
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > 64 * 1024) { reject(new Error('too large')); req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  function parseForm(body) {
    const out = {};
    for (const [k, v] of new URLSearchParams(body)) {
      if (k in out) out[k] = [].concat(out[k], v);
      else out[k] = v;
    }
    return out;
  }

  function batchRatings(form, n) {
    const ratings = {};
    for (const p of S.BATCH_PARCELS[n] || []) {
      const h = form[`${p}.hazards`];
      ratings[p] = { occ: form[`${p}.occ`], cond: form[`${p}.cond`] || '', hazards: h ? [].concat(h) : [] };
    }
    return ratings;
  }

  // Recorded file behind a voicemail id. Today's call has one recording per
  // part of day and variant; the URL stays /media/vm/vm-today.mp3.
  function vmFile(id) {
    let name = id;
    if (id === 'vm-today') {
      const c = state.calls.find((x) => x.id === 'vm-today');
      const part = partOfDay(new Date(c ? c.at : clock())).split(' ')[1];
      name = `vm-today-${part}-${state.flags.vm_today_generated || 'hold-nocard'}`;
    }
    return path.join(root, 'content', 'media', 'vm', `${name}.mp3`);
  }

  function audioFor(id) {
    return fs.existsSync(vmFile(id)) ? `/media/vm/${id}.mp3` : null;
  }

  function voicemailReleased(id) {
    if (id === 'vm-today') return !!state.flags.vm_today_generated;
    if (id === 'vm-final') return !!state.flags.case_forwarded;
    return state.requests.some((r) => r.status === 'fulfilled' && r.items.includes(id));
  }

  // The recording's segments, chosen from the save (creator-docs/cinematic.md §8).
  function filmPlaylist(ctx) {
    const f = state.flags;
    const L = portal.filmLayers(ctx);
    const seg = (name, layer) => ({ mp4: `/survey/film/seg/${name}.mp4`, vtt: `/survey/film/seg/${name}.vtt`, ...(layer ? { layer } : {}) });
    const list = [seg('core-1'), seg('sys-vote', L.vote)];
    if (L.o1.count > 0) list.push(seg('sys-o1', L.o1));
    if (f.o2_reported) list.push(seg('sys-o2', L.o2));
    list.push(seg('sys-c2', L.c2), seg('core-2'));
    if (f.o2_reported) list.push(seg('o2-board'));
    list.push(seg('core-3'), seg(`porch-${f.vote_1418 === 'vacant' ? 'vacant' : 'hold'}${f.o2_reported ? '-board' : ''}`));
    return list;
  }

  function hostOk(req) {
    const host = String(req.headers.host || '');
    return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
  }

  function crossSite(req) {
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && !['same-origin', 'none'].includes(sfs)) return true;
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      try {
        const o = new URL(origin);
        if (!/^(127\.0\.0\.1|localhost)$/i.test(o.hostname) || o.host.toLowerCase() !== String(req.headers.host).toLowerCase()) return true;
      } catch { return true; }
    }
    return false;
  }

  async function route(req, res) {
    const now = clock();
    const url = new URL(req.url, 'http://127.0.0.1');
    let p;
    try { p = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/'; } catch { p = null; }
    const q = Object.fromEntries(url.searchParams);
    const method = req.method;

    S.advance(state, now, opts);
    const ctx = makeCtx({ root, state, now, world });
    ctx.audioFor = audioFor;
    const notFound = () => send(res, 404, site.notFound());
    if (p === null) return notFound();
    const out = (htmlStr) => (htmlStr ? send(res, 200, htmlStr) : notFound());

    // ---------------------------------------------------------- control
    if (p === '/__alive' && stopToken && q.token === stopToken) return send(res, 200, 'ok', 'text/plain; charset=utf-8');
    if (p === '/__stop' && method === 'POST' && stopToken && req.headers['x-stop-token'] === stopToken) {
      send(res, 200, 'stopping', 'text/plain; charset=utf-8');
      if (onStop) setImmediate(onStop);
      return undefined;
    }

    // ---------------------------------------------------------- static
    // The simulated desktop (D-023) exists only before the player enters the ARG.
    const desktopGone = !!(state.flags.desktop_left || state.flags.registered);
    if (p.startsWith('/static/desktop/') && desktopGone) return notFound();
    if (p === '/desktop' || p === '/desktop/') {
      if (desktopGone) return redirect(res, '/survey');
      if (sendFile(req, res, path.join(root, 'public', 'desktop', 'index.html'))) return undefined;
      return notFound();
    }
    if (p === '/desktop/exit') {
      if (!state.flags.desktop_left) { S.leaveDesktop(state, now); }
      return redirect(res, '/survey');
    }
    if (p === '/api/desktop') {
      if (desktopGone) return send(res, 410, '{}', MIME['.json']);
      if (method === 'POST') {
        if (crossSite(req)) return send(res, 403, '{}', MIME['.json']);
        let obj;
        try { obj = JSON.parse(await readBody(req)); } catch { return send(res, 400, '{}', MIME['.json']); }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return send(res, 400, '{}', MIME['.json']);
        state.desktop = obj;
        return send(res, 200, '{"ok":true}', MIME['.json']);
      }
      return send(res, 200, JSON.stringify(state.desktop || {}), MIME['.json']);
    }
    // Play statistics (O5): active-time pulses, client-seen discoveries, the end screen.
    if (p === '/api/active' || p === '/api/found') {
      if (method !== 'POST') return send(res, 405, '{}', MIME['.json']);
      if (crossSite(req)) return send(res, 403, '{}', MIME['.json']);
      if (p === '/api/active') S.addActive(state, now, q.film === '1');
      else S.markFound(state, now, String(q.k || ''));
      return send(res, 200, '{"ok":true}', MIME['.json']);
    }
    if (p === '/end') {
      if (!state.flags.film_watched) return redirect(res, '/start');
      return send(res, 200, String(endPage(S.playStats(state))));
    }
    if (p.startsWith('/static/')) {
      const f = inside(path.join(root, 'public'), p.slice(8));
      if (f && sendFile(req, res, f)) return undefined;
      return notFound();
    }
    if (p.startsWith('/media/photo/')) {
      const name = p.slice(13);
      if (!/^[a-z0-9-]+\.(jpg|png)$/.test(name)) return notFound();
      if (!name.startsWith('example') && !state.flags.registered) return notFound();
      if (sendFile(req, res, path.join(root, 'content', 'media', 'photos', name))) return undefined;
      return notFound();
    }
    if (p.startsWith('/media/vm/')) {
      const m = /^\/media\/vm\/(vm-[a-z0-9]+)\.mp3$/.exec(p);
      if (m && voicemailReleased(m[1]) && sendFile(req, res, vmFile(m[1]))) return undefined;
      return notFound();
    }
    if (p.startsWith('/survey/film/') && method !== 'POST') {
      if (!state.flags.film_unlocked) return notFound();
      if (p === '/survey/film/playlist.json') return send(res, 200, JSON.stringify(filmPlaylist(ctx)), MIME['.json']);
      const m = /^\/survey\/film\/seg\/([a-z0-9-]+\.(mp4|vtt))$/.exec(p);
      if (m && sendFile(req, res, path.join(root, 'content', 'film', m[1]))) return undefined;
      return notFound();
    }
    if (p === '/api/pulse') {
      return send(res, 200, JSON.stringify({
        unread: portal.unreadCount(state, now),
        mood: S.soundMood(state),
        waiting: S.meganPending(state) || state.requests.some((r) => r.status === 'received'),
        v: `${state.messages.filter((m) => m.at <= now).length}.${state.requests.filter((r) => r.status !== 'received').length}.${Object.keys(state.flags).length}`,
      }), MIME['.json']);
    }

    // ------------------------------------------------------------ POST
    if (method === 'POST') {
      if (crossSite(req)) return send(res, 403, site.notFound());
      let form;
      try { form = parseForm(await readBody(req)); } catch { return send(res, 413, site.serverTrouble()); }
      const back = (to, r, okCode) => redirect(res, r.ok ? (okCode ? `${to}${to.includes('?') ? '&' : '?'}ok=${okCode}` : to) : `${to}${to.includes('?') ? '&' : '?'}e=${r.error}`);
      let r;
      switch (p) {
        case '/survey/register':
          r = form.agree === 'yes' ? S.register(state, now, form.name)
            : { ok: false, error: String(form.name ?? '').trim() ? 'agree_required' : 'name_required' };
          return back('/survey', r);
        case '/survey/batch/1':
        case '/survey/batch/2': {
          const n = Number(p.slice(-1));
          r = S.submitBatch(state, now, n, batchRatings(form, n), opts);
          return r.ok ? redirect(res, '/survey?ok=batch') : redirect(res, `/survey/batch/${n}?e=${r.error}`);
        }
        case '/survey/screening/join':
          r = S.joinScreening(state, now);
          return redirect(res, r.ok ? '/survey/screening' : '/survey');
        case '/survey/screening/close':
          r = S.closeDuplicate(state, now, form.item);
          return back('/survey/screening', r, 'closed');
        case '/survey/parcel/1418-dunham/hazard':
          r = S.reportHazard(state, now);
          return back('/survey/parcel/1418-dunham', r, 'hazard');
        case '/survey/case/4471/recommend':
          r = S.recommend(state, now, form, opts);
          return back('/survey/case/4471', r);
        case '/survey/case/4471/reply':
          r = S.reply(state, now, { text: form.text, attach: form.attach }, ctx, opts);
          return back('/survey/case/4471', r);
        case '/survey/verify/1418/cite':
          r = S.cite(state, now, { text: form.citation }, ctx, opts);
          return back('/survey/verify/1418', r);
        case '/survey/verify/1418':
          r = S.requestVerification(state, now, { note: form.note }, opts);
          return back('/survey/verify/1418', r);
        case '/survey/film/ended':
          r = S.filmEnded(state, now, opts);
          return send(res, r.ok ? 200 : 404, JSON.stringify({ ok: r.ok }), MIME['.json']);
        case '/records': {
          r = S.recordsRequest(state, now, form, ctx, opts);
          if (r.ok) return redirect(res, `/records/requests/${r.id}`);
          return send(res, 200, site.recordsForm(ctx, r.error, form));
        }
        case '/preferences/reset':
          if (form.sure !== 'yes') return redirect(res, '/preferences/reset');
          state = store.reset(now);
          lastWritten = JSON.stringify(state);
          return redirect(res, form.to === 'start' ? '/start' : '/preferences?done=1');
        default:
          return notFound();
      }
    }

    if (method !== 'GET' && method !== 'HEAD') return send(res, 405, site.notFound());

    // ------------------------------------------------------------- GET
    let m;
    if (!/^\/(static|media|api)\//.test(p)) S.markSeen(state, p);
    if (p === '/') return out(site.markdownPage(ctx, 'home', '/'));
    // The launcher opens /start: the volunteer invitation for a new player, the portal after sign-up.
    if (p === '/start') return redirect(res, state.flags.registered ? '/survey' : state.flags.desktop_left ? '/mail/survey-invite' : '/desktop');
    if (p === '/mail/survey-invite') return out(site.markdownPage(ctx, 'mail-survey-invite', ''));
    if (p === '/property-search') return out(site.propertySearch(ctx, q.q));
    if ((m = /^\/property\/([\d-]+)$/.exec(p))) return out(site.propertyPage(ctx, m[1]));
    if ((m = /^\/property\/([\d-]+)\/deed$/.exec(p))) return out(site.deedPage(ctx, m[1]));
    if (p === '/demolition') return out(site.demolitionSchedule(ctx));
    if (p === '/demolition/archive') return out(site.archiveList(ctx, q.street, q.q));
    if ((m = /^\/demolition\/archive\/([a-z0-9-]+)$/.exec(p))) return out(site.packetPage(ctx, m[1]));
    if (p === '/demolition/map/ta4') return out(site.blockMap(ctx));
    if (p === '/records') return out(site.recordsForm(ctx));
    if (p === '/records/retention') return out(site.retentionPage(ctx));
    if (p === '/records/requests') return out(site.requestsList(ctx));
    if ((m = /^\/records\/requests\/(\d+)$/.exec(p))) return out(site.requestPage(ctx, m[1]));
    if (p === '/preferences') return out(site.preferencesPage(ctx, q.done ? 'done' : ''));
    if (p === '/preferences/reset') return out(site.preferencesPage(ctx, 'confirm'));

    if (p === '/survey') return out(portal.surveyHome(ctx, q));
    if (p === '/survey/guide') return out(portal.guidePage(ctx));
    if ((m = /^\/survey\/batch\/(\d)$/.exec(p))) return out(portal.batchPage(ctx, Number(m[1]), q));
    if ((m = /^\/survey\/parcel\/([a-z0-9-]+)$/.exec(p))) return out(portal.parcelPortal(ctx, m[1], q));
    if (p === '/survey/parcel/1418-dunham/report') return out(portal.reportPage(ctx));
    if ((m = /^\/survey\/photo\/([a-z0-9-]+)$/.exec(p))) return out(portal.photoPage(ctx, m[1]));
    if (p === '/survey/messages' && state.flags.registered) return out(portal.messagesPage(ctx));
    if ((m = /^\/survey\/messages\/(m\d+)$/.exec(p))) return out(portal.messagePage(ctx, m[1]));
    if (p === '/survey/screening') return out(portal.screeningPage(ctx, q));
    if (p === '/survey/case/4471') return out(portal.casePage(ctx, q));
    if ((m = /^\/survey\/case\/4471\/item\/([a-z0-9-]+)$/.exec(p))) return out(portal.caseItemPage(ctx, m[1]));
    if ((m = /^\/survey\/case\/4471\/call\/(vm-[a-z]+)$/.exec(p))) return out(portal.callPage(ctx, m[1]));
    if (p === '/survey/verify/1418') return out(portal.verifyPage(ctx, q));
    if (p === '/survey/help') return out(portal.helpPage(ctx, q.q));
    if ((m = /^\/survey\/help\/([a-z0-9-]+)$/.exec(p))) return out(portal.helpArticle(ctx, m[1]));

    // Content pages: /slug, /programs/slug, /news/slug.
    if ((m = /^\/(programs|news|board)\/([a-z0-9-]+)$/.exec(p))) return out(site.markdownPage(ctx, `${m[1]}-${m[2]}`, `/${m[1]}`));
    if ((m = /^\/([a-z0-9-]+)$/.exec(p)) && m[1] !== 'home' && !m[1].startsWith('programs-') && !m[1].startsWith('news-') && !m[1].startsWith('board-')) {
      return out(site.markdownPage(ctx, m[1], `/${m[1]}`));
    }
    return notFound();
  }

  async function handler(req, res) {
    if (!hostOk(req)) {
      res.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Misdirected request');
      return;
    }
    try {
      state.playlog.enabled = fs.existsSync(playlogFlag);
      await route(req, res);
    } catch (e) {
      console.error('[server]', e && e.stack ? e.stack : e);
      if (!res.headersSent) send(res, 500, site.serverTrouble());
      else res.destroy();
    } finally {
      try {
        flushPlaylog();
        persist();
      } catch (e) {
        console.error('[save]', e && e.message);
      }
    }
  }

  return {
    handler,
    getState: () => state,
    loadEvent: loaded.event,
    persist,
  };
}
