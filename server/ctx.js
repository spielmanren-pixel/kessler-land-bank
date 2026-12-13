// Per-request context: story dates from T0, world data, token resolution.

import fs from 'node:fs';
import path from 'node:path';
import { boardMeetingFor,
  storyDates, parseIso, fmt, addDays, addMonths, clockTime, partOfDay, isAfterHours, dayNumber,
} from './dates.js';
import { loadMulti, markdown, withTokens, raw, esc } from './render.js';

export function loadWorld(root) {
  return JSON.parse(fs.readFileSync(path.join(root, 'content', 'world.json'), 'utf8'));
}

export const FI_1418_SERIAL = '1571';

export function makeCtx({ root, state, now, world }) {
  const t0 = parseIso(state.t0);
  const d = storyDates(t0);
  // Extra dates used by public pages and post-ending records.
  Object.assign(d, {
    lisaFollowup: addDays(t0, 2),
    shutoffJoan: addDays(t0, 1),
    demoJoan: addDays(t0, 9),
    sideLotPost: addMonths(t0, -9),
    gardenPost: addMonths(t0, -15),
  });
  // Board meets on the third Wednesday of the month; the plan news post goes up the next day.
  d.boardMeeting = boardMeetingFor(t0);
  d.planPost = addDays(d.boardMeeting, 1);
  const fiTable = Object.entries(world.packets).map(([parcel, p]) => ({
    parcel, address: p.address, number: `FI-${fmt.yy(d.fi[parcel])}-${p.serial}`, date: d.fi[parcel],
  }));
  const fiNumber = (parcel) => {
    if (String(parcel) === '1418') return `FI-${fmt.yy(t0)}-${FI_1418_SERIAL}`;
    return fiTable.find((f) => f.parcel === String(parcel))?.number ?? '';
  };
  const todayNum = dayNumber(parseIso(isoLocal(now)));
  const ctx = {
    root, state, now, world, t0, d, fiTable, fiNumber,
    todayNum,
    vars: {},
    other: { water: world.water_record, photo: world.photo_record },
    parcel1418: world.parcel1418,
    fi1421: fiNumber('1421'),
    dateFrom(key) {
      const fixed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
      if (fixed) return { y: +fixed[1], m: +fixed[2], d: +fixed[3] };
      return key.split('.').reduce((o, k) => (o ? o[k] : undefined), d);
    },
    callTime(id) {
      const c = state.calls.find((x) => x.id === id);
      if (!c) return '';
      const dt = new Date(c.at);
      return `${fmt.short({ y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() })} ${clockTime(dt)}`;
    },
    flagTime(flag) {
      const t = state.times[flag];
      return t ? clockTime(new Date(t)) : '';
    },
    // Has the real calendar reached a story date (post-ending developments)?
    reached(c) { return todayNum >= dayNumber(c); },
    parseDate(s) {
      const c = parseIso(s);
      if (!c || c.y < 1900 || c.y > 2100) return null;
      return { iso: s, ms: new Date(c.y, c.m - 1, c.d).getTime() };
    },
  };
  ctx.token = (fn, args) => tokenValue(ctx, fn, args);
  ctx.md = (text) => raw(withTokens(text, ctx.token, markdown));
  ctx.text = (text) => raw(withTokens(text, ctx.token, esc)); // escaped inline text
  ctx.plain = (text) => String(text).replace(/\{\{([^}]+)\}\}/g, (_, e) => {
    const [fn, ...args] = e.trim().split(/\s+/);
    return String(ctx.token(fn, args));
  });
  ctx.helpDocs = () => loadMulti(path.join(root, 'content', 'text', 'help.md'));
  ctx.doc = (file, key) => loadMulti(path.join(root, 'content', 'text', `${file}.md`))[key];
  return ctx;
}

export function isoLocal(ms) {
  const t = new Date(ms);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function tokenValue(ctx, fn, args) {
  const { state, d, t0 } = ctx;
  switch (fn) {
    case 'name': return state.flags.volunteer_name || 'Volunteer';
    case 'date': {
      const c = ctx.dateFrom(args[0]);
      const f = fmt[args[1] || 'long'];
      return c && f ? f(c) : '';
    }
    case 'year': return String(t0.y + Number(args[0] || 0));
    case 'cycle': return d.cycleName;
    case 'age51': return String(t0.y - 1951);
    case 'fi': return ctx.fiNumber(args[0]);
    case 'misprint': return ctx.world.parcel1418_misprint;
    case 'call': return ctx.callTime(args[0]);
    case 'time': return ctx.flagTime(args[0]);
    case 'part': {
      // Part of day when today's call came in, not when the page is viewed.
      const c = state.calls.find((x) => x.id === 'vm-today');
      return partOfDay(new Date(c ? c.at : ctx.now));
    }
    case 'var': return ctx.vars[args[0]] ?? '';
    case 'citation': return state.flags.p4_citation || '';
    case 'c2note': return state.flags.c2_note ? state.flags.c2_note.toUpperCase() : '(NONE)';
    case 'reportHead': {
      const at = state.times.c2_requested;
      return at && isAfterHours(new Date(at))
        ? 'KCLB FIELD INSPECTION — AFTER-HRS CHECK, EMERG LIST, PER M.K.'
        : 'KCLB FIELD INSPECTION';
    }
    default: return '';
  }
}
