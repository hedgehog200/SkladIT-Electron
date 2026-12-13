import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { Store } from '../../backend/src/store';

const isSmoke = process.env.SKLAD_SMOKE === '1';
const devUrl = process.env.SKLAD_DEV_URL;

let mainWindow: BrowserWindow | null = null;
let store: Store;

app.setName('SkladIT');

function resolveUiPath(): string {
  // build/electron/src -> ../../.. = корень проекта (и корень app.asar в сборке)
  return path.join(__dirname, '../../../frontend/dist/index.html');
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: '#0a0e14',
    title: 'Склад ИТ-активов — ООО «Смешнявки»',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  win.once('ready-to-show', () => {
    if (!isSmoke) win.show();
  });

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  // Не даём увести окно на сторонний ресурс.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());

  // F12 / Ctrl+Shift+I — инструменты разработчика, Ctrl+R — перезагрузка.
  win.webContents.on('before-input-event', (_event, input) => {
    const ctrl = input.control || input.meta;
    if (input.key === 'F12' || (ctrl && input.shift && input.key.toLowerCase() === 'i')) {
      win.webContents.toggleDevTools();
    }
    if (ctrl && input.key.toLowerCase() === 'r') {
      win.webContents.reload();
    }
  });

  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    const uiPath = resolveUiPath();
    if (!fs.existsSync(uiPath)) {
      void win.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            `<body style="font-family:Segoe UI,sans-serif;background:#0a0e14;color:#e6edf3;padding:40px">
               <h2>Интерфейс не собран</h2>
               <p>Выполните <code>npm run build:ui</code> и запустите приложение снова.</p>
               <p style="color:#8b98a5">Ожидался файл: ${uiPath}</p>
             </body>`,
          ),
      );
    } else {
      void win.loadFile(uiPath);
    }
  }

  return win;
}

function registerIpc(): void {
  ipcMain.handle('core:getState', () => store.getState());

  ipcMain.handle('core:dispatch', (_event, op: unknown, payload: unknown) => {
    if (typeof op !== 'string' || op.length === 0) {
      return { ok: false, error: 'Некорректная операция.' };
    }
    return store.dispatch(op, payload ?? {});
  });

  ipcMain.handle('core:check', () => store.check());

  ipcMain.handle('core:info', () => ({
    dataFile: store.getDataFile(),
    version: app.getVersion(),
  }));

  ipcMain.handle('core:exportCsv', async () => {
    const csv = store.exportCsv();
    const options = {
      title: 'Экспорт реестра в CSV',
      defaultPath: path.join(app.getPath('documents'), 'SkladIT_реестр.csv'),
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, options)
      : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) return { ok: false, canceled: true };

    try {
      // BOM — чтобы Excel корректно открыл кириллицу.
      fs.writeFileSync(result.filePath, '\uFEFF' + csv, 'utf-8');
      return { ok: true, path: result.filePath };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
}

function runSmoke(win: BrowserWindow): void {
  win.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) console.error('[renderer]', message);
  });
  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('[smoke] renderer gone:', details.reason);
    app.exit(1);
  });

  win.webContents.once('did-finish-load', async () => {
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const dir = path.join(process.cwd(), '.smoke');
    fs.mkdirSync(dir, { recursive: true });

    await wait(1200);
    win.showInactive();
    await wait(300);

    try {
      const tabs = 7;
      for (let i = 0; i < tabs; i += 1) {
        await win.webContents.executeJavaScript(
          `document.querySelectorAll('.nav-item')[${i}]?.click(); true;`,
          true,
        );
        await wait(1100);
        const image = await win.webContents.capturePage();
        const file = path.join(dir, i === 0 ? 'print.png' : `tab-${i}.png`);
        fs.writeFileSync(file, image.toPNG());

        if (i === 1) {
          // Проверяем модальную форму добавления актива.
          await win.webContents.executeJavaScript(
            `document.querySelector('.view-head .btn-primary')?.click(); true;`,
            true,
          );
          await wait(500);
          const hasModal = await win.webContents.executeJavaScript(`!!document.querySelector('.modal')`, true);
          console.log('[smoke] asset modal open:', hasModal);
          const modal = await win.webContents.capturePage();
          fs.writeFileSync(path.join(dir, 'modal-asset.png'), modal.toPNG());
          await win.webContents.executeJavaScript(
            `document.querySelector('.modal-foot .btn-ghost')?.click(); true;`,
            true,
          );
          await wait(300);
        }
      }
      console.log('[smoke] screenshots saved to', dir);
      app.exit(0);
    } catch (e) {
      console.error('[smoke] capture failed:', e);
      app.exit(1);
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    const dataDir = path.join(app.getPath('userData'), 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

    store = new Store(dataDir);
    registerIpc();

    mainWindow = createWindow();
    if (isSmoke) runSmoke(mainWindow);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
