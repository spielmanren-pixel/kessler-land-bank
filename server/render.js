// HTML rendering helpers: escaping, a small Markdown subset for content files,
// token substitution and the two page layouts (public site, volunteer portal).

import fs from 'node:fs';
import path from 'node:path';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// Tagged template: interpolations are escaped unless wrapped with raw().
export class Raw { constructor(s) { this.s = String(s); } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((str, i) => {
    out += str;
    if (i < vals.length) out += piece(vals[i]);
  });
  return raw(out);
}
function piece(v) {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(piece).join('');
  if (v instanceof Raw) return v.s;
  return esc(v);
}

// ------------------------------------------------------------ content files

const cache = new Map();
export function readText(file) {
  if (!cache.has(file)) cache.set(file, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
  return cache.get(file);
}

// "front matter" (key: value lines between --- fences) + body.
export function parseDoc(text) {
  const meta = {};
  let body = text;
  if (text.startsWith('---\n')) {
    const end = text.indexOf('\n---\n', 4);
    if (end > 0) {
      for (const line of text.slice(4, end).split('\n')) {
        const m = /^([\w-]+):\s*(.*)$/.exec(line);
        if (m) meta[m[1]] = m[2];
      }
      body = text.slice(end + 5);
    }
  }
  return { meta, body };
}

// Multi-document files: blocks start with "=== key"; optional "key: value"
// lines follow until the first blank line.
export function parseMulti(text) {
  const docs = {};
  const parts = text.split(/^=== /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const key = part.slice(0, nl).trim();
    let rest = part.slice(nl + 1);
    const meta = {};
    for (;;) {
      const m = /^([\w-]+): (.*)\n/.exec(rest);
      if (!m) break;
      meta[m[1]] = m[2];
      rest = rest.slice(m[0].length);
    }
    docs[key] = { meta, body: rest.replace(/^\n+/, '').replace(/\s+$/, '') };
  }
  return docs;
}

export function loadMulti(file) {
  const k = `multi:${file}`;
  if (!cache.has(k)) cache.set(k, parseMulti(readText(file)));
  return cache.get(k);
}

export function clearCache() { cache.clear(); }

// ---------------------------------------------------------------- tokens
// {{fn arg arg}} resolved by ctx.token(fn, args). Values are inserted after
// Markdown rendering, escaped, so player-entered text can never become markup.

export function withTokens(text, tokenFn, renderFn) {
  const vals = [];
  const marked = text.replace(/\{\{([^}]+)\}\}/g, (_, expr) => {
    const [fn, ...args] = expr.trim().split(/\s+/);
    const v = tokenFn(fn, args);
    vals.push(v);
    return `\u0001${vals.length - 1}\u0002`;
  });
  const out = renderFn(marked);
  return out.replace(/\u0001(\d+)\u0002/g, (_, i) => {
    const v = vals[+i];
    return v instanceof Raw ? v.s : esc(v);
  });
}

// ---------------------------------------------------------------- markdown

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => `<a href="${href}">${txt}</a>`);
  t = t.replace(/ {2}\n|\\\n/g, '<br>\n');
  return t;
}

const PRE_KINDS = new Set(['report', 'directory', 'receipt', 'notice', 'note', 'ledger']);

export function markdown(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    const fence = /^```(\w*)\s*(.*)$/.exec(line);
    if (fence) {
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) { buf.push(lines[i]); i += 1; }
      i += 1;
      const kind = fence[1] || 'pre';
      const cap = fence[2] ? `<figcaption class="doc-desc">${inline(fence[2])}</figcaption>` : '';
      if (kind === 'pre') out.push(`<pre>${esc(buf.join('\n'))}</pre>`);
      else if (PRE_KINDS.has(kind)) out.push(`<figure class="doc doc-${kind}">${cap}<pre>${esc(buf.join('\n'))}</pre></figure>`);
      else out.push(`<figure class="doc doc-${kind}">${cap}<div class="doc-body">${buf.map((l) => (l.trim() ? `<p>${inline(l)}</p>` : '')).join('')}</div></figure>`);
      continue;
    }
    const h = /^(#{1,4}) (.*)$/.exec(line);
    if (h) {
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`);
      i += 1;
      continue;
    }
    if (line.startsWith('<')) {
      const buf = [];
      while (i < lines.length && lines[i].trim()) { buf.push(lines[i]); i += 1; }
      out.push(buf.join('\n'));
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        let item = lines[i].slice(2);
        i += 1;
        while (i < lines.length && /^ {2,}\S/.test(lines[i])) { item += `\n${lines[i].trim()}`; i += 1; }
        items.push(`<li>${inline(item)}</li>`);
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\d+\. /, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    if (line.startsWith('> ')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>')) { buf.push(lines[i].replace(/^> ?/, '')); i += 1; }
      out.push(`<blockquote>${markdown(buf.join('\n'))}</blockquote>`);
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i]); i += 1; }
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push(`<table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${
        body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4} |```|[-*] |\d+\. |> |\|)/.test(lines[i])) {
      buf.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }
  return out.join('\n');
}

// ------------------------------------------------------------------ layouts

const SITE_NAV = [
  ['/', 'Home'], ['/about', 'About'], ['/programs', 'Programs'], ['/property-search', 'Property Search'],
  ['/demolition', 'Demolition'], ['/records', 'Records'], ['/news', 'News'], ['/contact', 'Contact'],
];

function head(title) {
  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="/static/css/site.css">
<link rel="icon" href="/static/img/favicon.svg" type="image/svg+xml">
<script src="/static/js/site.js" defer></script>
</head>`;
}

function footer() {
  return html`<footer class="site-footer">
<div class="wrap">
<p><strong>Kessler County Land Reutilization Corporation</strong> · 220 W. Main St., Ardell, OH 44649 · (330) 555-0100</p>
<p class="small">Office hours Monday–Friday, 8:30 AM – 4:30 PM. The Kessler County Land Bank is a nonprofit community improvement corporation organized under Ohio Revised Code Chapter 1724.</p>
<ul class="footer-links">
<li><a href="/inherited-a-house">Inherited a house?</a></li>
<li><a href="/survey">Volunteer portal</a></li>
<li><a href="/privacy">Privacy</a></li>
<li><a href="/accessibility">Accessibility</a></li>
<li><a href="/preferences">Site preferences</a></li>
</ul>
</div>
</footer>`;
}

export function sitePage({ title, current, body, wide = false }) {
  const nav = SITE_NAV.map(([href, label]) => html`<li><a href="${href}"${raw(current === href ? ' aria-current="page"' : '')}>${label}</a></li>`);
  return html`${head(`${title} | Kessler County Land Bank`)}
<body class="site">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap header-row">
<a class="brand" href="/"><img src="/static/img/logo.svg" alt="" width="44" height="44"><span><span class="brand-name">Kessler County Land Bank</span><span class="brand-sub">Kessler County Land Reutilization Corporation</span></span></a>
<form class="header-search" action="/property-search" method="get" role="search"><label for="hs" class="visually-hidden">Search properties</label><input id="hs" name="q" placeholder="Address or parcel number"><button type="submit">Search</button></form>
</div>
<nav class="site-nav" aria-label="Main"><ul class="wrap">${nav}</ul></nav>
</header>
<main id="main" class="wrap${wide ? ' wide' : ''}" tabindex="-1">
${body}
</main>
${footer()}
</body>
</html>`.s;
}

export function portalPage({ title, current, body, state, unread = 0 }) {
  const reg = state.flags.registered;
  const links = reg ? [
    ['/survey', 'Dashboard'],
    ['/survey/guide', 'Rating guide'],
    ['/survey/messages', `Messages${unread ? ` (${unread})` : ''}`],
    ...(state.flags.screening_enabled ? [['/survey/screening', 'Dispute screening']] : []),
    ['/survey/help', 'Help Center'],
  ] : [['/survey', 'Volunteer'], ['/survey/help', 'Help Center']];
  const nav = links.map(([href, label]) => html`<li><a href="${href}"${raw(current === href ? ' aria-current="page"' : '')}${raw(href === '/survey/messages' ? ' data-unread-link' : '')}>${label}</a></li>`);
  return html`${head(`${title} | Parcel Condition Survey`)}
<body class="portal">
<a class="skip" href="#main">Skip to content</a>
<header class="portal-header">
<div class="wrap header-row">
<a class="brand" href="/survey"><img src="/static/img/logo.svg" alt="" width="36" height="36"><span><span class="brand-name">Parcel Condition Survey</span><span class="brand-sub">Volunteer portal · Kessler County Land Bank</span></span></a>
${reg ? html`<p class="whoami">Signed in as <strong>${state.flags.volunteer_name}</strong></p>` : ''}
</div>
<nav class="portal-nav" aria-label="Portal"><ul class="wrap">${nav}<li class="back"><a href="/">Land bank home</a></li></ul></nav>
</header>
<div class="wrap"><p class="pulse" data-pulse role="status" aria-live="polite"></p></div>
<main id="main" class="wrap" tabindex="-1">
${body}
</main>
${footer()}
</body>
</html>`.s;
}

export function readDocFile(dir, name) {
  const file = path.join(dir, `${name}.md`);
  if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(file)) return null;
  return parseDoc(readText(file));
}
