import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const root = process.cwd();
const electronBinary = require('electron');
const shot = path.join(root, '.smoke', 'print.png');

fs.rmSync(path.join(root, '.smoke'), { recursive: true, force: true });

const electron = spawn(electronBinary, ['.'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SKLAD_SMOKE: '1' },
});

electron.on('exit', code => {
  if (code !== 0) {
    console.error(`Electron завершился с кодом ${code}.`);
    process.exit(code ?? 1);
  }
  if (!fs.existsSync(shot) || fs.statSync(shot).size < 1000) {
    console.error('Скриншот не создан — интерфейс, скорее всего, не отрисовался.');
    process.exit(1);
  }
  console.log(`OK: интерфейс отрисован, скриншот ${shot}`);
  process.exit(0);
});
