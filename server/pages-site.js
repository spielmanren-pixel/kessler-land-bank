// Public website pages (the land bank's ordinary site).

import path from 'node:path';
import { html, raw, sitePage, readDocFile } from './render.js';
import { normalize } from './answers.js';
import { fmt, addDays } from './dates.js';
import { SERIES, markOpened } from './state.js';

const PAGES_DIR = (ctx) => path.join(ctx.root, 'content', 'pages');

const OPEN_ON_VIEW = { 'news-dunham-1990': 'news-dunham-1990', 'inherited-a-house': 'inherited-faq' };

export function markdownPage(ctx, slug, current) {
  const doc = readDocFile(PAGES_DIR(ctx), slug);
  if (!doc) return null;
  if (OPEN_ON_VIEW[slug]) markOpened(ctx.state, ctx.now, OPEN_ON_VIEW[slug]);
  const title = ctx.plain((doc.meta.title || '').replace(/^"|"$/g, ''));
  const dateLine = doc.meta.date ? html`<p class="meta">Posted ${fmt.long(ctx.dateFrom(doc.meta.date))}</p>` : '';
  const body = html`${slug === 'home' ? '' : html`<h1>${title}</h1>`}${dateLine}${ctx.md(doc.body)}`;
  return sitePage({ title: slug === 'home' ? 'Home' : title, current, body });
}

// ---------------------------------------------------------- property search

function parcelKeyByNumber(world, num) {
  return Object.keys(world.parcels).find((k) => world.parcels[k].parcel === num);
}

export function propertySearch(ctx, q) {
  const { world } = ctx;
  const nq = normalize(q || '');
  const digits = String(q || '').replace(/\D/g, '');
  let results = [];
  if (nq) {
    results = Object.entries(world.parcels).filter(([, p]) => {
      const addr = normalize(p.address);
      const words = nq.replace(/\b(st|street|ave|avenue|ct|court)\b/g, '').trim().split(' ').filter(Boolean);
      const addrHit = words.length && words.every((w) => addr.split(' ').some((a) => a.startsWith(w)));
      const pd = p.parcel.replace(/\D/g, '');
      return addrHit || (digits.length >= 6 && pd.includes(digits));
    });
  }
  const num = (a) => [a.replace(/^\d+\s*/, ''), parseInt(a, 10) || 0];
  results.sort(([, a], [, b]) => { const [sa, na] = num(a.address); const [sb, nb] = num(b.address); return sa.localeCompare(sb) || na - nb; });
  const rows = results.map(([, p]) => html`<tr><td><a href="/property/${p.parcel}">${p.address}</a></td><td>${p.parcel}</td><td>${p.owner}</td></tr>`);
  const body = html`<h1>Property Search</h1>
<p>Search Kessler County parcel records by street address or parcel number. Data is provided by the Kessler County Auditor and updated weekly.</p>
<form method="get" action="/property-search" class="search-form">
<label for="q">Address or parcel number</label>
<input id="q" name="q" value="${q || ''}" autocomplete="off">
<button type="submit">Search</button>
</form>
${nq ? (results.length ? html`<table class="results"><caption>${results.length} result${results.length === 1 ? '' : 's'}</caption><thead><tr><th scope="col">Address</th><th scope="col">Parcel</th><th scope="col">Owner of record</th></tr></thead><tbody>${rows}</tbody></table>`
    : html`<p class="notice">No parcels match “${q}”. Check the spelling, or try the street name only.</p>`) : ''}
<p class="small">Search covers parcels in the Land Bank's target areas. For other parcels, contact the Kessler County Auditor.</p>`;
  return sitePage({ title: 'Property Search', current: '/property-search', body });
}

function landBankStatus1418(ctx) {
  const { state, d } = ctx;
  const f = state.flags;
  const lines = [html`<li>Preliminary vacancy notice mailed ${fmt.short(d.N)}.</li>`];
  if (f.vote_1418 === 'vacant') {
    lines.push(html`<li>Survey status: <strong>Vacant (survey)</strong>, ${fmt.short(ctx.t0)}. Second notice posted ${fmt.short(ctx.t0)}.</li>`);
  } else if (f.batch1_submitted) {
    lines.push(html`<li>Survey status: Under review (dispute hold).</li>`);
  } else {
    lines.push(html`<li>Survey status: Pending.</li>`);
  }
  if (f.o2_reported) lines.push(html`<li>Board-up ordered (hazard report, ${fmt.short(ctx.t0)}).</li>`);
  if (f.c2_scheduled && !f.c2_filed) lines.push(html`<li>Field verification scheduled: East End route (D. Overholt).</li>`);
  if (f.c2_filed) {
    lines.push(html`<li><strong>Vacant – verified</strong>, ${fmt.short(ctx.t0)} (field inspection ${ctx.fiNumber('1418')}).</li>`);
    const done = ctx.reached(d.shutoffJoan);
    lines.push(html`<li>Utility shutoff (gas/water): ${done ? html`completed ${fmt.short(d.shutoffJoan)} 8:00 AM` : html`scheduled ${fmt.short(d.shutoffJoan)} 8:00 AM`}.</li>`);
    if (f.o2_reported) lines.push(html`<li>Board-up: scheduled with shutoff.</li>`);
    lines.push(ctx.reached(d.demoJoan)
      ? html`<li>Demolished ${fmt.short(d.demoJoan)}. See <a href="/demolition/archive/dunham-1418">demolition archive</a>.</li>`
      : html`<li>Demolition: emergency listing, scheduled ${fmt.short(d.demoJoan)}.</li>`);
  }
  return lines;
}

export function propertyPage(ctx, num) {
  const { world, d } = ctx;
  const key = parcelKeyByNumber(world, num);
  if (!key) return null;
  const p = world.parcels[key];
  const is1418 = key === '1418-dunham';
  if (is1418) markOpened(ctx.state, ctx.now, 'property-1418');
  const demoKey = p.demolished;
  const transfers = (p.transfers || []).map((t) => html`<tr><td>${t.date}</td><td>${t.type}</td><td>${t.ref}${t.image ? html` <a href="/property/${p.parcel}/deed">[view image]</a>` : ''}</td><td>${t.from}</td><td>${t.amount}</td></tr>`);
  const body = html`<h1>${p.address}</h1>
<p class="meta">Parcel ${p.parcel} · ${p.area || 'Target Area 4 (East End)'}</p>
<table class="facts">
<tr><th scope="row">Owner of record</th><td>${p.owner}</td></tr>
${p.mailing ? html`<tr><th scope="row">Tax mailing address</th><td>${p.mailing}</td></tr>` : ''}
<tr><th scope="row">Land use</th><td>${p.use}</td></tr>
${p.built ? html`<tr><th scope="row">Year built</th><td>${p.built}</td></tr>` : ''}
<tr><th scope="row">Taxes</th><td>${p.tax ? ctx.text(p.tax) : 'Exempt (public owner).'}</td></tr>
</table>
${transfers.length ? html`<h2>Transfer history</h2><table><thead><tr><th scope="col">Date</th><th scope="col">Instrument</th><th scope="col">Reference</th><th scope="col">Grantor</th><th scope="col">Amount</th></tr></thead><tbody>${transfers}</tbody></table>` : ''}
${p.utility === 'water' ? html`<h2>Utility information</h2><p>Water: low-use flag, ${fmt.short(d.waterFlag)} (record ${world.water_record}). Average use under 300 gal/month; utility note: “possible vacancy or leak”.</p>` : ''}
<h2>Land Bank status</h2>
${is1418 ? html`<ul>${landBankStatus1418(ctx)}</ul>`
    : demoKey ? html`<p>Acquired by the Land Bank. Structure demolished ${fmt.short(d.demo[demoKey])}. <a href="/demolition/archive/dunham-${demoKey}">Demolition packet</a>.</p>`
      : html`<p>No Land Bank action recorded.</p>`}
<p class="small">Auditor data is provided as-is. Ownership changes appear after the County Recorder processes recorded documents.</p>`;
  return sitePage({ title: p.address, current: '/property-search', body });
}

export function deedPage(ctx, num) {
  if (num !== ctx.world.parcel1418) return null;
  markOpened(ctx.state, ctx.now, 'deed-1971');
  const doc = ctx.doc('records', 'deed-1971');
  const body = html`<h1>${doc.meta.title}</h1>
<p class="meta">Kessler County Recorder · Deed Record Volume 1123, Page 457 · Parcel ${num}</p>
${ctx.md(doc.body)}
<p><a href="/property/${num}">Back to parcel</a></p>`;
  return sitePage({ title: 'Deed image', current: '/property-search', body });
}

// --------------------------------------------------------------- demolition

export function demolitionSchedule(ctx) {
  const { d, state } = ctx;
  const upcoming = [
    ['1532 Kerr St', addDays(ctx.t0, 16), 'Ohio Valley Demolition LLC'],
    ['2290 Halsey Ave', addDays(ctx.t0, 19), 'Buckeye Wrecking Co.'],
    ['1716 Mercer St', addDays(ctx.t0, 23), 'Ohio Valley Demolition LLC'],
    ['805 Ohio Ave', addDays(ctx.t0, 30), 'Buckeye Wrecking Co.'],
  ];
  if (state.flags.c2_filed && !ctx.reached(d.demoJoan)) upcoming.unshift(['1418 Dunham St (emergency listing)', d.demoJoan, 'Ohio Valley Demolition LLC']);
  const rows = upcoming.map(([a, dt, c]) => html`<tr><td>${a}</td><td>${fmt.short(dt)}</td><td>${c}</td></tr>`);
  const body = html`<h1>Demolition</h1>
<p>Unsafe vacant structures are demolished using lead-safe practices: wetting, covered debris loads and soil testing after fill. Neighbors within 300 feet are notified two weeks before work begins. Emergency listings (structures that are open, unsafe or subject to an order) may be scheduled sooner.</p>
<h2>Scheduled demolitions</h2>
<table><thead><tr><th scope="col">Address</th><th scope="col">Scheduled</th><th scope="col">Contractor</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Completed demolitions</h2>
<p>Packets for completed demolitions (inspection, notices, contractor close-out) are published in the <a href="/demolition/archive">demolition archive</a>, as required for federally funded work.</p>
<p><a href="/demolition/map/ta4">Target Area 4 block map</a></p>`;
  return sitePage({ title: 'Demolition', current: '/demolition', body });
}

function packetEntries(ctx) {
  const list = Object.entries(ctx.world.packets).map(([parcel, p]) => ({
    id: `dunham-${parcel}`, parcel, address: p.address, demo: ctx.d.demo[parcel], closeout: p.closeout, p,
  }));
  if (ctx.state.flags.c2_filed && ctx.reached(ctx.d.demoJoan)) {
    list.push({ id: 'dunham-1418', parcel: '1418', address: '1418 Dunham St', demo: ctx.d.demoJoan, closeout: 'Recently occupied, personal effects present.', p: null });
  }
  return list;
}

export function archiveList(ctx, street, q) {
  const all = packetEntries(ctx);
  const s = normalize(street || '');
  const nq = normalize(q || '');
  let list = all;
  if (s) list = list.filter((e) => normalize(e.address).includes(s));
  if (nq) list = list.filter((e) => normalize(`${e.address} ${e.closeout}`).includes(nq));
  list.sort((a, b) => a.address.localeCompare(b.address, 'en', { numeric: true }));
  const rows = list.map((e) => html`<tr><td><a href="/demolition/archive/${e.id}">${e.address}</a></td><td>${fmt.short(e.demo)}</td><td>${e.closeout}</td></tr>`);
  const body = html`<h1>Demolition archive</h1>
<p>Close-out packets for completed demolitions in Target Area 4. Each packet includes the pre-demolition field inspection, notices and the contractor's close-out. Search by street, or by words in the close-out.</p>
<form method="get" action="/demolition/archive" class="search-form">
<label for="street">Street</label><input id="street" name="street" value="${street || ''}">
<label for="aq">Close-out text</label><input id="aq" name="q" value="${q || ''}">
<button type="submit">Search</button>
</form>
${(s || nq) ? (list.length ? html`<table class="results"><caption>${list.length} packet${list.length === 1 ? '' : 's'}</caption><thead><tr><th scope="col">Address</th><th scope="col">Demolished</th><th scope="col">Close-out</th></tr></thead><tbody>${rows}</tbody></table>`
    : html`<p class="notice">No packets match your search.</p>`) : html`<p>Enter a street name to list packets (for example, “Dunham”).</p>`}
<p><a href="/demolition/map/ta4">Target Area 4 block map</a></p>`;
  return sitePage({ title: 'Demolition archive', current: '/demolition', body });
}

export function packetPage(ctx, id) {
  const e = packetEntries(ctx).find((x) => x.id === id);
  if (!e) return null;
  markOpened(ctx.state, ctx.now, `packet-${e.parcel}`);
  if (!e.p) {
    const body = html`<h1>Demolition packet: ${e.address}</h1>
<table class="facts"><tr><th scope="row">Field inspection</th><td>${ctx.fiNumber('1418')} (${fmt.short(ctx.t0)}), D. Overholt</td></tr>
<tr><th scope="row">Status</th><td>Vacant – verified, ${fmt.short(ctx.t0)}</td></tr>
<tr><th scope="row">Utility shutoff</th><td>${fmt.short(ctx.d.shutoffJoan)} 8:00 AM, completed</td></tr>
<tr><th scope="row">Demolished</th><td>${fmt.short(e.demo)}</td></tr>
<tr><th scope="row">Close-out</th><td>${e.closeout}</td></tr></table>`;
    return sitePage({ title: `Demolition packet: ${e.address}`, current: '/demolition', body });
  }
  const p = e.p;
  const fiDate = ctx.d.fi[e.parcel];
  const events = [html`<li>${fmt.short(fiDate)}: Field inspection ${ctx.fiNumber(e.parcel)} (D. Overholt).</li>`];
  if (p.verified) {
    events.push(html`<li>${fmt.short(fiDate)}: Status <strong>Vacant – verified</strong>.</li>`);
    events.push(html`<li>${fmt.short(addDays(fiDate, 1))}: Gas/water shutoff order completed, 8:00 AM. Board-up completed.</li>`);
  } else {
    events.push(html`<li>${fmt.short(addDays(fiDate, 9))}: Listed for demolition.</li>`);
  }
  events.push(html`<li>${fmt.short(e.demo)}: Demolished (${p.contractor}).</li>`);
  const body = html`<h1>Demolition packet: ${e.address}</h1>
<p class="meta">Owner at acquisition: ${p.owner}</p>
<h2>Timeline</h2><ul>${events}</ul>
<h2>Pre-demolition field inspection</h2>
<pre class="fi-export" aria-label="Field inspection export">FI NO. ${ctx.fiNumber(e.parcel)}   DATE ${fmt.fi(fiDate)}   INSP D. OVERHOLT
${p.fi}${p.comment ? `\n${p.comment}` : ''}</pre>
${p.file_note ? html`<h2>File note</h2><p>${ctx.text(p.file_note)}</p>` : ''}
<h2>Contractor close-out</h2>
<p>${p.closeout}</p>
<p><a href="/demolition/archive?street=dunham">Back to Dunham St packets</a> · <a href="/demolition/map/ta4">Block map</a></p>`;
  return sitePage({ title: `Demolition packet: ${e.address}`, current: '/demolition', body });
}

export function blockMap(ctx) {
  markOpened(ctx.state, ctx.now, 'blockmap-ta4');
  const north = ['1401', '1405', '1409', '1413', '1417', '1421', '1425', '1429', '1433', '1437'];
  const south = ['1400', '1402', '1406', '1410', '1414', '1418', '1426', '1428', '1430', '1434'];
  const standing = new Set(['1418']);
  if (ctx.state.flags.c2_filed && ctx.reached(ctx.d.demoJoan)) standing.delete('1418');
  // Auditor's lot numbers run west to east: north side book 0262 from lot 0141,
  // south side book 0261 from lot 0109 (matches the parcel numbers in world.json).
  const NY = 40, SY = 170;
  const lot = (n, i, y) => {
    const x = 20 + i * 76;
    const built = standing.has(n);
    const no = String((y === NY ? 141 : 109) + i).padStart(4, '0');
    const north = y === NY;
    return `<g><rect x="${x}" y="${y}" width="70" height="70" class="${built ? 'lot built' : 'lot'}"/>`
      + (built ? `<rect x="${x + 20}" y="${north ? y + 18 : y + 24}" width="30" height="26" class="bldg"/>` : '')
      + `<text x="${x + 35}" y="${north ? y + 62 : y + 17}" text-anchor="middle">${n}</text>`
      + `<text x="${x + 35}" y="${north ? y + 13 : y + 65}" text-anchor="middle" class="lotno">${no}</text></g>`;
  };
  const svg = `<svg viewBox="0 0 800 300" role="img" aria-labelledby="maptitle mapdesc" class="blockmap">
<title id="maptitle">Dunham St, 1400 block</title>
<desc id="mapdesc">Map of the 1400 block of Dunham Street, with an alley behind each row of lots. Odd numbers on the north side from west to east: ${north.join(', ')}. Even numbers on the south side from west to east: ${south.join(', ')}. 1421 is directly across the street from 1418; 1426 is the next lot east of 1418. Each lot also shows its auditor's lot number, in order from west to east: north side book 0262, lots 0141 to 0150; south side book 0261, lots 0109 to 0118. Lots with a standing structure: ${[...standing].join(', ') || 'none'}. All other lots are vacant land.</desc>
<text x="10" y="14" class="hdr">KESSLER CO. AUDITOR · TAX MAP BOOK 41 · PAGES 0261-0262 · DUNHAM ST 1400 BLK</text>
<text x="790" y="14" text-anchor="end" class="label">N ↑</text>
<rect x="10" y="24" width="780" height="12" class="alley"/>
${north.map((n, i) => lot(n, i, NY)).join('')}
<rect x="10" y="122" width="780" height="36" class="street"/><text x="400" y="145" text-anchor="middle" class="label">DUNHAM ST</text>
${south.map((n, i) => lot(n, i, SY)).join('')}
<rect x="10" y="244" width="780" height="12" class="alley"/>
<text x="10" y="282" class="label">W</text><text x="790" y="282" text-anchor="end" class="label">E</text>
<line x1="330" y1="278" x2="438" y2="278" class="scale"/><line x1="330" y1="273" x2="330" y2="283" class="scale"/><line x1="438" y1="273" x2="438" y2="283" class="scale"/>
<text x="330" y="296" text-anchor="middle" class="lotno">0</text><text x="438" y="296" text-anchor="middle" class="lotno">50 FT</text>
</svg>`;
  const body = html`<h1>Target Area 4 block map: Dunham St</h1>
<p>Lot lines from the County Auditor's tax map. House numbers on the 1400 block skip from 1418 to 1426; there were never lots numbered 1420–1424.</p>
<figure>${raw(svg)}<figcaption>Shaded lots have a standing structure. Unshaded lots are vacant land.</figcaption></figure>
<p><a href="/demolition/archive?street=dunham">Dunham St demolition packets</a></p>`;
  return sitePage({ title: 'Block map', current: '/demolition', body });
}

// -------------------------------------------------------------- records

const RECORD_ERRORS = {
  series_required: 'Choose the kind of record you are requesting.',
  subject_required: 'Tell us which property or subject the records are about.',
  dates_required: 'Enter the start and end dates of the period to search.',
  dates_order: 'The end date is before the start date.',
  range_too_long: 'Telephone messages are kept for 60 days. A request for this series can cover at most 60 days.',
  too_many_open: 'You have three requests in progress. Please wait for one to be filled before making another.',
};

export function recordsForm(ctx, err, vals = {}) {
  const opts = Object.entries(SERIES).map(([k, v]) => html`<option value="${k}"${raw(vals.series === k ? ' selected' : '')}>${v}</option>`);
  const body = html`<h1>Records Center</h1>
<p>The Land Bank is a public office under Ohio's Public Records Act. Anyone may request copies of public records. Requests are usually filled the same business day; you'll find the response under <a href="/records/requests">My requests</a>.</p>
<p>See the <a href="/records/retention">records retention schedule</a> for what we keep and for how long.</p>
${err ? html`<p class="error" role="alert">${RECORD_ERRORS[err] || 'Please check the form.'}</p>` : ''}
<form method="post" action="/records" class="stack">
<label for="series">Records series</label>
<select id="series" name="series" required><option value="">Choose…</option>${opts}</select>
<label for="subject">Property or subject <span class="hint">(address or parcel number)</span></label>
<input id="subject" name="subject" value="${vals.subject || ''}" required>
<fieldset><legend>Period the records were made</legend>
<label for="from">From</label><input id="from" name="from" type="date" value="${vals.from || ''}" required>
<label for="to">To</label><input id="to" name="to" type="date" value="${vals.to || ''}" required>
</fieldset>
<label for="requester">Your name <span class="hint">(optional)</span></label>
<input id="requester" name="requester" value="${vals.requester || ctx.state.flags.volunteer_name || ''}">
<button type="submit">Submit request</button>
</form>`;
  return sitePage({ title: 'Records Center', current: '/records', body });
}

export function retentionPage(ctx) {
  const rows = [
    ['Telephone messages (front desk)', '60 days', 'Public record. Recordings and log entries.'],
    ['Correspondence, general', '3 years', 'Letters and email from the public.'],
    ['Correspondence, post-demolition', '5 years', ''],
    ['Field inspection reports', 'Disposition of property + 5 years', 'Also published in demolition packets.'],
    ['Field inspection notebooks', '10 years', 'Inspector working notes.'],
    ['Utility coordination orders', '3 years', 'Shutoff and reconnection orders.'],
    ['Board meeting recordings', '5 years', 'Approved minutes are kept permanently.'],
    ['Survey photographs', 'Until superseded by next survey', ''],
  ].map(([a, b, c]) => html`<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`);
  const body = html`<h1>Records retention schedule</h1>
<p>Approved by the Kessler County Records Commission. Records are destroyed at the end of their retention period unless subject to a hold.</p>
<table><thead><tr><th scope="col">Series</th><th scope="col">Retention</th><th scope="col">Notes</th></tr></thead><tbody>${rows}</tbody></table>
<p><a href="/records">Make a request</a></p>`;
  return sitePage({ title: 'Records retention schedule', current: '/records', body });
}

export function requestsList(ctx) {
  const rows = [...ctx.state.requests].reverse().map((r) => html`<tr><td><a href="/records/requests/${r.id}">#${r.id}</a></td><td>${SERIES[r.series]}</td><td>${r.subject}</td><td>${fmtIso(r.from)} – ${fmtIso(r.to)}</td><td>${statusLabel(r)}</td></tr>`);
  const body = html`<h1>My requests</h1>
${rows.length ? html`<table><thead><tr><th scope="col">Request</th><th scope="col">Series</th><th scope="col">Subject</th><th scope="col">Period</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table>`
    : html`<p>You haven't made any requests from this computer.</p>`}
<p><a href="/records">Make a request</a></p>`;
  return sitePage({ title: 'My requests', current: '/records', body });
}

function statusLabel(r) {
  if (r.status === 'received') return 'Received – in progress';
  if (r.status === 'fulfilled') return 'Fulfilled';
  return 'Closed – no responsive records';
}

export function voicemailBlock(ctx, id, { heading = 'h2' } = {}) {
  const parts = [];
  let title;
  if (id === 'vm-today') {
    const v = String(ctx.state.flags.vm_today_generated || 'hold-nocard').split('-');
    const intro = ctx.doc('records', 'vm-today-intro');
    title = intro.meta.title;
    parts.push(intro.body, ctx.doc('records', `vm-today-${v[0]}`).body);
    if (v[1] === 'card') parts.push(ctx.doc('records', 'vm-today-card').body);
    parts.push(ctx.doc('records', 'vm-today-body').body);
  } else {
    const doc = ctx.doc('records', id);
    title = doc.meta.title;
    parts.push(doc.body);
  }
  const audio = ctx.audioFor ? ctx.audioFor(id) : null;
  const H = heading;
  return html`<section class="recording" aria-label="${ctx.plain(title)}">
${raw(`<${H}>`)}${ctx.text(title)}${raw(`</${H}>`)}
${audio ? html`<audio controls preload="none" src="${audio}"></audio>` : ''}
<details${raw(audio ? '' : ' open')}><summary>Transcript (automatic)</summary>${ctx.md(parts.join('\n\n'))}</details>
</section>`;
}

export function requestPage(ctx, id) {
  const r = ctx.state.requests.find((x) => x.id === id);
  if (!r) return null;
  if (r.status !== 'received') markOpened(ctx.state, ctx.now, `rr-${r.id}`);
  let resp;
  if (r.status === 'received') {
    resp = html`<p>Your request has been received and is being processed. Most requests are filled the same day. This page will show the response when it is ready.</p>`;
  } else if (r.status === 'none' && r.series === 'inspections') {
    // Closed files' inspection reports are published in the demolition packets; open files' are not released.
    resp = html`<div class="letter-reply"><p>Dear requester,</p><p>We searched field inspection reports for “${r.subject}” made between ${fmtIso(r.from)} and ${fmtIso(r.to)} and found no releasable records. Inspection reports on properties that have been demolished are published with each packet in the <a href="/demolition/archive">Demolition Archive</a>. Reports on open files are not released.</p><p>Records Officer, Kessler County Land Bank</p></div>`;
  } else if (r.status === 'none' && r.series === 'photos') {
    // Survey photographs are kept until superseded (records schedule); the current cycle's are in the survey portal.
    resp = html`<div class="letter-reply"><p>Dear requester,</p><p>Survey photographs are kept until they are superseded by the next survey, and earlier cycles are not retained. Photographs from the current survey cycle are not released through the Records Center; registered survey volunteers can view them in the survey portal.</p><p>Records Officer, Kessler County Land Bank</p></div>`;
  } else if (r.status === 'none') {
    resp = html`<div class="letter-reply"><p>Dear requester,</p><p>We searched ${SERIES[r.series].toLowerCase()} for “${r.subject}” made between ${fmtIso(r.from)} and ${fmtIso(r.to)} and found no responsive records.</p><p>Records Officer, Kessler County Land Bank</p></div>`;
  } else {
    resp = html`<div class="letter-reply"><p>Dear requester,</p><p>Enclosed are ${r.items.length} responsive record${r.items.length === 1 ? '' : 's'}: front-desk telephone messages concerning “${r.subject}” made between ${fmtIso(r.from)} and ${fmtIso(r.to)}. Recordings are provided with automatic transcripts.</p><p>Records Officer, Kessler County Land Bank</p></div>
${r.items.map((it) => voicemailBlock(ctx, it, { heading: 'h2' }))}`;
  }
  const body = html`<h1>Request #${r.id}</h1>
<table class="facts"><tr><th scope="row">Series</th><td>${SERIES[r.series]}</td></tr>
<tr><th scope="row">Subject</th><td>${r.subject}</td></tr>
<tr><th scope="row">Period</th><td>${fmtIso(r.from)} – ${fmtIso(r.to)}</td></tr>
<tr><th scope="row">Status</th><td data-request-status="${r.status}">${statusLabel(r)}</td></tr></table>
${resp}
<p><a href="/records/requests">All my requests</a></p>`;
  return sitePage({ title: `Request #${r.id}`, current: '/records', body });
}

function fmtIso(s) {
  const [y, m, d] = s.split('-').map(Number);
  return fmt.short({ y, m, d });
}

// ------------------------------------------------------------ preferences

export function preferencesPage(ctx, stage) {
  let body;
  if (stage === 'confirm') {
    body = html`<h1>Clear saved data</h1>
<p class="notice">This will remove everything this website has saved on this computer: your volunteer registration, ratings, messages, case work and records requests. It can't be undone.</p>
<form method="post" action="/preferences/reset" class="stack">
<label><input type="checkbox" name="sure" value="yes" required> I understand that all saved data will be removed.</label>
<button type="submit" class="danger">Clear all saved data</button>
</form>
<p><a href="/preferences">Cancel</a></p>`;
  } else if (stage === 'done') {
    body = html`<h1>Saved data cleared</h1><p>All data saved by this website on this computer has been removed.</p><p><a href="/">Go to the home page</a></p>`;
  } else {
    body = html`<h1>Site preferences</h1>
<h2>Text size</h2>
<p>Choose a text size for this website on this computer.</p>
<div class="textsize" role="group" aria-label="Text size"><button type="button" data-textsize="1">Standard</button> <button type="button" data-textsize="1.15">Large</button> <button type="button" data-textsize="1.3">Larger</button></div>
<h2>Sound</h2>
<p>This website can play quiet ambient sound and a chime when a portal message arrives. Recordings and video play only when you press play.</p>
<div class="textsize" role="group" aria-label="Sound"><button type="button" data-sound="on">On</button> <button type="button" data-sound="off">Off</button></div>
<p class="small" data-sound-state></p>
<h2>Saved data</h2>
<p>This website saves your volunteer portal data on this computer (see <a href="/privacy">Privacy</a>). You can clear it and start again.</p>
<form method="get" action="/preferences/reset"><button type="submit">Clear saved data…</button></form>`;
  }
  return sitePage({ title: 'Site preferences', current: '', body });
}

export function notFound() {
  const body = html`<h1>Page not found</h1>
<p>We couldn't find that page. It may have moved, or the address may be mistyped.</p>
<ul><li><a href="/">Home</a></li><li><a href="/property-search">Property Search</a></li><li><a href="/survey">Volunteer portal</a></li></ul>`;
  return sitePage({ title: 'Page not found', current: '', body });
}

export function serverTrouble() {
  const body = html`<h1>Something went wrong</h1><p>We're sorry, this page couldn't be loaded. Please try again in a moment.</p><p><a href="/">Home</a></p>`;
  return sitePage({ title: 'Something went wrong', current: '', body });
}
