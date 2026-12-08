import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron';
import path from 'node:path';
import { getToolStatus, invalidateToolStatusCache } from './binaryResolver';
import { CommandRunner } from './commandRunner';
import { DeviceMonitor } from './deviceMonitor';
import { installOfficialPlatformTools } from './platformTools';
import { CommandHistoryStore, SettingsStore } from './settingsStore';
import { sanitizeFilenamePart } from '../shared/validation';

let mainWindow: BrowserWindow | null = null;
let settingsStore: SettingsStore;
let historyStore: CommandHistoryStore;
let monitor: DeviceMonitor;
let runner: CommandRunner;

const isSmokeTest = process.argv.includes('--smoke-test');

function getIconPath(): string {
  return path.join(__dirname, '..', 'build', 'icon.png');
}

function createWindow(): void {
  const settings = settingsStore.get();
  const isDark =
    settings.theme === 'dark' || (settings.theme === 'system' && nativeTheme.shouldUseDarkColors);

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 940,
    minHeight: 620,
    frame: false,
    show: !isSmokeTest,
    backgroundColor: isDark ? '#0f1414' : '#f6faf9',
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Security: deny opening external/popup windows and arbitrary cross-origin navigations
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl && url.startsWith(devUrl)) return;
    if (url.startsWith('file://')) return;
    event.preventDefault();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

  mainWindow.on('minimize', () => monitor.setWindowActive(false));
  mainWindow.on('hide', () => monitor.setWindowActive(false));
  mainWindow.on('restore', () => monitor.setWindowActive(true));
  mainWindow.on('show', () => monitor.setWindowActive(true));
  mainWindow.on('focus', () => monitor.setWindowActive(true));

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  if (isSmokeTest) {
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        const rootLen = await mainWindow?.webContents.executeJavaScript(
          'document.getElementById("root")?.innerHTML.length || 0'
        );
        if (typeof rootLen === 'number' && rootLen > 0) {
          console.log(`SMOKE_TEST_OK rootLen=${rootLen}`);
          app.exit(0);
        } else {
          console.error('SMOKE_TEST_FAIL empty root');
          app.exit(1);
        }
      } catch (err) {
        console.error('SMOKE_TEST_FAIL', err);
        app.exit(1);
      }
    });
    setTimeout(() => {
      console.error('SMOKE_TEST_TIMEOUT');
      app.exit(1);
    }, 15000);
  }
}

function registerIpc(): void {
  ipcMain.handle('settings:get', () => settingsStore.get());

  ipcMain.handle('settings:update', (_event, patch: unknown) => {
    const updated = settingsStore.update(patch);
    monitor.setPollInterval(updated.pollIntervalMs);
    if (
      patch &&
      typeof patch === 'object' &&
      ('customAdbPath' in patch || 'customFastbootPath' in patch)
    ) {
      invalidateToolStatusCache();
      void monitor.pollNow(true);
    }
    return updated;
  });

  ipcMain.handle('history:get', () => historyStore.get());
  ipcMain.handle('history:add', (_event, cmd: unknown) =>
    typeof cmd === 'string' ? historyStore.add(cmd) : historyStore.get()
  );
  ipcMain.handle('history:clear', () => historyStore.clear());

  ipcMain.handle('tools:status', (_event, forceRefresh?: unknown) =>
    getToolStatus(settingsStore.get(), forceRefresh === true)
  );

  ipcMain.handle('tools:install', async () => {
    const result = await installOfficialPlatformTools((progress) => {
      mainWindow?.webContents.send('tools:progress', progress);
    });
    if (result.ok) {
      invalidateToolStatusCache();
      void monitor.pollNow(true);
    }
    return result;
  });

  ipcMain.handle('devices:snapshot', () => monitor.getSnapshot());
  ipcMain.handle('devices:refresh', () => monitor.pollNow(true));

  ipcMain.handle('command:run', (_event, payload: unknown) => {
    if (!payload || typeof payload !== 'object') {
      return { runId: 'invalid', resolvedCommand: '', error: 'Invalid command payload.' };
    }
    const req = payload as Record<string, unknown>;
    return runner.start({
      runId: typeof req.runId === 'string' ? req.runId : undefined,
      rawCommand: typeof req.rawCommand === 'string' ? req.rawCommand : '',
      selectedSerial: typeof req.selectedSerial === 'string' ? req.selectedSerial : null,
      autoTargetDevice: req.autoTargetDevice !== false
    });
  });

  ipcMain.handle('command:cancel', (_event, runId: unknown) =>
    typeof runId === 'string' ? runner.cancel(runId) : false
  );

  ipcMain.handle('tools:screenshot', async (_event, serial: unknown) => {
    if (!mainWindow || typeof serial !== 'string' || !serial.trim()) {
      return { ok: false, error: 'Window or device serial unavailable' };
    }
    const safeSerial = sanitizeFilenamePart(serial.trim());
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Screenshot',
      defaultPath: `screenshot-${safeSerial}-${Date.now()}.png`,
      filters: [{ name: 'PNG Image', extensions: ['png'] }]
    });
    if (canceled || !filePath) {
      return { ok: false };
    }
    const res = await runner.captureScreenshot(serial.trim(), filePath);
    return res.ok ? { ok: true, path: filePath } : res;
  });

  ipcMain.handle('dialog:pickFile', async (_event, options: unknown) => {
    if (!mainWindow || !options || typeof options !== 'object') return null;
    const opt = options as {
      title?: unknown;
      filters?: Array<{ name?: unknown; extensions?: unknown }>;
    };
    const title = typeof opt.title === 'string' ? opt.title.slice(0, 120) : 'Select file';
    const filters = Array.isArray(opt.filters)
      ? opt.filters
          .filter(
            (f): f is { name: string; extensions: string[] } =>
              typeof f?.name === 'string' &&
              Array.isArray(f?.extensions) &&
              f.extensions.every((ext) => typeof ext === 'string')
          )
          .slice(0, 5)
      : [];

    const res = await dialog.showOpenDialog(mainWindow, {
      title,
      properties: ['openFile'],
      filters
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('dialog:saveFile', async (_event, options: unknown) => {
    if (!mainWindow || !options || typeof options !== 'object') return null;
    const opt = options as {
      title?: unknown;
      defaultName?: unknown;
      filters?: Array<{ name?: unknown; extensions?: unknown }>;
    };
    const title = typeof opt.title === 'string' ? opt.title.slice(0, 120) : 'Save file';
    const rawName = typeof opt.defaultName === 'string' ? opt.defaultName.slice(0, 120) : 'backup.img';
    const defaultPath = sanitizeFilenamePart(rawName);
    const filters = Array.isArray(opt.filters)
      ? opt.filters
          .filter(
            (f): f is { name: string; extensions: string[] } =>
              typeof f?.name === 'string' &&
              Array.isArray(f?.extensions) &&
              f.extensions.every((ext) => typeof ext === 'string')
          )
          .slice(0, 5)
      : [];

    const res = await dialog.showSaveDialog(mainWindow, {
      title,
      defaultPath,
      filters
    });
    if (res.canceled || !res.filePath) return null;
    return res.filePath;
  });

  ipcMain.handle('window:action', (_event, action: unknown) => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') {
      mainWindow.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);
}

app.whenReady().then(() => {
  settingsStore = new SettingsStore();
  historyStore = new CommandHistoryStore();

  monitor = new DeviceMonitor(
    () => getToolStatus(settingsStore.get()),
    (devices, history) => {
      mainWindow?.webContents.send('devices:update', { devices, history });
    }
  );

  runner = new CommandRunner(
    () => getToolStatus(settingsStore.get()),
    () => monitor.getSnapshot().devices,
    (paused) => monitor.setPaused(paused),
    () => {
      void monitor.pollNow(true);
    },
    (chunk) => mainWindow?.webContents.send('command:output', chunk),
    (ev) => mainWindow?.webContents.send('command:exit', ev)
  );

  registerIpc();
  createWindow();

  if (!isSmokeTest) {
    monitor.start(settingsStore.get().pollIntervalMs);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  monitor?.stop();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
