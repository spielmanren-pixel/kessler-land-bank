// Checks the game's download page for a newer version and installs it (O3, D-024).
// Run by the Start Game launchers before the game starts. This is the only part of
// the game that uses the internet; the game itself never does. Any failure (offline,
// slow, unexpected download) just starts the installed version. Saves are never touched.
// Usage: node server/update.js [--check-only]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEEP = new Set(['saves', 'runtime', '.update-new', '.update-old']); // never replaced
const say = (m) => process.stdout.write(`  ${m}\n`);

export function newer(a, b) { // is version a newer than b?
  const pa = String(a).split('.').map(Number); const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0; const y = pb[i] || 0;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (x !== y) return x > y;
  }
  return false;
}

// Minimal tar reader: returns [{ name, type: 'file'|'dir', mode, data }].
export function untar(buf) {
  const out = []; let off = 0; let longName = null; let paxPath = null;
  const str = (b) => b.toString('utf8').replace(/\0.*$/s, '');
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    let name = str(h.subarray(0, 100));
    const prefix = str(h.subarray(345, 500));
    if (prefix) name = `${prefix}/${name}`;
    const size = parseInt(str(h.subarray(124, 136)).trim() || '0', 8);
    const mode = parseInt(str(h.subarray(100, 108)).trim() || '644', 8);
    const type = String.fromCharCode(h[156] || 48);
    const data = buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === 'L') { longName = str(data); continue; }
    if (type === 'x') { const m = /\d+ path=([^\n]*)\n/.exec(data.toString('utf8')); paxPath = m ? m[1] : null; continue; }
    if (type === 'g') continue;
    name = paxPath || longName || name; paxPath = null; longName = null;
    if (type === '0' || type === '\0' || type === '7') out.push({ name, type: 'file', mode, data });
    else if (type === '5') out.push({ name, type: 'dir', mode, data: null });
  }
  return out;
}

// Writes the archive (top folder stripped) into dir. Refuses unsafe paths.
export function extract(entries, dir) {
  for (const e of entries) {
    const rel = e.name.split('/').slice(1).join('/');
    if (!rel) continue;
    if (rel.split('/').some((p) => p === '..') || path.isAbsolute(rel)) throw new Error('unsafe path');
    const to = path.join(dir, rel);
    if (e.type === 'dir') { fs.mkdirSync(to, { recursive: true }); continue; }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, e.data, { mode: e.mode & 0o111 ? 0o755 : 0o644 });
  }
}

// Swaps the new files into place by renaming (safe for running launch scripts),
// keeping saves/ and runtime/. Puts everything back if a rename fails.
export function install(root, fresh) {
  const old = path.join(root, '.update-old');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old);
  const moved = []; const added = [];
  try {
    const names = new Set([...fs.readdirSync(fresh), ...fs.readdirSync(root)]);
    for (const n of names) {
      if (KEEP.has(n)) continue;
      const cur = path.join(root, n); const nxt = path.join(fresh, n);
      const hasCur = fs.existsSync(cur); const hasNxt = fs.existsSync(nxt);
      if (hasCur && hasNxt && fs.statSync(cur).isFile() && fs.readFileSync(cur).equals(fs.readFileSync(nxt))) continue;
      if (hasCur && !hasNxt && !isPackaged(root, n)) continue; // a file the player put here
      if (hasCur) { fs.renameSync(cur, path.join(old, n)); moved.push(n); }
      if (hasNxt) { fs.renameSync(nxt, cur); added.push(n); }
    }
  } catch (e) {
    for (const n of added) { try { fs.renameSync(path.join(root, n), path.join(fresh, n)); } catch { /* keep going */ } }
    for (const n of moved) { try { fs.renameSync(path.join(old, n), path.join(root, n)); } catch { /* keep going */ } }
    throw e;
  }
}

function isPackaged(root, name) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).files.includes(name); } catch { return false; }
}

async function running() {
  try {
    const info = JSON.parse(fs.readFileSync(path.join(ROOT, 'saves', 'server.json'), 'utf8'));
    const r = await fetch(`http://127.0.0.1:${info.port}/__alive?token=${encodeURIComponent(info.token)}`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch { return false; }
}

async function main() {
  for (const d of ['.update-old', '.update-new']) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
  let local;
  try { local = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')); } catch { return; }
  if (!/^[\w.-]+\/[\w.-]+$/.test(local.updates || '') || await running()) return;
  const branch = local.branch || 'main';
  let remote;
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${local.updates}/${branch}/version.json`, { signal: AbortSignal.timeout(6000), cache: 'no-store' });
    if (!r.ok) return;
    remote = await r.json();
  } catch { say('Could not check for updates (no internet?). Starting the game you have.'); return; }
  if (!newer(remote.version, local.version)) return;
  if (process.argv.includes('--check-only')) { say(`Version ${remote.version} is available.`); return; }
  say(`A new version of the game (${remote.version}) is available. Downloading it now.`);
  say('Your progress is kept. This can take a few minutes; please keep this window open.');
  const fresh = path.join(ROOT, '.update-new');
  try {
    const r = await fetch(`https://codeload.github.com/${local.updates}/tar.gz/refs/heads/${branch}`, { signal: AbortSignal.timeout(15 * 60000) });
    if (!r.ok) throw new Error(`download ${r.status}`);
    const entries = untar(zlib.gunzipSync(Buffer.from(await r.arrayBuffer())));
    fs.mkdirSync(fresh);
    extract(entries, fresh);
    const got = JSON.parse(fs.readFileSync(path.join(fresh, 'version.json'), 'utf8'));
    if (got.version !== remote.version || !fs.existsSync(path.join(fresh, 'server', 'main.js'))) throw new Error('unexpected download');
    install(ROOT, fresh);
    say(`Updated to version ${got.version}.`);
  } catch (e) {
    say(`The update did not finish (${e.message}). Starting the game you have.`);
  } finally {
    fs.rmSync(fresh, { recursive: true, force: true });
    try { fs.rmSync(path.join(ROOT, '.update-old'), { recursive: true, force: true }); } catch { /* next start */ }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {}).finally(() => process.exit(0));
}
