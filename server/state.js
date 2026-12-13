// Progression engine: flags, actions, timed developments.
// Single authoritative description: creator-docs/progression.md §4-§6 and
// creator-docs/architecture.md. Everything here is pure state manipulation;
// time comes in as `now` (ms) so tests can simulate any clock.
//
// Timed developments are queued in `state.pending` with an absolute due time.
// advance(state, now) applies everything due, in order, each at its own due
// time (follow-ups are scheduled relative to that time, not to `now`), so the
// world moves correctly while the browser is closed or the server is stopped.

import { fromDate, iso, noticeDate, addDays } from './dates.js';
import { checkPhone, classifyDeed, classifyIdentity, classifyCitation, subjectIs1418 } from './answers.js';

export const SAVE_VERSION = 1;
const SEC = 1000;
const MIN = 60 * SEC;

function localMs(c, h, m) { return new Date(c.y, c.m - 1, c.d, h, m, 0).getTime(); }

export function newState(now) {
  const t0 = fromDate(new Date(now));
  const N = noticeDate(t0);
  return {
    version: SAVE_VERSION,
    t0: iso(t0),
    t0_ts: now,
    seq: 0,
    flags: {},
    times: {},
    opened: {},
    batches: {},
    o1: {},
    requests: [],
    messages: [],
    outbox: [],
    // Front-desk call log for 1418 (progression.md §3 P1, §10).
    calls: [
      { id: 'vm-1', at: localMs(addDays(N, 3), 10, 12), code: 'VM', note: 'no msg / no callback #', rec: true },
      { id: 'vm-2', at: localMs(addDays(N, 6), 14, 40), code: 'HU', note: 'caller hung up', rec: true },
    ],
    pending: [],
    attempts: {},
    notices: [],
    playlog: { enabled: false, events: [] },
  };
}

// ----------------------------------------------------------------- helpers

function nextId(state, prefix) {
  state.seq += 1;
  return `${prefix}${state.seq}`;
}

function setFlag(state, name, value, at) {
  if (state.flags[name] !== undefined) return false;
  state.flags[name] = value === undefined ? true : value;
  state.times[name] = at;
  logEvent(state, at, `flag:${name}`);
  return true;
}

export function logEvent(state, at, what) {
  if (state.playlog && state.playlog.enabled) state.playlog.events.push({ at, what });
}

function schedule(state, at, type, data = {}, megan = false) {
  state.pending.push({ at, type, data, megan });
  state.pending.sort((a, b) => a.at - b.at);
}

function deliver(state, at, key, extra = {}) {
  const msg = { id: nextId(state, 'm'), key, at, read: false, ...extra };
  state.messages.push(msg);
  logEvent(state, at, `message:${key}`);
  return msg;
}

// Site sound bed (D-021): follows the story's rhythm, with calm stretches kept calm (ARG_SPEC §2).
// The player follows the link in the forwarded invitation: the desktop is left behind (D-023).
export function leaveDesktop(state, now) {
  setFlag(state, 'desktop_left', true, now);
}

export function soundMood(state) {
  const f = state.flags;
  if (f.film_watched || f.film_unlocked) return 'calm';
  if (f.p3_solved || f.c2_requested) return 'dread';
  if (f.obj2_shown && !f.batch2_submitted) return 'calm';
  if (f.skiptrace_ordered && !f.obj2_shown) return 'calm';
  if (f.screening_enabled) return 'uneasy';
  return 'calm';
}

export function meganPending(state) {
  return state.pending.some((p) => p.megan);
}

function replyDelay(opts) {
  const r = opts.rng ? opts.rng() : Math.random();
  return Math.round((30 + 30 * r) * SEC * (opts.timeScale ?? 1));
}

function scaled(ms, opts) { return Math.round(ms * (opts.timeScale ?? 1)); }

// ------------------------------------------------------------- stage logic

// Which part of the TKT 4471 conversation is open.
export function caseStage(state) {
  const f = state.flags;
  if (f.c2_requested) return 'done';
  if (f.p4_citation) return 'request';
  if (f.p3_solved) return 'cite';
  if (f.obj2_shown) return 'obj2';
  if (f.p2_solved) return 'wait_skiptrace';
  if (f.p1_solved) return 'obj1';
  return 'recommend';
}

export function verificationEnabled(state) { return !!state.flags.p3_solved; }

// Ids of records the player has opened that can be attached to a reply.
export const ATTACHABLE = new Set([
  'deed-1971', 'skiptrace', 'letter-1', 'letter-2', 'letter-3', 'heir-notice', 'lisa-email',
  'news-dunham-1990', 'photo-1418-original', 'calllog-4471', 'receipt-1974', 'id-copy', 'ticket-note',
  'packet-1402', 'packet-1406', 'packet-1409', 'packet-1410', 'packet-1414', 'packet-1421',
  'packet-1426', 'packet-1429', 'packet-1433', 'packet-1437', 'blockmap-ta4', 'inherited-faq',
]);

export function attachableOpened(state) {
  const ids = Object.keys(state.opened).filter((id) => ATTACHABLE.has(id) || id.startsWith('rr-'));
  return ids.sort((a, b) => state.opened[a] - state.opened[b]);
}

// Records request ids whose fulfilled set contains the first voicemail (the number).
function requestContainsNumber(state, id) {
  const r = state.requests.find((x) => `rr-${x.id}` === id);
  return !!(r && r.status === 'fulfilled' && r.items.includes('vm-1'));
}

// ------------------------------------------------------------------ advance

export function advance(state, now, opts = {}) {
  let changed = false;
  let guard = 0;
  while (state.pending.length && state.pending[0].at <= now && guard < 500) {
    guard += 1;
    const item = state.pending.shift();
    applyDue(state, item, opts);
    changed = true;
  }
  // Calendar-driven post-ending developments are computed at render time from t0.
  return changed;
}

function applyDue(state, item, opts) {
  const at = item.at;
  const d = item.data;
  switch (item.type) {
    case 'megan': {
      deliver(state, at, d.key, { attach: d.attach || [], vars: d.vars || {} });
      for (const f of d.flags || []) setFlag(state, f, true, at);
      if (d.key === 'p2_accept') {
        setFlag(state, 'skiptrace_ordered', true, at);
        schedule(state, at + scaled(3 * MIN, opts), 'skiptrace', {}, true);
      }
      if (d.key === 'p4_accept') setFlag(state, 'p4_citation', d.citation, at);
      break;
    }
    case 'skiptrace': {
      deliver(state, at, 'obj2', { attach: ['skiptrace'] });
      setFlag(state, 'obj2_shown', true, at);
      schedule(state, at + scaled(8 * MIN, opts), 'vm_today', {});
      break;
    }
    case 'vm_today': {
      if (state.flags.vm_today_generated) break;
      const vote = state.flags.vote_1418 === 'vacant' ? 'vacant' : 'hold';
      const card = Object.values(state.o1).some(Boolean) ? 'card' : 'nocard';
      setFlag(state, 'vm_today_generated', `${vote}-${card}`, at);
      const callAt = at - scaled(5 * MIN, opts);
      state.calls.push({ id: 'vm-today', at: callAt, code: 'VM', note: 'fwd M.K.', rec: true });
      deliver(state, at, 'fwd_vm_today', { attach: ['vm-today'] });
      break;
    }
    case 'request_done': {
      const r = state.requests.find((x) => x.id === d.id);
      if (r && r.status === 'received') fulfil(state, r, at);
      break;
    }
    case 'w5_route':
      setFlag(state, 'c2_scheduled', true, at);
      break;
    case 'w5_filed':
      setFlag(state, 'c2_filed', true, at);
      break;
    case 'w5_vm': {
      setFlag(state, 'vm_final_available', true, at);
      // Logged at the time the inspector left the property.
      state.calls.push({ id: 'vm-final', at: at - scaled(40 * SEC, opts), code: 'VM', note: 'no msg / no callback #', rec: true });
      break;
    }
    case 'w5_megan':
      deliver(state, at, 'w5_megan');
      setFlag(state, 'case_forwarded', true, at);
      break;
    case 'post_newsletter':
      deliver(state, at, 'post_newsletter');
      break;
    default:
      break;
  }
}

// Records Center fulfilment (W2). Content depends on series, subject, range.
export const SERIES = {
  phone: 'Telephone messages (front desk)',
  correspondence: 'Correspondence, general',
  inspections: 'Field inspection reports',
  board: 'Board meeting recordings',
  utility: 'Utility coordination orders',
  postdemo: 'Correspondence, post-demolition',
  notebooks: 'Field inspection notebooks',
  photos: 'Survey photographs',
};

function fulfil(state, r, at) {
  r.items = [];
  r.done_at = at;
  if (r.series === 'phone' && r.is1418) {
    const inRange = (ms) => ms >= r.from_ts && ms < r.to_ts + 86400000;
    for (const call of state.calls) {
      if (call.rec && inRange(call.at)) r.items.push(call.id);
    }
  }
  r.status = r.items.length ? 'fulfilled' : 'none';
  logEvent(state, at, `records:${r.status}`);
}

// ------------------------------------------------------------------ actions
// Each returns { ok: true } or { ok: false, error: 'code' }. All idempotent.

export function register(state, now, name) {
  const clean = String(name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
  if (!clean) return { ok: false, error: 'name_required' };
  if (state.flags.registered) return { ok: true };
  setFlag(state, 'registered', true, now);
  state.flags.volunteer_name = clean;
  return { ok: true };
}

export function markOpened(state, now, id) {
  if (!state.opened[id]) {
    state.opened[id] = now;
    logEvent(state, now, `open:${id}`);
  }
  // Film unlock: the report has been filed and the player has looked at the
  // parcel, the case or Megan's last message after it.
  if (state.flags.c2_filed && state.flags.case_forwarded && !state.flags.film_unlocked
    && ['portal-parcel-1418', 'case-4471', 'msg-w5_megan'].includes(id)) {
    setFlag(state, 'film_unlocked', true, now);
  }
}

export const BATCH_PARCELS = {
  1: ['1418-dunham', '1507-kerr', '2214-halsey', '1610-mercer', '1903-linden', '2231-garfield'],
  2: ['1532-kerr', '2108-halsey', '1622-mercer', '1911-linden'],
};
const OCC = new Set(['occupied', 'vacant', 'cant_tell']);
const COND = new Set(['A', 'B', 'C', 'D', 'F', '']);
const HAZ = new Set(['trespass', 'fire', 'dumping']);

export function submitBatch(state, now, n, ratings, opts = {}) {
  const batch = Number(n);
  if (!BATCH_PARCELS[batch]) return { ok: false, error: 'no_batch' };
  if (!state.flags.registered) return { ok: false, error: 'not_registered' };
  if (batch === 2 && !state.flags.obj2_shown) return { ok: false, error: 'not_available' };
  if (state.batches[batch]) return { ok: true, already: true };
  const clean = {};
  for (const p of BATCH_PARCELS[batch]) {
    const r = ratings?.[p] || {};
    if (!OCC.has(r.occ)) return { ok: false, error: 'occupancy_required', parcel: p };
    clean[p] = {
      occ: r.occ,
      cond: COND.has(r.cond) ? r.cond : '',
      hazards: (Array.isArray(r.hazards) ? r.hazards : []).filter((h) => HAZ.has(h)),
    };
  }
  state.batches[batch] = { at: now, ratings: clean };
  if (batch === 1) {
    setFlag(state, 'batch1_submitted', true, now);
    setFlag(state, 'vote_1418', clean['1418-dunham'].occ, now);
    if (clean['1418-dunham'].hazards.includes('trespass')) setFlag(state, 'o2_reported', true, now);
    deliver(state, now, 'newsletter', { dated: 'newsletter' });
    deliver(state, now, 'welcome');
  } else {
    setFlag(state, 'batch2_submitted', true, now);
    const vm = state.pending.find((p) => p.type === 'vm_today');
    if (vm && vm.at > now) {
      vm.at = now + scaled(20 * SEC, opts);
      state.pending.sort((a, b) => a.at - b.at);
    }
  }
  return { ok: true };
}

export function reportHazard(state, now) {
  if (!state.flags.batch1_submitted) return { ok: false, error: 'not_available' };
  setFlag(state, 'o2_reported', true, now);
  return { ok: true };
}

export function joinScreening(state, now) {
  if (!state.flags.batch1_submitted) return { ok: false, error: 'not_available' };
  setFlag(state, 'screening_enabled', true, now);
  return { ok: true };
}

export function closeDuplicate(state, now, letter) {
  if (!state.flags.screening_enabled) return { ok: false, error: 'not_available' };
  if (!['letter2', 'letter3'].includes(letter)) return { ok: false, error: 'no_item' };
  if (state.flags.c2_requested) return { ok: false, error: 'not_available' };
  if (!state.o1[letter]) {
    state.o1[letter] = now;
    state.flags.o1_closed = Object.values(state.o1).filter(Boolean).length;
    state.times.o1_closed = now;
    logEvent(state, now, `o1:${letter}`);
  }
  return { ok: true };
}

function outbox(state, now, kind, fields) {
  state.outbox.push({ id: nextId(state, 'o'), kind, at: now, ...fields });
}

const RECS = new Set(['owner_occupant', 'not_owner', 'heir', 'staff_review']);

export function recommend(state, now, { rec, phone, source }, opts = {}) {
  if (!state.flags.screening_enabled) return { ok: false, error: 'not_available' };
  if (!RECS.has(rec)) return { ok: false, error: 'rec_required' };
  if (caseStage(state) !== 'recommend') return { ok: false, error: 'not_available' };
  if (meganPending(state)) return { ok: false, error: 'pending' };
  const at = now + replyDelay(opts);
  if (rec !== 'owner_occupant') {
    outbox(state, now, 'recommend', { rec });
    schedule(state, at, 'megan', { key: `rec_${rec}` }, true);
    return { ok: true };
  }
  const p = checkPhone(phone);
  if (p === 'missing') return { ok: false, error: 'phone_required' };
  if (!source) return { ok: false, error: 'source_required' };
  if (!state.opened[source]) return { ok: false, error: 'source_required' };
  outbox(state, now, 'recommend', { rec, phone: String(phone).slice(0, 30), source });
  if (p === 'wrong') {
    state.attempts.wrong_number = (state.attempts.wrong_number || 0) + 1;
    const key = state.attempts.wrong_number % 2 === 1 ? 'p1_wrong_a' : 'p1_wrong_b';
    schedule(state, at, 'megan', { key }, true);
    return { ok: true };
  }
  const valid = source === 'news-dunham-1990' || requestContainsNumber(state, source);
  if (!valid) {
    schedule(state, at, 'megan', { key: 'p1_nosource' }, true);
    return { ok: true };
  }
  schedule(state, at, 'megan', { key: 'p1_accept', flags: ['p1_solved'] }, true);
  return { ok: true };
}

export function reply(state, now, { text, attach }, ctx = {}, opts = {}) {
  const stage = caseStage(state);
  if (!['obj1', 'obj2'].includes(stage)) return { ok: false, error: 'not_available' };
  if (meganPending(state)) return { ok: false, error: 'pending' };
  const attachments = (Array.isArray(attach) ? attach : [attach]).filter((a) => a && state.opened[a]
    && (ATTACHABLE.has(a) || a.startsWith('rr-')));
  const body = String(text ?? '').slice(0, 2000);
  if (!body.trim() && !attachments.length) return { ok: false, error: 'empty' };
  outbox(state, now, 'reply', { text: body, attach: attachments });
  const at = now + replyDelay(opts);
  if (stage === 'obj1') {
    const r = classifyDeed(body, attachments);
    if (r === 'accept') schedule(state, at, 'megan', { key: 'p2_accept', flags: ['p2_solved'] }, true);
    else schedule(state, at, 'megan', { key: `p2_${r}` }, true);
  } else {
    const r = classifyIdentity(body, attachments, ctx.fi1421 || '');
    if (r === 'accept') schedule(state, at, 'megan', { key: 'p3_accept', flags: ['p3_solved'] }, true);
    else schedule(state, at, 'megan', { key: `p3_${r}` }, true);
  }
  return { ok: true };
}

export function cite(state, now, { text }, ctx, opts = {}) {
  if (caseStage(state) !== 'cite') return { ok: false, error: 'not_available' };
  if (meganPending(state)) return { ok: false, error: 'pending' };
  const r = classifyCitation(text, ctx.fiTable, ctx.other);
  if (r.result === 'missing') return { ok: false, error: 'citation_required' };
  outbox(state, now, 'cite', { text: String(text).slice(0, 60) });
  state.attempts.cites = (state.attempts.cites || 0) + 1;
  const at = now + replyDelay(opts);
  if (r.result === 'accept') {
    schedule(state, at, 'megan', { key: 'p4_accept', citation: r.fi.number }, true);
  } else if (r.result === 'other_fi') {
    schedule(state, at, 'megan', { key: 'p4_other_fi', vars: { address: r.fi.address } }, true);
  } else {
    schedule(state, at, 'megan', { key: `p4_${r.result}` }, true);
  }
  if (r.result !== 'accept') {
    // Gentle hints after repeated misses: where Dale's notes on 1418 would be.
    state.attempts.citeMisses = (state.attempts.citeMisses || 0) + 1;
    const n = state.attempts.citeMisses;
    if (n === 2 || n === 4) schedule(state, at + 2000, 'megan', { key: n === 2 ? 'p4_nudge1' : 'p4_nudge2' }, true);
  }
  return { ok: true };
}

export function requestVerification(state, now, { note }, opts = {}) {
  if (caseStage(state) === 'done') return { ok: true, already: true };
  if (caseStage(state) !== 'request') return { ok: false, error: 'not_available' };
  const clean = String(note ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 300);
  setFlag(state, 'c2_requested', true, now);
  state.flags.c2_note = clean;
  schedule(state, now + scaled(1 * MIN, opts), 'w5_route');
  schedule(state, now + scaled(4 * MIN, opts), 'w5_filed');
  schedule(state, now + scaled(5 * MIN, opts), 'w5_vm');
  schedule(state, now + scaled(6 * MIN, opts), 'w5_megan');
  return { ok: true };
}

export function recordsRequest(state, now, { series, subject, from, to }, ctx, opts = {}) {
  if (!SERIES[series]) return { ok: false, error: 'series_required' };
  const subj = String(subject ?? '').trim().slice(0, 80);
  if (!subj) return { ok: false, error: 'subject_required' };
  const f = ctx.parseDate(from);
  const t = ctx.parseDate(to);
  if (!f || !t) return { ok: false, error: 'dates_required' };
  if (t.ms < f.ms) return { ok: false, error: 'dates_order' };
  const days = Math.round((t.ms - f.ms) / 86400000);
  if (series === 'phone' && days > 60) return { ok: false, error: 'range_too_long' };
  if (state.requests.filter((r) => r.status === 'received').length >= 3) return { ok: false, error: 'too_many_open' };
  // Repeat of an identical open request: same reply, no new request.
  const dup = state.requests.find((r) => r.status === 'received' && r.series === series
    && r.subject === subj && r.from === f.iso && r.to === t.iso);
  if (dup) return { ok: true, id: dup.id };
  state.seq += 1;
  const id = String(2000 + state.seq);
  const r = {
    id, series, subject: subj, from: f.iso, to: t.iso, from_ts: f.ms, to_ts: t.ms,
    at: now, status: 'received', items: [], is1418: subjectIs1418(subj, ctx.parcel1418),
  };
  state.requests.push(r);
  const delay = Math.round((45 + 45 * (opts.rng ? opts.rng() : Math.random())) * SEC * (opts.timeScale ?? 1));
  schedule(state, now + delay, 'request_done', { id });
  logEvent(state, now, `records:request:${series}`);
  return { ok: true, id };
}

export function markRead(state, id) {
  const m = state.messages.find((x) => x.id === id);
  if (m) m.read = true;
}

export function filmEnded(state, now, opts = {}) {
  if (!state.flags.film_unlocked) return { ok: false, error: 'not_available' };
  if (setFlag(state, 'film_watched', true, now)) {
    schedule(state, now + scaled(2 * MIN, opts), 'post_newsletter');
  }
  return { ok: true };
}

export function setPlaylog(state, enabled) {
  state.playlog.enabled = !!enabled;
}

// ---------------------------------------------------------- play statistics (O5, D-024)
// Active time is credited from page pulses (input in the last 60 s, tab visible, or the film playing),
// at most one 15-second credit every 12 seconds, to the story section the player is in.
export const STAT_SECTIONS = [
  ['desktop', 'Carol’s computer'],
  ['join', 'Joining the survey'],
  ['batch', 'The first batch'],
  ['screening', 'Dispute screening'],
  ['obj1', 'The first objection'],
  ['records', 'Waiting on the records'],
  ['obj2', 'The second objection'],
  ['case', 'Making the case'],
  ['request', 'The request'],
  ['after', 'What happened next'],
  ['film', 'The film'],
  ['epilogue', 'Afterwards'],
];
const ACTIVE_STEP = 15000;

function stats(state) {
  if (!state.stats || typeof state.stats !== 'object') state.stats = {};
  const s = state.stats;
  if (!s.time || typeof s.time !== 'object') s.time = {};
  if (!s.seen || typeof s.seen !== 'object') s.seen = {};
  if (!s.found || typeof s.found !== 'object') s.found = {};
  return s;
}

export function statSection(state) {
  const f = state.flags;
  if (f.film_watched) return 'epilogue';
  if (f.c2_requested) return 'after';
  if (f.p4_citation) return 'request';
  if (f.p3_solved) return 'case';
  if (f.obj2_shown) return 'obj2';
  if (f.p2_solved) return 'records';
  if (f.p1_solved) return 'obj1';
  if (f.screening_enabled) return 'screening';
  if (f.batch1_submitted) return 'batch';
  return 'join';
}

export function addActive(state, now, film = false) {
  const s = stats(state);
  if (s.last && now - s.last < 12000 && now >= s.last) return false;
  s.last = now;
  const key = film && state.flags.film_unlocked && !state.flags.film_watched ? 'film' : statSection(state);
  s.time[key] = (s.time[key] || 0) + ACTIVE_STEP;
  return true;
}

export function markSeen(state, path) {
  const s = stats(state);
  if (!s.seen[path] && Object.keys(s.seen).length < 400) s.seen[path] = 1;
}

const FOUND_BY_CLIENT = new Set(['doorway']);
export function markFound(state, now, key) {
  if (!FOUND_BY_CLIENT.has(key)) return false;
  const s = stats(state);
  if (!s.found[key]) s.found[key] = now;
  return true;
}

// Optional discoveries (progression.md §8), as the end screen lists them.
export function discoveries(state) {
  const s = stats(state);
  const seen = (re) => Object.keys(s.seen).some((p) => re.test(p));
  const req = (series) => state.requests.some((r) => r.series === series && r.status !== 'received' && state.opened[`rr-${r.id}`]);
  return [
    ['The face in the doorway', !!s.found.doorway],
    ['The 1966 relocation ledger', seen(/^\/history$/)],
    ['A carrier’s warning in the board minutes', seen(/^\/board\/minutes-(2014|2019)$/)],
    ['Her voice on a board recording', req('board')],
    ['A son’s letter after a demolition', req('postdemo')],
    ['The crew’s utility notes', req('utility')],
    ['An inspector’s notebook', req('notebooks')],
    ['Unclaimed personal property', seen(/^\/unclaimed-property$/)],
    ['The other packets on Dunham Street', Object.keys(state.opened || {}).filter((k) => k.startsWith('packet-')).length >= 5],
  ];
}

export function playStats(state) {
  const s = stats(state);
  const desktopSec = Math.min(Math.max(Number(state.desktop?.active) || 0, 0), 6 * 3600); // client-reported: capped
  const time = STAT_SECTIONS.map(([k, label]) => [label, k === 'desktop' ? desktopSec * 1000 : (s.time[k] || 0)]);
  const total = time.reduce((a, [, ms]) => a + ms, 0);
  const attempts = (Number(state.attempts?.wrong_number) || 0) + (Number(state.attempts?.citeMisses) || 0);
  const ratings = Object.values(state.batches || {}).reduce((a, b) => a + Object.keys(b?.ratings || {}).length, 0);
  return {
    time, total,
    found: discoveries(state),
    started: state.t0_ts, finished: state.times?.film_watched || null,
    pages: Object.keys(s.seen).length,
    opened: Object.keys(state.opened || {}).length,
    sent: (state.outbox || []).length,
    requests: (state.requests || []).length,
    attempts, ratings,
    closed: Number(state.flags.o1_closed) || 0,
    hazard: !!state.flags.o2_reported,
  };
}
