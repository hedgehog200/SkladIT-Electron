import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const root = process.cwd();
const electronBinary = require('electron');
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const url = 'http://localhost:5173';

const vite = spawn(process.execPath, [viteBin, 'frontend', '--port', '5173', '--strictPort'], {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

let electron = null;
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (electron && !electron.killed) electron.kill();
  if (!vite.killed) vite.kill();
  setTimeout(() => process.exit(code), 150);
}

async function waitForServer(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      /* сервер ещё поднимается */
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return false;
}

vite.on('exit', code => {
  if (!electron) stop(code ?? 1);
});

const ready = await waitForServer();
if (!ready) {
  console.error('Vite dev server не запустился за 30 секунд.');
  stop(1);
} else {
  console.log(`UI dev server: ${url} — запускаю Electron...`);
  electron = spawn(electronBinary, ['.'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, SKLAD_DEV_URL: url },
  });
  electron.on('exit', code => stop(code ?? 0));
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
