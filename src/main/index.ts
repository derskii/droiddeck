import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron';
import path from 'node:path';
import { getToolStatus } from './binaryResolver';
import { CommandRunner } from './commandRunner';
import { DeviceMonitor } from './deviceMonitor';
import { installOfficialPlatformTools } from './platformTools';
import { SettingsStore } from './settingsStore';
import type { AppSettings } from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let settingsStore: SettingsStore;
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
    width: 1180,
    height: 760,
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
      sandbox: false
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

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

  ipcMain.handle('settings:update', (_event, patch: Partial<AppSettings>) => {
    const updated = settingsStore.update(patch);
    monitor.setPollInterval(updated.pollIntervalMs);
    if (patch.customAdbPath !== undefined || patch.customFastbootPath !== undefined) {
      void monitor.pollNow(true);
    }
    return updated;
  });

  ipcMain.handle('tools:status', () => getToolStatus(settingsStore.get()));

  ipcMain.handle('tools:install', async () => {
    const result = await installOfficialPlatformTools((progress) => {
      mainWindow?.webContents.send('tools:progress', progress);
    });
    if (result.ok) {
      void monitor.pollNow(true);
    }
    return result;
  });

  ipcMain.handle('devices:snapshot', () => monitor.getSnapshot());
  ipcMain.handle('devices:refresh', () => monitor.pollNow(true));

  ipcMain.handle(
    'command:run',
    (
      _event,
      payload: { rawCommand: string; selectedSerial: string | null; autoTargetDevice: boolean }
    ) => runner.start(payload)
  );

  ipcMain.handle('command:cancel', (_event, runId: string) => runner.cancel(runId));

  ipcMain.handle('tools:screenshot', async (_event, serial: string) => {
    if (!mainWindow) return { ok: false, error: 'Window unavailable' };
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Screenshot',
      defaultPath: `screenshot-${serial}-${Date.now()}.png`,
      filters: [{ name: 'PNG Image', extensions: ['png'] }]
    });
    if (canceled || !filePath) {
      return { ok: false };
    }
    const res = await runner.captureScreenshot(serial, filePath);
    return res.ok ? { ok: true, path: filePath } : res;
  });

  ipcMain.handle(
    'dialog:pickFile',
    async (
      _event,
      options: { title: string; filters: Array<{ name: string; extensions: string[] }> }
    ) => {
      if (!mainWindow) return null;
      const res = await dialog.showOpenDialog(mainWindow, {
        title: options.title,
        properties: ['openFile'],
        filters: options.filters
      });
      if (res.canceled || res.filePaths.length === 0) return null;
      return res.filePaths[0];
    }
  );

  ipcMain.handle('window:action', (_event, action: 'minimize' | 'maximize' | 'close') => {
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
