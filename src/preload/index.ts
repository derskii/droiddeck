import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  AppSettings,
  BatteryHistoryPoint,
  CommandExitEvent,
  CommandOutputChunk,
  DeviceInfo,
  PlatformToolsProgress,
  ToolStatus
} from '../shared/types';

export interface DroidDeckApi {
  getSettings: () => Promise<AppSettings>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  getHistory: () => Promise<string[]>;
  addHistory: (command: string) => Promise<string[]>;
  clearHistory: () => Promise<string[]>;
  getToolsStatus: (forceRefresh?: boolean) => Promise<ToolStatus>;
  installPlatformTools: () => Promise<{ ok: boolean; dir?: string; error?: string }>;
  getDevicesSnapshot: () => Promise<{
    devices: DeviceInfo[];
    history: Record<string, BatteryHistoryPoint[]>;
  }>;
  refreshDevices: () => Promise<void>;
  runCommand: (payload: {
    runId?: string;
    rawCommand: string;
    selectedSerial: string | null;
    autoTargetDevice: boolean;
  }) => Promise<{
    runId: string;
    resolvedCommand: string;
    targetDeviceLabel?: string;
    error?: string;
  }>;
  cancelCommand: (runId: string) => Promise<boolean>;
  captureScreenshot: (serial: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  pickFile: (options: {
    title: string;
    filters: Array<{ name: string; extensions: string[] }>;
  }) => Promise<string | null>;
  saveFile: (options: {
    title: string;
    defaultName: string;
    filters: Array<{ name: string; extensions: string[] }>;
  }) => Promise<string | null>;
  getPathForFile: (file: File) => string;
  windowAction: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
  isMaximized: () => Promise<boolean>;
  onDevicesUpdate: (
    cb: (payload: {
      devices: DeviceInfo[];
      history: Record<string, BatteryHistoryPoint[]>;
    }) => void
  ) => () => void;
  onCommandOutput: (cb: (chunk: CommandOutputChunk) => void) => () => void;
  onCommandExit: (cb: (event: CommandExitEvent) => void) => () => void;
  onPlatformToolsProgress: (cb: (progress: PlatformToolsProgress) => void) => () => void;
  onWindowMaximizeChange: (cb: (maximized: boolean) => void) => () => void;
}

const api: DroidDeckApi = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  getHistory: () => ipcRenderer.invoke('history:get'),
  addHistory: (command) => ipcRenderer.invoke('history:add', command),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  getToolsStatus: (forceRefresh = false) => ipcRenderer.invoke('tools:status', forceRefresh),
  installPlatformTools: () => ipcRenderer.invoke('tools:install'),
  getDevicesSnapshot: () => ipcRenderer.invoke('devices:snapshot'),
  refreshDevices: () => ipcRenderer.invoke('devices:refresh'),
  runCommand: (payload) => ipcRenderer.invoke('command:run', payload),
  cancelCommand: (runId) => ipcRenderer.invoke('command:cancel', runId),
  captureScreenshot: (serial) => ipcRenderer.invoke('tools:screenshot', serial),
  pickFile: (options) => ipcRenderer.invoke('dialog:pickFile', options),
  saveFile: (options) => ipcRenderer.invoke('dialog:saveFile', options),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file.name;
    }
  },
  windowAction: (action) => ipcRenderer.invoke('window:action', action),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onDevicesUpdate: (cb) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: { devices: DeviceInfo[]; history: Record<string, BatteryHistoryPoint[]> }
    ) => cb(payload);
    ipcRenderer.on('devices:update', handler);
    return () => ipcRenderer.removeListener('devices:update', handler);
  },
  onCommandOutput: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: CommandOutputChunk) => cb(chunk);
    ipcRenderer.on('command:output', handler);
    return () => ipcRenderer.removeListener('command:output', handler);
  },
  onCommandExit: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, ev: CommandExitEvent) => cb(ev);
    ipcRenderer.on('command:exit', handler);
    return () => ipcRenderer.removeListener('command:exit', handler);
  },
  onPlatformToolsProgress: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: PlatformToolsProgress) =>
      cb(progress);
    ipcRenderer.on('tools:progress', handler);
    return () => ipcRenderer.removeListener('tools:progress', handler);
  },
  onWindowMaximizeChange: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, maximized: boolean) => cb(maximized);
    ipcRenderer.on('window:maximized', handler);
    return () => ipcRenderer.removeListener('window:maximized', handler);
  }
};

contextBridge.exposeInMainWorld('droiddeck', api);
