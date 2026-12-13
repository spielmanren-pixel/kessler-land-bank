// Server-side answer checks (creator-docs/progression.md §3; ARG_SPEC §10.7).
// The browser never receives anything from this file: only the in-world reply
// that results from a check.

// Normalise free text: accents, case, punctuation and extra spaces ignored.
export function normalize(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokens(s) {
  const n = normalize(s);
  return n ? n.split(' ') : [];
}

// For short exact answers: also drop one leading article.
export function normalizeExact(s) {
  return normalize(s).replace(/^(the|a|an) /, '');
}

const hasWord = (t, ...ws) => ws.some((w) => t.includes(w));
const hasStem = (t, ...stems) => stems.some((s) => t.some((w) => w.startsWith(s)));

// ---------------------------------------------------------------- P1 Callback
// Accepted: digits ending 5550147, area code 330 and a leading 1 optional.
export function checkPhone(input) {
  let d = String(input ?? '').replace(/\D/g, '');
  if (!d) return 'missing';
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (d === '3305550147' || d === '5550147') return 'right';
  return 'wrong';
}

// ------------------------------------------------------------------- P2 Deed
// attachments: array of opened-record ids the player attached.
export function classifyDeed(text, attachments = []) {
  const t = tokens(text);
  const deedAttached = attachments.includes('deed-1971');
  if (hasStem(t, 'surviv')
    || (hasWord(t, 'joint', 'jointly') && (hasWord(t, 'deed', 'lives') || hasStem(t, 'tenan', 'own')))
    || hasStem(t, 'remainder', 'affidavit')
    || (hasStem(t, 'automatic') && hasStem(t, 'own'))) {
    return 'accept';
  }
  if (deedAttached) {
    if (hasStem(t, 'word', 'say', 'said', 'read', 'look', 'line', 'part', 'claus', 'goes', 'went', 'pass',
      'joint', 'own', 'written', 'text', 'paragraph', 'check', 'see', 'wife', 'widow')
      || hasWord(t, 'her', 'she', 'hers')) return 'accept';
    return 'deed_which_part';
  }
  if (hasWord(t, 'deed', 'deeds')) return 'deed_send';
  if (hasStem(t, 'widow', 'wife', 'spous', 'married', 'marri')) return 'widow';
  if (hasStem(t, 'probat')) return 'probate';
  return 'generic';
}

// ------------------------------------------------------------- P3 Two women
export function classifyIdentity(text, attachments = [], fi1421 = '') {
  const t = tokens(text);
  const compact = normalize(text).replace(/ /g, '');
  const fiCompact = normalize(fi1421).replace(/ /g, '');
  const skipAttached = attachments.includes('skiptrace');
  if (hasWord(t, 'george', 'diane') || hasStem(t, 'brunswick', 'wadsworth')) return 'accept';
  if (hasWord(t, 'frank') && hasStem(t, 'skip', 'trace', 'report', 'husband', 'spous', 'marri')) return 'accept';
  if (hasWord(t, '1421') || (fiCompact && compact.includes(fiCompact)) || attachments.includes('packet-1421')) return 'accept';
  if (skipAttached && hasStem(t, 'merg', 'two', 'different', 'wrong', 'mix', 'mistak', 'error', 'confus')) return 'accept';
  if (hasWord(t, '1946', '1951', 'dob', 'id', 'born', 'age', 'old') || hasStem(t, 'birth')) return 'birth';
  if (hasStem(t, 'merg', 'two', 'different', 'wrong', 'mix', 'mistak', 'error', 'confus')) return 'vague';
  if (hasStem(t, 'talk', 'spoke', 'spoken', 'rang', 'called', 'phoned', 'answer') ) return 'talked';
  if (hasWord(t, 'lisa')) return 'lisa';
  return 'generic';
}

// ------------------------------------------------------------- P4 Next door
// fiTable: [{ parcel, number: 'FI-22-0387', address }]
// other: { water: 'UTL-...', photo: 'TA4-...' }
export function classifyCitation(text, fiTable, other = {}) {
  const c = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!c) return { result: 'missing' };
  const strip = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (other.water && c === strip(other.water)) return { result: 'water' };
  if (other.photo && (c === strip(other.photo) || c === strip(other.photo).replace(/^TA4/, ''))) return { result: 'photo' };
  for (const fi of fiTable) {
    const full = strip(fi.number); // FI220387
    const noPrefix = full.replace(/^FI/, ''); // 220387
    const serial = noPrefix.slice(2); // 0387
    if (c === full || c === noPrefix || c === serial || c === `FI${serial}`) {
      return { result: (fi.parcel === '1421' || fi.parcel === '1426') ? 'accept' : 'other_fi', fi };
    }
  }
  // A number inside a longer reply ("FI-25-1162, the one next door"): judge each FI number
  // written in full; the first neighbouring inspection wins, else the first one found.
  if (c.length > 8) {
    const found = [...String(text).toUpperCase().matchAll(/FI\W*(\d{2})\W*(\d{4})/g)]
      .map((m) => fiTable.find((fi) => strip(fi.number) === `FI${m[1]}${m[2]}`)).filter(Boolean);
    const hit = found.find((fi) => fi.parcel === '1421' || fi.parcel === '1426');
    if (hit) return { result: 'accept', fi: hit };
    if (found.length) return { result: 'other_fi', fi: found[0] };
  }
  return { result: 'unknown' };
}

// ------------------------------------------------------ Records Center subject
export function subjectIs1418(subject, parcelNumber) {
  const n = normalize(subject);
  const digits = String(subject ?? '').replace(/\D/g, '');
  if (parcelNumber && digits && digits === parcelNumber.replace(/\D/g, '')) return true;
  return /\b1418\b/.test(n) && /\bdunham\b/.test(n);
}
