// Server-owned save file: the single source of truth for progress.
// Versioned, written atomically (temp file + rename), migrated when older,
// backed up and replaced with a fresh save when unreadable (DEV_DIRECTIVE §21.6).

import fs from 'node:fs';
import path from 'node:path';
import { newState, SAVE_VERSION } from './state.js';

// Migrations from version n to n+1. None exist yet: version 1 is the first
// released format. Tests inject a synthetic migration to exercise the path.
export const MIGRATIONS = {};

export function validate(s) {
  return !!(s && typeof s === 'object' && Number.isInteger(s.version)
    && typeof s.t0 === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.t0)
    && typeof s.t0_ts === 'number'
    && s.flags && typeof s.flags === 'object'
    && s.opened && typeof s.opened === 'object'
    && Array.isArray(s.messages) && Array.isArray(s.pending)
    && Array.isArray(s.requests) && Array.isArray(s.calls));
}

export function migrate(s, migrations = MIGRATIONS, target = SAVE_VERSION) {
  let cur = s;
  while (cur.version < target) {
    const step = migrations[cur.version];
    if (!step) throw new Error(`no migration from version ${cur.version}`);
    cur = step(cur);
  }
  return cur;
}

export class SaveStore {
  constructor(file, { migrations = MIGRATIONS, version = SAVE_VERSION } = {}) {
    this.file = file;
    this.migrations = migrations;
    this.version = version;
  }

  // Returns { state, event } where event is null, 'new', 'migrated' or 'recovered'.
  load(now) {
    let raw;
    try {
      raw = fs.readFileSync(this.file, 'utf8');
    } catch (e) {
      if (e.code === 'ENOENT') return { state: this.fresh(now), event: 'new' };
      throw e;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
      if (!validate(parsed)) throw new Error('invalid');
      if (parsed.version > this.version) throw new Error('newer');
    } catch {
      return { state: this.recover(now, raw), event: 'recovered' };
    }
    if (parsed.version < this.version) {
      try {
        this.backup(raw, 'pre-migration');
        const m = migrate(parsed, this.migrations, this.version);
        if (!validate(m)) throw new Error('invalid after migration');
        this.write(m);
        return { state: m, event: 'migrated' };
      } catch {
        return { state: this.recover(now, raw), event: 'recovered' };
      }
    }
    return { state: parsed, event: null };
  }

  fresh(now) {
    const s = newState(now);
    this.write(s);
    return s;
  }

  recover(now, raw) {
    this.backup(raw, 'unreadable');
    const s = newState(now);
    s.notices.push('recovered');
    this.write(s);
    return s;
  }

  backup(raw, tag) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dir = path.dirname(this.file);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `save.${tag}.${stamp}.json`), raw ?? '');
  }

  write(state) {
    const dir = path.dirname(this.file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, `.save.${process.pid}.${Date.now()}.tmp`);
    const fd = fs.openSync(tmp, 'w');
    try {
      fs.writeSync(fd, JSON.stringify(state));
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    // rename over the old file is atomic on POSIX and replaces on Windows.
    let tries = 0;
    for (;;) {
      try {
        fs.renameSync(tmp, this.file);
        return;
      } catch (e) {
        // Windows can briefly lock the target (antivirus, indexer): retry.
        tries += 1;
        if (tries > 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) {
          try { fs.unlinkSync(tmp); } catch { /* ignore */ }
          throw e;
        }
        const until = Date.now() + 25 * tries;
        while (Date.now() < until) { /* short wait */ }
      }
    }
  }

  reset(now) {
    const s = newState(now);
    this.write(s);
    return s;
  }
}
