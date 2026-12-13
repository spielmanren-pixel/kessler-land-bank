// Date rules (creator-docs/progression.md §10, story-bible.md §6).
// All story dates are derived from T0, the player's first-launch date, so the
// fiction stays consistent whatever year the game is first played.
// Calendar dates are plain {y, m, d} objects (m is 1-12) in the player's local
// calendar. Arithmetic goes through UTC day numbers so DST never shifts a day.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const MON3 = MONTHS.map((m) => m.slice(0, 3));

export function ymd(y, m, d) { return { y, m, d }; }

export function fromDate(date) {
  return ymd(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function dayNumber(c) { return Math.round(Date.UTC(c.y, c.m - 1, c.d) / 86400000); }

export function fromDayNumber(n) {
  const t = new Date(n * 86400000);
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function addDays(c, n) { return fromDayNumber(dayNumber(c) + n); }

export function daysBetween(a, b) { return dayNumber(b) - dayNumber(a); }

function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

export function addMonths(c, n) {
  const total = c.y * 12 + (c.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (total % 12 + 12) % 12 + 1;
  return ymd(y, m, Math.min(c.d, daysInMonth(y, m)));
}

export function cmp(a, b) { return dayNumber(a) - dayNumber(b); }

export function iso(c) {
  return `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}`;
}

export function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const c = ymd(+m[1], +m[2], +m[3]);
  if (c.m < 1 || c.m > 12 || c.d < 1 || c.d > daysInMonth(c.y, c.m)) return null;
  return c;
}

// Display formats used by different in-world systems.
export const fmt = {
  long: (c) => `${MONTHS[c.m - 1]} ${c.d}, ${c.y}`, // "March 6, 2026"
  short: (c) => `${String(c.m).padStart(2, '0')}/${String(c.d).padStart(2, '0')}/${c.y}`, // 03/06/2026
  mon: (c) => `${MON3[c.m - 1]} ${c.d}, ${c.y}`, // Mar 6, 2026
  monthYear: (c) => `${MONTHS[c.m - 1]} ${c.y}`,
  stamp: (c) => `${MON3[c.m - 1].toUpperCase()} ${String(c.d).padStart(2, '0')} ${c.y}`, // MAR 06 2026
  fi: (c) => `${String(c.m).padStart(2, '0')}/${String(c.d).padStart(2, '0')}/${String(c.y).slice(2)}`, // 03/06/26
  yy: (c) => String(c.y).slice(2),
  year: (c) => String(c.y),
};

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// N: the latest 3rd of a month at least 31 days before T0 (31-61 days before).
export function noticeDate(t0) {
  let c = ymd(t0.y, t0.m, 3);
  while (daysBetween(c, t0) < 31) c = addMonths(c, -1);
  return c;
}

// Every dated fact the site shows, computed from T0.
export function storyDates(t0) {
  const N = noticeDate(t0);
  const mo = (n) => addMonths(t0, -n);
  const d = (n) => addDays(t0, -n);
  const dates = {
    t0,
    N,
    call1: addDays(N, 3), // "the 6th"
    call2: addDays(N, 6), // "the 9th"
    letter1Received: addDays(N, 8),
    letter2Received: d(21),
    formLetter: d(20), // Megan's form letter asking for ID: letter 2 date + 1
    heirNotice: d(12),
    letter3Received: d(9),
    lisaEmail: d(9),
    ticketNote: d(8),
    newsletter: d(2),
    cycleOpened: mo(6),
    photo: mo(18),
    waterFlag: mo(14),
    waltMove: mo(22),
    // Field inspections (FI) and demolitions on the 1400 block of Dunham.
    fi: {
      1402: mo(60), 1406: mo(57), 1421: mo(50), 1409: mo(47), 1410: mo(41),
      1414: mo(34), 1433: mo(30), 1429: mo(26), 1426: mo(21), 1437: mo(15),
      2207: mo(44), 1512: mo(38),
    },
    demo: {},
  };
  const demoLag = { 1402: 2, 1406: 1, 1421: 2, 1409: 3, 1410: 2, 1414: 1, 1433: 3, 1429: 2, 1426: 1, 1437: 2, 2207: 2, 1512: 1 };
  for (const [k, v] of Object.entries(dates.fi)) dates.demo[k] = addMonths(v, demoLag[k]);
  // Pattern parcels: gas shutoff the morning after verification.
  dates.shutoff = {};
  for (const k of [1433, 2207, 1512]) dates.shutoff[k] = addDays(dates.fi[k], 1);
  dates.joanAge = t0.y - 1946;
  dates.cycleName = `${t0.m >= 7 ? t0.y : t0.y - 1}–${String((t0.m >= 7 ? t0.y : t0.y - 1) + 1).slice(2)}`;
  return dates;
}

// Wall-clock helpers (local time of the player's computer).
export function clockTime(date) {
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}

export function clock24(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function partOfDay(date) {
  const h = date.getHours();
  if (h < 12) return 'this morning';
  if (h < 17) return 'this afternoon';
  return 'this evening';
}

export function isAfterHours(date) {
  const h = date.getHours();
  return h >= 20 || h < 6;
}

// Regular board meeting shown on the site: third Wednesday of the month four months before T0.
export function boardMeetingFor(t0) {
  const pm = addMonths(t0, -4);
  const firstDow = new Date(Date.UTC(pm.y, pm.m - 1, 1)).getUTCDay();
  return { y: pm.y, m: pm.m, d: 1 + ((3 - firstDow + 7) % 7) + 14 };
}
