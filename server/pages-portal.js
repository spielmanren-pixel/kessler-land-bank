// Volunteer portal pages (Parcel Condition Survey).

import { html, raw, portalPage, esc } from './render.js';
import { fmt, clockTime } from './dates.js';
import { normalize } from './answers.js';
import {
  BATCH_PARCELS, caseStage, meganPending, attachableOpened, markOpened, markRead, verificationEnabled,
} from './state.js';
import { voicemailBlock } from './pages-site.js';

const short = (ms) => {
  const t = new Date(ms);
  return fmt.short({ y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() });
};
const stamp = (ms) => `${short(ms)} ${clockTime(new Date(ms))}`;

export function unreadCount(state, now) {
  return state.messages.filter((m) => !m.read && m.at <= now).length;
}

function page(ctx, title, current, body) {
  return portalPage({ title, current, body, state: ctx.state, unread: unreadCount(ctx.state, ctx.now) });
}

const ERR = {
  name_required: 'Please enter a volunteer name.',
  agree_required: 'Please tick the box to agree before you start.',
  no_item: 'That item is no longer in the screening queue.',
  occupancy_required: 'Every parcel needs an occupancy rating before the batch can be submitted.',
  phone_required: 'We need to be able to reach them. Enter a callback number.',
  source_required: 'Tell us where the number came from.',
  rec_required: 'Choose a recommendation.',
  pending: 'The coordinator has your last message. Please wait for her reply.',
  empty: 'Write a reply or attach a record.',
  citation_required: 'Give the record number.',
  not_available: 'That action is not available right now.',
};
const errBox = (e) => (e ? html`<p class="error" role="alert">${ERR[e] || 'Please check the form.'}</p>` : '');

// ----------------------------------------------------------- registration

export function surveyHome(ctx, q) {
  const { state } = ctx;
  if (!state.flags.registered) {
    const body = html`<h1>Volunteer portal</h1>
${state.notices.includes('recovered') ? html`<p class="notice" role="status">We couldn't restore your previous session on this computer. Your survey data has been reset.</p>` : ''}
<p>Rate street photos of properties in our target areas, from home. Each batch takes about 20 minutes. Read the one-page <a href="/survey/guide">Rating guide</a> first.</p>
<h2>Sign up</h2>
${errBox(q.e)}
<form method="post" action="/survey/register" class="stack">
<label for="vname">Volunteer name <span class="hint">(shown to staff; first name and initial is fine)</span></label>
<input id="vname" name="name" maxlength="40" required autocomplete="nickname">
<label><input type="checkbox" name="agree" value="yes" required> I agree to rate photos honestly and to keep information in parcel notes confidential.</label>
<button type="submit">Start volunteering</button>
</form>`;
    return page(ctx, 'Volunteer portal', '/survey', body);
  }
  const f = state.flags;
  const b1 = state.batches[1];
  const statuses = b1 ? BATCH_PARCELS[1].map((k) => {
    const p = ctx.world.parcels[k];
    let st = 'Rated, awaiting other volunteers';
    if (k === '1418-dunham') st = parcelStatus1418(ctx);
    return html`<li><a href="/survey/parcel/${k}">${p.address}</a>: ${st}</li>`;
  }) : [];
  const body = html`<h1>Welcome, ${f.volunteer_name}</h1>
${q.ok === 'batch' ? html`<p class="success" role="status">Batch submitted. Thank you!</p>` : ''}
<section class="card"><h2>Batch 1 · Target Area 4</h2>
${b1 ? html`<p>Submitted ${stamp(b1.at)}.</p><ul>${statuses}</ul>` : html`<p>Six parcels, about 20 minutes.</p><p><a class="button" href="/survey/batch/1">Start batch 1</a></p>`}
</section>
${f.obj2_shown ? html`<section class="card"><h2>Batch 2 · Target Area 4</h2>${state.batches[2] ? html`<p>Submitted ${stamp(state.batches[2].at)}. Thank you!</p>` : html`<p>Four parcels.</p><p><a class="button" href="/survey/batch/2">Start batch 2</a></p>`}</section>` : ''}
${f.screening_enabled ? html`<section class="card"><h2>Dispute screening</h2><p><a href="/survey/screening">Open the screening queue</a></p></section>`
    : (f.batch1_submitted ? html`<section class="card"><h2>Dispute screening</h2><p>The coordinator is looking for screeners. See your <a href="/survey/messages">messages</a>.</p></section>` : '')}
<section class="card"><h2>Messages</h2><p><a href="/survey/messages">${unreadCount(state, ctx.now)} unread</a></p></section>`;
  return page(ctx, 'Dashboard', '/survey', body);
}

export function parcelStatus1418(ctx) {
  const f = ctx.state.flags;
  if (f.c2_filed) return 'Vacant – verified';
  if (f.c2_scheduled) return 'Scheduled: added to the East End route (D. Overholt)';
  if (f.c2_requested) return 'Verification requested';
  if (f.vote_1418 === 'vacant') return 'Vacant (survey)';
  if (f.batch1_submitted) return 'Under review (dispute hold)';
  return 'Pending: 2 of 3 ratings';
}

export function guidePage(ctx) {
  const body = html`<h1>Rating guide</h1>
<p>One page. Please read it before your first batch.</p>
<h2>1. Occupancy</h2>
<ul><li><strong>Occupied</strong>: clear signs someone lives there (curtains, kept yard, a car, things in use on the porch).</li>
<li><strong>Likely vacant</strong>: boarded or broken windows, overgrowth, notices on the door, no signs of use.</li>
<li><strong>Can't tell</strong>: the photo doesn't show enough. That's a real answer.</li></ul>
<h2>2. Condition (A–F)</h2>
<p>A sound · B minor wear · C repairs needed · D major defects · F unsafe or fire damaged. Optional if unclear.</p>
<h2>3. Hazards</h2>
<p>Tick <em>Open to trespass</em>, <em>Fire damage</em> or <em>Dumping</em> only if you can see it.</p>
<h2>4. Shaded porches</h2>
<p>Thumbnails are small. If a porch or doorway is too dark to judge, open <strong>View original</strong>. The original viewer has zoom and an exposure control for shaded areas.</p>
<h2>Worked example</h2>
<figure class="example"><img src="/media/photo/example-thumb.jpg" alt="A one-and-a-half-story house with peeling paint, a sagging porch roof, two boarded windows and tall weeds in the yard." width="320" height="213">
<figcaption>Rated <strong>Likely vacant</strong>, condition <strong>D</strong>, no hazards: windows boarded (not open), roof sagging, yard unkept, no signs of use.</figcaption></figure>
<p><a class="button" href="/survey">Back to dashboard</a></p>`;
  return page(ctx, 'Rating guide', '/survey/guide', body);
}

// ----------------------------------------------------------------- batches

function notes1418(ctx) {
  const calls = ctx.state.calls.filter((c) => c.id === 'vm-1' || c.id === 'vm-2')
    .map((c) => html`<li><code>${stamp(c.at)}</code> ${c.code} – ${c.note}</li>`);
  const letter = ctx.doc('case', 'letter-1');
  markOpened(ctx.state, ctx.now, 'letter-1');
  return html`<div class="notes">
<h4>Notice</h4><p><a href="/survey/case/4471/item/notice">Preliminary vacancy notice, ${fmt.short(ctx.d.N)}</a></p>
<h4>Correspondence</h4>${ctx.md(letter.body)}
<h4>Call log (front desk)</h4><ul class="calllog">${calls}</ul>
</div>`;
}

export function batchPage(ctx, n, q) {
  const { state } = ctx;
  const parcels = BATCH_PARCELS[n];
  if (!parcels || !state.flags.registered) return null;
  if (n === 2 && !state.flags.obj2_shown) return null;
  if (state.batches[n]) {
    const body = html`<h1>Batch ${n}</h1><p>This batch was submitted ${stamp(state.batches[n].at)}.</p><p><a href="/survey">Back to dashboard</a></p>`;
    return page(ctx, `Batch ${n}`, '/survey', body);
  }
  const cards = parcels.map((k, i) => {
    const p = ctx.world.parcels[k];
    const b = ctx.world.batches[k];
    const id = `p${i}`;
    return html`<fieldset class="parcel-card" id="card-${k}">
<legend>${i + 1}. ${p.address} <span class="meta">Parcel ${p.parcel}</span></legend>
<div class="card-grid">
<div><img src="/media/photo/${b.photo}-thumb.jpg" alt="${b.alt}" width="320" height="213" class="thumb">
<p><a href="/survey/photo/${k}" target="_blank" rel="noopener">View original</a> · <a href="/survey/parcel/${k}" target="_blank" rel="noopener">Parcel page</a></p></div>
<div>
<fieldset><legend>Occupancy</legend>
<label><input type="radio" name="${k}.occ" value="occupied" required> Occupied</label>
<label><input type="radio" name="${k}.occ" value="vacant"> Likely vacant</label>
<label><input type="radio" name="${k}.occ" value="cant_tell"> Can't tell</label>
</fieldset>
<label for="${id}c">Condition</label>
<select id="${id}c" name="${k}.cond"><option value="">Not sure</option><option>A</option><option>B</option><option>C</option><option>D</option><option>F</option></select>
<fieldset><legend>Hazards</legend>
<label><input type="checkbox" name="${k}.hazards" value="trespass"> Open to trespass</label>
<label><input type="checkbox" name="${k}.hazards" value="fire"> Fire damage</label>
<label><input type="checkbox" name="${k}.hazards" value="dumping"> Dumping</label>
</fieldset>
</div></div>
${b.notes ? html`<details class="parcel-notes"><summary>Staff notes (3)</summary>${notes1418(ctx)}</details>` : ''}
</fieldset>`;
  });
  const body = html`<h1>Batch ${n} · Target Area 4</h1>
<p>Rate each parcel from its photo. Submitted ratings can't be changed.</p>
${errBox(q.e)}
<form method="post" action="/survey/batch/${n}" class="batch">${cards}
<button type="submit">Submit batch</button></form>`;
  return page(ctx, `Batch ${n}`, '/survey', body);
}

export function parcelPortal(ctx, key, q) {
  const { state, world } = ctx;
  const p = world.parcels[key];
  const b = world.batches[key];
  if (!p || !b || !state.flags.registered) return null;
  const inBatch = Object.entries(BATCH_PARCELS).find(([, list]) => list.includes(key));
  if (inBatch && Number(inBatch[0]) === 2 && !state.flags.obj2_shown) return null;
  const is1418 = key === '1418-dunham';
  if (is1418) markOpened(state, ctx.now, 'portal-parcel-1418');
  const myRating = Object.values(state.batches).map((x) => x.ratings[key]).find(Boolean);
  const label = { occupied: 'Occupied', vacant: 'Likely vacant', cant_tell: "Can't tell" };
  const history = [];
  if (is1418) {
    history.push(html`<li>${fmt.short(ctx.d.cycleOpened)} · Volunteer R.B. · Likely vacant</li>`);
    history.push(html`<li>${fmt.short(ctx.d.cycleOpened)} · Volunteer A.T. · Likely vacant</li>`);
  }
  if (myRating) {
    const at = Object.values(state.batches).find((x) => x.ratings[key]).at;
    history.push(html`<li>${stamp(at)} · ${state.flags.volunteer_name} (you) · ${label[myRating.occ]}${myRating.hazards.includes('trespass') ? ' · Open to trespass' : ''}</li>`);
  }
  let verify = '';
  let extra = '';
  if (is1418) {
    const f = state.flags;
    const enabled = verificationEnabled(state);
    verify = html`<section class="card"><h2>Field verification</h2>
${f.c2_requested ? html`<p>Verification requested ${stamp(state.times.c2_requested)}.</p>`
    : enabled ? html`<p><a class="button" href="/survey/verify/1418">Request field verification</a></p>`
      : html`<p><button type="button" disabled aria-describedby="vnote">Request field verification</button></p><p id="vnote" class="hint">This parcel has an open dispute case. Verification requests must be approved by the case owner.</p>`}
</section>`;
    const lines = [html`<li>Preliminary vacancy notice mailed ${fmt.short(ctx.d.N)}.</li>`];
    if (f.vote_1418 === 'vacant') lines.push(html`<li>Second notice posted ${fmt.short(ctx.t0)}.</li>`);
    if (f.o2_reported) lines.push(html`<li>Board-up ordered (hazard report).</li>`);
    if (f.c2_scheduled) lines.push(html`<li>Scheduled: added to the East End route (D. Overholt).</li>`);
    if (f.c2_filed) {
      lines.push(html`<li><strong>Vacant – verified.</strong> <a href="/survey/parcel/1418-dunham/report">Field inspection report</a></li>`);
      lines.push(html`<li>Utility shutoff ${ctx.reached(ctx.d.shutoffJoan) ? 'completed' : 'scheduled'} ${fmt.short(ctx.d.shutoffJoan)} 8:00 AM.${f.o2_reported ? ' Board-up with shutoff.' : ''}</li>`);
      lines.push(html`<li>Demolition: emergency listing, ${fmt.short(ctx.d.demoJoan)}.</li>`);
    }
    extra = html`<section class="card"><h2>Activity</h2><ul>${lines}</ul></section>
<details class="parcel-notes"><summary>Staff notes (3)</summary>${notes1418(ctx)}</details>
${f.screening_enabled ? html`<p>Dispute case: <a href="/survey/case/4471">TKT 4471</a></p>` : ''}`;
  }
  const hazard = (state.flags.batch1_submitted && is1418 && !state.flags.o2_reported && !state.flags.c2_filed)
    ? html`<form method="post" action="/survey/parcel/1418-dunham/hazard" class="inline-form"><button type="submit">Report open to trespass</button></form>` : '';
  const body = html`<h1>${p.address}</h1>
${q.ok === 'hazard' ? html`<p class="success" role="status">Report received. A crew will secure the structure.</p>` : ''}
<p class="meta">Parcel ${p.parcel} · Target Area 4 · Survey status: ${is1418 ? parcelStatus1418(ctx) : (myRating ? 'Rated, awaiting other volunteers' : 'Pending')}</p>
<div class="card-grid"><div><img src="/media/photo/${b.photo}-thumb.jpg" alt="${b.alt}" width="320" height="213" class="thumb"><p><a href="/survey/photo/${key}">View original</a></p></div>
<div><h2>Rating history</h2><ul>${history.length ? history : html`<li>No ratings yet.</li>`}</ul>${hazard}</div></div>
${verify}${extra}`;
  return page(ctx, p.address, '', body);
}

export function photoPage(ctx, key) {
  const b = ctx.world.batches[key];
  const p = ctx.world.parcels[key];
  if (!b || !ctx.state.flags.registered) return null;
  if (key === '1418-dunham') markOpened(ctx.state, ctx.now, 'photo-1418-original');
  const desc = key === '1418-dunham'
    ? 'Survey photograph, full resolution. From the street: a two-story house with green siding. Porch with a glider on the left, a potted geranium by the top step, the front door open behind a closed screen door, dark interior, behind the mesh a lighter shape at shoulder height, mail slot beside the door, house number plate above the door, a porch light (off), front window with blinds half down, two shrubs by the porch.'
    : b.alt;
  const body = html`<h1>Original: ${p.address}</h1>
<p class="meta">Photo ${key === '1418-dunham' ? ctx.world.photo_record : `TA4-${p.parcel.slice(3)}-A`} · Windshield survey, ${fmt.short(ctx.d.photo)}</p>
<div class="viewer" data-viewer>
<div class="viewer-controls">
<label for="zoom">Zoom</label><input id="zoom" type="range" min="1" max="6" step="0.25" value="1" data-zoom>
<label for="expo">Exposure</label><input id="expo" type="range" min="1" max="4" step="0.25" value="1" data-exposure>
<button type="button" data-reset>Reset view</button>
</div>
<div class="viewer-frame" tabindex="0" aria-label="Photo. Use arrow keys to pan when zoomed."><img src="/media/photo/${b.photo}-original.jpg" alt="${desc}" data-photo width="1600" height="1067"></div>
</div>
<details><summary>Image description</summary><p>${desc}</p></details>`;
  return page(ctx, `Original: ${p.address}`, '', body);
}

// ----------------------------------------------------------------- messages

const CASE_KEYS = /^(rec_|p1_|p2_|p3_|p4_|obj2|fwd_vm_today|w5_megan)/;

export function messagesPage(ctx) {
  const msgs = ctx.state.messages.filter((m) => m.at <= ctx.now).sort((a, b) => b.at - a.at);
  const rows = msgs.map((m) => {
    const doc = ctx.doc('messages', m.key);
    const when = m.dated ? fmt.short(ctx.d[m.dated]) : stamp(m.at);
    return html`<tr class="${m.read ? '' : 'unread'}"><td>${doc.meta.from}</td><td><a href="/survey/messages/${m.id}">${ctx.plain(doc.meta.subject)}</a>${m.read ? '' : html` <span class="badge">New</span>`}</td><td>${when}</td></tr>`;
  });
  const body = html`<h1>Messages</h1>
${rows.length ? html`<table><thead><tr><th scope="col">From</th><th scope="col">Subject</th><th scope="col">Received</th></tr></thead><tbody>${rows}</tbody></table>`
    : html`<p>No messages yet. Messages from the survey coordinator will appear here.</p>`}`;
  return page(ctx, 'Messages', '/survey/messages', body);
}

function attachmentLinks(ctx, ids) {
  return ids.map((a) => {
    if (a === 'skiptrace') return html`<li><a href="/survey/case/4471/item/skiptrace">Skip trace report (PDF)</a></li>`;
    if (a === 'vm-today') return html`<li><a href="/survey/case/4471/call/vm-today">Telephone message (audio and transcript)</a></li>`;
    return '';
  });
}

export function messagePage(ctx, id) {
  const m = ctx.state.messages.find((x) => x.id === id && x.at <= ctx.now);
  if (!m) return null;
  markRead(ctx.state, id);
  if (m.key === 'w5_megan') markOpened(ctx.state, ctx.now, 'msg-w5_megan');
  const doc = ctx.doc('messages', m.key);
  ctx.vars = m.vars || {};
  const when = m.dated ? fmt.long(ctx.d[m.dated]) : stamp(m.at);
  const body = html`<h1>${ctx.plain(doc.meta.subject)}</h1>
<p class="meta">From ${doc.meta.from} · ${when}</p>
<div class="message-body">${ctx.md(doc.body)}</div>
${m.attach && m.attach.length ? html`<h2>Attachments</h2><ul>${attachmentLinks(ctx, m.attach)}</ul>` : ''}
${CASE_KEYS.test(m.key) && ctx.state.flags.screening_enabled ? html`<p><a href="/survey/case/4471">Open case TKT 4471</a></p>` : ''}
<p><a href="/survey/messages">All messages</a></p>`;
  return page(ctx, ctx.plain(doc.meta.subject), '/survey/messages', body);
}

// ----------------------------------------------------------------- screening

const DUP_LABEL = { letter2: ['letter-2', 'Letter, 1418 Dunham'], letter3: ['letter-3', 'Letter, 1418 Dunham'] };

export function screeningPage(ctx, q) {
  const { state } = ctx;
  if (!state.flags.screening_enabled) return null;
  const closedAllowed = !state.flags.c2_requested;
  const dups = Object.entries(DUP_LABEL).map(([k, [item, label]]) => {
    const doc = ctx.doc('case', item);
    const closed = state.o1[k];
    return html`<li>${label} · <a href="/survey/case/4471/item/${item}">${ctx.plain(doc.meta.title)}</a> · TKT 4471
${closed ? html` · <strong>Closed as duplicate</strong>` : (closedAllowed ? html` <form method="post" action="/survey/screening/close" class="inline-form"><input type="hidden" name="item" value="${k}"><button type="submit">Close as duplicate</button></form>` : '')}</li>`;
  });
  const body = html`<h1>Dispute screening</h1>
${q.ok === 'closed' ? html`<p class="success" role="status">Thanks! Closed as duplicate.</p>` : ''}${errBox(q.e)}
<p>Read the <a href="/survey/help/screening-guide">Screening Guide</a> before you start.</p>
<h2>Possible duplicates</h2>
<p class="hint">Items from a correspondent who has already written about the same parcel.</p>
<ul class="dups">${dups}</ul>
<h2>Open cases assigned to you</h2>
<table><thead><tr><th scope="col">Case</th><th scope="col">Parcel</th><th scope="col">Subject</th><th scope="col">Items</th><th scope="col">Case owner</th></tr></thead>
<tbody><tr><td><a href="/survey/case/4471">TKT 4471</a></td><td>1418 Dunham St</td><td>Correspondence disputing vacancy status</td><td>${caseItems(ctx).length - Object.values(state.o1).filter(Boolean).length}</td><td>M. Kosar</td></tr></tbody></table>
<h2>Other open cases</h2>
<p>4 other cases in Target Area 4 are assigned to other screeners.</p>`;
  return page(ctx, 'Dispute screening', '/survey/screening', body);
}

function caseItems(ctx) {
  const f = ctx.state.flags;
  const items = ['notice', 'letter-1', 'letter-2', 'receipt-1974', 'form-letter', 'letter-3', 'id-copy', 'heir-notice', 'lisa-email', 'ticket-note'];
  if (f.obj2_shown) items.push('skiptrace');
  if (f.film_watched) items.push('ticket-note-2');
  if (f.c2_filed && ctx.reached(ctx.d.lisaFollowup)) items.push('lisa-followup');
  return items;
}

function itemTitle(ctx, item) {
  if (item === 'skiptrace') return 'Skip trace report (vendor)';
  return ctx.plain(ctx.doc('case', item).meta.title);
}

function callLog(ctx) {
  const f = ctx.state.flags;
  const rows = ctx.state.calls.filter((c) => c.id !== 'vm-final' || f.vm_final_available).map((c) => {
    let play = '';
    if (c.id === 'vm-today') play = html`<a href="/survey/case/4471/call/vm-today">Play</a>`;
    if (c.id === 'vm-final' && f.case_forwarded) play = html`<a href="/survey/case/4471/call/vm-final">${f.film_watched ? 'Play again' : 'Play'}</a>`;
    return html`<tr><td>${stamp(c.at)}</td><td>${c.code}</td><td>${c.note}</td><td>${play}</td></tr>`;
  });
  return html`<table class="calllog"><caption>Call log (front desk)</caption><thead><tr><th scope="col">Date/time</th><th scope="col">Code</th><th scope="col">Note</th><th scope="col"><span class="visually-hidden">Recording</span></th></tr></thead><tbody>${rows}</tbody></table>`;
}

const REC_LABEL = {
  owner_occupant: 'Correspondent is owner-occupant', not_owner: 'Correspondent is not the owner', heir: 'Correspondent may be an heir', staff_review: 'Needs staff review',
};

function openedLabel(ctx, id) {
  if (id.startsWith('rr-')) {
    const r = ctx.state.requests.find((x) => `rr-${x.id}` === id);
    return r ? `Records request #${r.id} (${r.subject})` : id;
  }
  const names = {
    'news-dunham-1990': 'News: “Dunham Street, 1990”', 'deed-1971': 'Deed image, Vol 1123 p 457', skiptrace: 'Skip trace report',
    'photo-1418-original': 'Survey photo, 1418 Dunham (original)', 'blockmap-ta4': 'Target Area 4 block map', 'inherited-faq': 'Page: “Inherited a house?”',
    'calllog-4471': 'Call log, TKT 4471',
  };
  if (names[id]) return names[id];
  if (id.startsWith('packet-')) return `Demolition packet, ${id.slice(7)} Dunham St`;
  try { return itemTitle(ctx, id); } catch { return id; }
}

function thread(ctx) {
  const entries = [];
  for (const o of ctx.state.outbox) {
    let text;
    if (o.kind === 'recommend') text = html`<p><strong>Recommendation:</strong> ${REC_LABEL[o.rec]}${o.phone ? html` · Callback: ${o.phone} · Source: ${openedLabel(ctx, o.source)}` : ''}</p>`;
    else if (o.kind === 'cite') text = html`<p><strong>Citation for verification request:</strong> ${o.text}</p>`;
    else text = html`<p class="pre">${o.text}</p>${o.attach && o.attach.length ? html`<p class="hint">Attached: ${o.attach.map((a) => openedLabel(ctx, a)).join('; ')}</p>` : ''}`;
    entries.push({ at: o.at, h: html`<li class="mine"><p class="meta">You · ${stamp(o.at)}</p>${text}</li>` });
  }
  for (const m of ctx.state.messages) {
    if (m.at > ctx.now || !CASE_KEYS.test(m.key)) continue;
    const doc = ctx.doc('messages', m.key);
    ctx.vars = m.vars || {};
    entries.push({ at: m.at, h: html`<li><p class="meta">M. Kosar · ${stamp(m.at)}</p>${ctx.md(doc.body)}${m.attach && m.attach.length ? html`<ul>${attachmentLinks(ctx, m.attach)}</ul>` : ''}</li>` });
  }
  entries.sort((a, b) => a.at - b.at);
  return entries.map((e) => e.h);
}

function caseForm(ctx, q) {
  const { state } = ctx;
  const stage = caseStage(state);
  if (meganPending(state)) return html`<p class="notice" role="status" data-awaiting>The coordinator has your last message. Replies usually take a few minutes.</p>`;
  const opened = attachableOpened(state);
  if (stage === 'recommend') {
    const sources = opened.map((id) => html`<option value="${id}">${openedLabel(ctx, id)}</option>`);
    return html`<h2>Recommendation</h2>${errBox(q.e)}
<form method="post" action="/survey/case/4471/recommend" class="stack">
<fieldset><legend>Recommendation</legend>
${Object.entries(REC_LABEL).map(([k, v]) => html`<label><input type="radio" name="rec" value="${k}" required> ${v}</label>`)}
</fieldset>
<p class="hint">For “owner-occupant”, give a callback number and tell us where it came from. We need to be able to reach them.</p>
<label for="phone">Callback number</label><input id="phone" name="phone" inputmode="tel" maxlength="30">
<label for="source">Where the number came from</label>
<select id="source" name="source"><option value="">Choose a record you've opened…</option>${sources}</select>
<button type="submit">Send recommendation</button>
</form>`;
  }
  if (stage === 'obj1' || stage === 'obj2') {
    const boxes = opened.map((id) => html`<label><input type="checkbox" name="attach" value="${id}"> ${openedLabel(ctx, id)}</label>`);
    return html`<h2>Reply to the coordinator</h2>${errBox(q.e)}
<form method="post" action="/survey/case/4471/reply" class="stack">
<label for="reply">Your reply</label><textarea id="reply" name="text" rows="5" maxlength="2000"></textarea>
${boxes.length ? html`<fieldset><legend>Attach records you've opened (optional)</legend><div class="attach-list">${boxes}</div></fieldset>` : ''}
<button type="submit">Send reply</button>
</form>`;
  }
  if (stage === 'wait_skiptrace') return html`<p class="notice">The coordinator is running the standard skip trace on this case.</p>`;
  if (stage === 'cite' || stage === 'request') return html`<p>The coordinator has approved a verification request on this parcel. <a href="/survey/verify/1418">Go to the verification request</a>.</p>`;
  return html`<p>Verification requested ${stamp(state.times.c2_requested)}. No further screening needed on this case.</p>`;
}

export function casePage(ctx, q) {
  const { state } = ctx;
  if (!state.flags.screening_enabled) return null;
  markOpened(state, ctx.now, 'case-4471');
  markOpened(state, ctx.now, 'calllog-4471');
  const items = caseItems(ctx).map((it) => {
    const k = it === 'letter-2' ? 'letter2' : it === 'letter-3' ? 'letter3' : null;
    return html`<li><a href="/survey/case/4471/item/${it}">${itemTitle(ctx, it)}</a>${k && state.o1[k] ? ' (closed as duplicate)' : ''}</li>`;
  });
  const body = html`<h1>TKT 4471 · 1418 Dunham St</h1>
<table class="facts"><tr><th scope="row">Parcel</th><td><a href="/survey/parcel/1418-dunham">${ctx.world.parcel1418}</a></td></tr>
<tr><th scope="row">Owner of record</th><td>PAVLIK FRANK J &amp; PAVLIK JOAN M</td></tr>
<tr><th scope="row">Subject</th><td>Correspondence disputing vacancy status</td></tr>
<tr><th scope="row">Case owner</th><td>M. Kosar</td></tr>
<tr><th scope="row">Case status</th><td>${state.flags.p3_solved ? 'Open' : 'Open · Unverified'}</td></tr></table>
<h2>Items</h2><ul>${items}</ul>
${callLog(ctx)}
<h2>Case thread</h2>
<ol class="thread">${thread(ctx)}</ol>
${caseForm(ctx, q)}`;
  return page(ctx, 'TKT 4471', '/survey/screening', body);
}

export function caseItemPage(ctx, item) {
  if (!ctx.state.flags.screening_enabled && !(item === 'notice' && ctx.state.flags.registered)) return null;
  if (!caseItems(ctx).includes(item)) return null;
  markOpened(ctx.state, ctx.now, item);
  const doc = item === 'skiptrace' ? ctx.doc('records', 'skiptrace') : ctx.doc('case', item);
  const body = html`<h1>${ctx.plain(doc.meta.title)}</h1>
<p class="meta">TKT 4471 · 1418 Dunham St${doc.meta.kind ? ` · ${doc.meta.kind}` : ''}</p>
${ctx.md(doc.body)}
${ctx.state.flags.screening_enabled
    ? html`<p><a href="/survey/case/4471">Back to case</a></p>`
    : html`<p><a href="/survey/parcel/1418-dunham">Back to parcel</a></p>`}`;
  return page(ctx, ctx.plain(doc.meta.title), '/survey/screening', body);
}

export function callPage(ctx, id) {
  const f = ctx.state.flags;
  if (id === 'vm-today' && f.vm_today_generated) {
    markOpened(ctx.state, ctx.now, 'vm-today');
    const body = html`<h1>Telephone message</h1><p class="meta">Front desk · forwarded by M. Kosar</p>${voicemailBlock(ctx, 'vm-today', { heading: 'h2' })}<p><a href="/survey/case/4471">Back to case</a></p>`;
    return page(ctx, 'Telephone message', '/survey/screening', body);
  }
  if (id === 'vm-final' && f.case_forwarded) {
    markOpened(ctx.state, ctx.now, 'vm-final');
    const body = html`<h1>Telephone message</h1>
<p class="meta">Front desk · ${ctx.callTime('vm-final')} · forwarded by M. Kosar</p>
<div class="player" data-film data-unlocked="${f.film_unlocked ? '1' : '0'}">
<p class="player-prompt">This recording contains audio. Headphones are recommended in shared spaces.</p>
<button type="button" class="play" data-film-play>${f.film_watched ? 'Play again' : 'Play'}</button>
<div class="film-stage" data-film-stage hidden><video data-v="0" playsinline preload="auto"></video><video data-v="1" playsinline preload="auto"></video><div class="film-layer" data-film-layer hidden></div><p class="film-caption" data-film-caption aria-live="polite"></p><button type="button" class="film-close" data-film-close>Close</button></div>
</div>
<p><a href="/survey/case/4471">Back to case</a></p>`;
    return page(ctx, 'Telephone message', '/survey/screening', body);
  }
  return null;
}

// -------------------------------------------------------------- verification

export function verifyPage(ctx, q) {
  const { state } = ctx;
  if (!state.flags.registered || !state.flags.batch1_submitted) return null;
  const stage = caseStage(state);
  let content;
  if (!verificationEnabled(state)) {
    content = html`<p class="notice">This parcel has an open dispute case. Verification requests must be approved by the case owner.</p>`;
  } else if (stage === 'cite') {
    content = meganPending(state)
      ? html`<p class="notice" role="status" data-awaiting>The case owner is checking your citation. Replies usually take a few minutes.</p>`
      : html`${errBox(q.e)}${state.attempts.cites ? html`<p class="notice" role="status">The case owner replied to your last citation in the <a href="/survey/case/4471">case thread</a>.</p>` : ''}<form method="post" action="/survey/verify/1418/cite" class="stack">
<p>Volunteer requests on disputed parcels must cite a record indicating current or past occupancy that the status did not consider (prior inspection of any date, utility reading, mail record, photograph). Give the record number. The case owner checks the citation before the request is submitted.</p>
<label for="cite">Record of occupancy (record number)</label><input id="cite" name="citation" maxlength="40" required>
<button type="submit">Send to case owner</button></form>`;
  } else if (stage === 'request') {
    content = html`<form method="post" action="/survey/verify/1418" class="stack">
<table class="facts"><tr><th scope="row">Parcel</th><td>1418 Dunham St (${ctx.world.parcel1418})</td></tr>
<tr><th scope="row">Reason</th><td>Disputed vacancy status (TKT 4471)</td></tr>
<tr><th scope="row">Record of occupancy</th><td>${state.flags.p4_citation} · approved by case owner</td></tr>
<tr><th scope="row">Requester</th><td>${state.flags.volunteer_name} (survey volunteer)</td></tr></table>
<label for="note">Note to the inspector <span class="hint">(optional, up to 300 characters)</span></label>
<textarea id="note" name="note" maxlength="300" rows="3"></textarea>
<button type="submit">Submit verification request</button></form>`;
  } else {
    content = html`<p class="success" role="status">Verification requested. A field inspector will visit.</p><p>Status: ${parcelStatus1418(ctx)}. <a href="/survey/parcel/1418-dunham">Parcel page</a></p>`;
  }
  const body = html`<h1>Request field verification · 1418 Dunham St</h1>${content}`;
  return page(ctx, 'Request field verification', '', body);
}

export function reportPage(ctx) {
  if (!ctx.state.flags.c2_filed) return null;
  markOpened(ctx.state, ctx.now, 'report-1418');
  const doc = ctx.doc('records', 'report-1418');
  const body = html`<h1>Field inspection report · 1418 Dunham St</h1>${ctx.md(doc.body)}<p><a href="/survey/parcel/1418-dunham">Back to parcel</a></p>`;
  return page(ctx, 'Field inspection report', '', body);
}

// --------------------------------------------------------------- help center

function releasedHelp(ctx) {
  return Object.entries(ctx.helpDocs()).filter(([, d]) => d.meta.release === 'always' || ctx.state.flags[d.meta.release]);
}

export function helpPage(ctx, q) {
  const list = releasedHelp(ctx);
  const nq = normalize(q || '');
  let shown = list;
  if (nq) {
    const words = nq.split(' ').filter((w) => w.length > 2);
    shown = list.map(([k, d]) => {
      const hay = normalize(`${d.meta.title} ${d.body}`);
      const score = words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
      return [k, d, score];
    }).filter((x) => x[2] > 0).sort((a, b) => b[2] - a[2]);
  }
  const topics = {};
  for (const [k, d] of shown) (topics[d.meta.topic] ||= []).push([k, d]);
  const body = html`<h1>Help Center</h1>
<form method="get" action="/survey/help" class="search-form" role="search"><label for="hq">Search help articles</label><input id="hq" name="q" value="${q || ''}"><button type="submit">Search</button></form>
${nq && !shown.length ? html`<p class="notice">No articles match “${q}”. Try fewer words.</p>` : ''}
${Object.entries(topics).map(([t, arr]) => html`<h2>${t}</h2><ul>${arr.map(([k, d]) => html`<li><a href="/survey/help/${k}">${d.meta.title}</a></li>`)}</ul>`)}`;
  return page(ctx, 'Help Center', '/survey/help', body);
}

export function helpArticle(ctx, slug) {
  const d = Object.fromEntries(releasedHelp(ctx))[slug];
  if (!d) return null;
  const body = html`<p class="meta"><a href="/survey/help">Help Center</a> · ${d.meta.topic}</p><h1>${d.meta.title}</h1>${ctx.md(d.body)}`;
  return page(ctx, d.meta.title, '/survey/help', body);
}

// ---------------------------------------------------------------- film system layer
// Data for the system scenes of the recording (creator-docs/cinematic.md §8): drawn by the page
// over sound-only segments, so the film can show this volunteer's own name and times.
export function filmLayers(ctx) {
  const { state } = ctx;
  const f = state.flags;
  const t = state.times;
  const name = f.volunteer_name || 'Volunteer';
  const label = { occupied: 'Occupied', vacant: 'Likely vacant', cant_tell: "Can't tell" };
  const voteAt = (Object.values(state.batches).find((x) => x.ratings && x.ratings['1418-dunham']) || {}).at || t.batch1_submitted;
  const note = String(f.c2_note || '').replace(/\s+/g, ' ').trim();
  const prior = fmt.short(ctx.d.cycleOpened);
  const brand = { brand: 'Kessler County Land Bank' };
  const ticket = { sub: 'Dispute case TKT 4471', title: '1418 Dunham St · Activity' };
  return {
    vote: {
      kind: 'vote', ...brand, sub: 'Parcel Condition Survey', title: '1418 Dunham St', list: 'Rating history', photo: '/media/photo/p1418-thumb.jpg',
      rows: [`${prior} · Volunteer R.B. · Likely vacant`, `${prior} · Volunteer A.T. · Likely vacant`,
        `${stamp(voteAt)} · ${name} · ${label[f.vote_1418] || "Can't tell"}`],
      status: f.vote_1418 === 'vacant' ? 'Vacant (survey)' : 'Under review (dispute hold)',
      extra: f.vote_1418 === 'vacant' ? `Second notice posted ${fmt.short(ctx.t0)}.` : '',
    },
    o1: {
      kind: 'o1', ...brand, ...ticket, count: Math.min(2, Number(f.o1_closed || 0)),
      rows: Object.values(state.o1 || {}).filter(Boolean).slice(0, 2).map((at) => `${stamp(at)} · Closed as duplicate · ${name}`),
    },
    o2: { kind: 'o2', ...brand, ...ticket, rows: [`${stamp(t.o2_reported || voteAt)} · Hazard report: open to trespass · ${name}`, 'Board-up ordered (hazard report).'] },
    c2: {
      kind: 'c2', ...brand, ...ticket,
      rows: [`${stamp(t.c2_requested)} · Field verification requested · ${name}`,
        note ? `Requester note: “${note.length > 60 ? `${note.slice(0, 59)}…` : note}”` : 'Requester note: none',
        'Scheduled: added to the East End route (D. Overholt).',
        `${stamp(t.c2_filed || t.c2_requested)} · Vacant – verified`],
    },
  };
}

export { esc };
