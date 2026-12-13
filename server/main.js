// Starts the game server on 127.0.0.1 and opens the browser.
// Usage: node server/main.js [--no-open] [--port N]
// If the game is already running, opens the browser on it and exits.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAVES = path.join(ROOT, 'saves');
const RUNFILE = path.join(SAVES, 'server.json');
const DEFAULT_PORT = 47318;
const PORT_TRIES = 20;

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
const portArg = args.indexOf('--port');
const basePort = portArg >= 0 ? Number(args[portArg + 1]) : DEFAULT_PORT;
const timeScale = Number(process.env.ARG_DEV_TIME_SCALE || 1); // development only: multiplies in-game delays (0.05 = 20x sooner)

function say(msg) { process.stdout.write(`${msg}\n`); }

function openBrowser(url) {
  if (noOpen) return;
  try {
    let child;
    if (process.platform === 'win32') child = spawn('cmd', ['/c', 'start', '""', url], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true });
    else if (process.platform === 'darwin') child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    else child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    child.on('error', () => say(`Open this address in your browser: ${url}`));
    child.unref();
  } catch {
    say(`Open this address in your browser: ${url}`);
  }
}

async function alreadyRunning() {
  let info;
  try { info = JSON.parse(fs.readFileSync(RUNFILE, 'utf8')); } catch { return null; }
  try {
    const r = await fetch(`http://127.0.0.1:${info.port}/__alive?token=${encodeURIComponent(info.token)}`, { signal: AbortSignal.timeout(1500) });
    if (r.ok) return info;
  } catch { /* not running */ }
  return null;
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (e) => { server.off('listening', onOk); reject(e); };
    const onOk = () => { server.off('error', onError); resolve(); };
    server.once('error', onError);
    server.once('listening', onOk);
    server.listen(port, '127.0.0.1');
  });
}

async function main() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) {
    say(`The game needs Node.js version 18 or newer (this computer has ${process.versions.node}). See README.md, "Installing Node.js".`);
    process.exit(1);
  }
  fs.mkdirSync(SAVES, { recursive: true });
  const running = await alreadyRunning();
  if (running) {
    const url = `http://127.0.0.1:${running.port}/`;
    say(`The game is already running at ${url}`);
    say('Opening it in your browser.');
    openBrowser(`${url}start`);
    process.exitCode = 3; // tells the launcher not to wait
    return;
  }

  const token = crypto.randomBytes(16).toString('hex');
  let server;
  const stop = () => {
    try { if (fs.existsSync(RUNFILE) && JSON.parse(fs.readFileSync(RUNFILE, 'utf8')).token === token) fs.unlinkSync(RUNFILE); } catch { /* ignore */ }
    if (server) {
      server.close(() => process.exit(0));
      server.closeAllConnections?.();
    }
    setTimeout(() => process.exit(0), 1500).unref();
  };
  const app = createApp({ root: ROOT, savePath: path.join(SAVES, 'save.json'), timeScale, stopToken: token, onStop: stop });
  server = http.createServer(app.handler);
  server.on('clientError', (err, socket) => { socket.destroy(); });

  let port = null;
  for (let i = 0; i < PORT_TRIES; i += 1) {
    try {
      await listen(server, basePort + i);
      port = basePort + i;
      break;
    } catch (e) {
      if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e;
    }
  }
  if (!port) {
    say('The game could not start: no free local port was found. Close other programs and try again.');
    process.exit(1);
  }
  fs.writeFileSync(RUNFILE, JSON.stringify({ port, pid: process.pid, token }));
  const url = `http://127.0.0.1:${port}/`;
  say('');
  say('  The game is running.');
  say(`  Address: ${url}`);
  say('  To stop it, close this window or use the Stop Game launcher.');
  say('');
  openBrowser(`${url}start`);

  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
    try { process.on(sig, stop); } catch { /* signal not supported */ }
  }
  process.on('exit', () => {
    try { if (fs.existsSync(RUNFILE) && JSON.parse(fs.readFileSync(RUNFILE, 'utf8')).token === token) fs.unlinkSync(RUNFILE); } catch { /* ignore */ }
  });
}

main().catch((e) => {
  say(`The game could not start: ${e && e.message ? e.message : e}`);
  process.exit(1);
});
