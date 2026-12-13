// Stops a running game server cleanly (used by the Stop Game launchers).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNFILE = path.join(ROOT, 'saves', 'server.json');

async function main() {
  let info;
  try { info = JSON.parse(fs.readFileSync(RUNFILE, 'utf8')); } catch {
    console.log('The game is not running.');
    return;
  }
  try {
    const r = await fetch(`http://127.0.0.1:${info.port}/__stop`, {
      method: 'POST', headers: { 'x-stop-token': info.token }, signal: AbortSignal.timeout(3000),
    });
    if (r.ok) {
      console.log('The game has been stopped. Your progress is saved.');
      return;
    }
  } catch { /* fall through */ }
  // Server not answering: remove the stale marker so the next start is clean.
  try { fs.unlinkSync(RUNFILE); } catch { /* ignore */ }
  console.log('The game is not running.');
}

main();
