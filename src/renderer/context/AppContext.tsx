import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDictionary, type TranslationDict } from '../../shared/i18n';
import type {
  AppSettings,
  BatteryHistoryPoint,
  CommandExitEvent,
  CommandOutputChunk,
  DeviceInfo,
  PlatformToolsProgress,
  ToolStatus
} from '../../shared/types';
import type { DroidDeckApi } from '../../preload';

declare global {
  interface Window {
    droiddeck: DroidDeckApi;
  }
}

export type ActiveTab = 'dashboard' | 'console' | 'tools' | 'settings';

export interface ConsoleEntry {
  id: string;
  command: string;
  chunks: Array<{ stream: 'stdout' | 'stderr' | 'system'; text: string }>;
  exitCode?: number | null;
  durationMs?: number;
  cancelled?: boolean;
  running: boolean;
}

interface AppContextValue {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  t: TranslationDict;
  tools: ToolStatus;
  refreshTools: () => Promise<void>;
  toolsProgress: PlatformToolsProgress | null;
  installPlatformTools: () => Promise<void>;
  devices: DeviceInfo[];
  batteryHistory: Record<string, BatteryHistoryPoint[]>;
  selectedSerial: string | null;
  setSelectedSerial: (serial: string | null) => void;
  selectedDevice: DeviceInfo | null;
  refreshDevices: () => Promise<void>;
  consoleEntries: ConsoleEntry[];
  activeRunId: string | null;
  executeCommand: (rawCommand: string, options?: { switchToConsole?: boolean }) => Promise<void>;
  cancelActiveCommand: () => Promise<void>;
  clearConsole: () => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ru',
  theme: 'dark',
  accent: 'teal',
  pollIntervalMs: 2000,
  autoTargetDevice: true,
  customAdbPath: '',
  customFastbootPath: ''
};

const DEFAULT_TOOLS: ToolStatus = {
  adbPath: null,
  fastbootPath: null,
  adbVersion: null,
  fastbootVersion: null,
  bundledInstalled: false,
  platform: 'win32'
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [tools, setTools] = useState<ToolStatus>(DEFAULT_TOOLS);
  const [toolsProgress, setToolsProgress] = useState<PlatformToolsProgress | null>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [batteryHistory, setBatteryHistory] = useState<Record<string, BatteryHistoryPoint[]>>({});
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const applyThemeAttributes = useCallback((s: AppSettings) => {
    const resolvedTheme =
      s.theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : s.theme;
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-accent', s.accent);
  }, []);

  const refreshTools = useCallback(async () => {
    if (!window.droiddeck) return;
    const status = await window.droiddeck.getToolsStatus();
    setTools(status);
  }, []);

  useEffect(() => {
    if (!window.droiddeck) return;

    void window.droiddeck.getSettings().then((loaded) => {
      setSettings(loaded);
      applyThemeAttributes(loaded);
    });

    void refreshTools();

    void window.droiddeck.getDevicesSnapshot().then((snap) => {
      setDevices(snap.devices);
      setBatteryHistory(snap.history);
      if (snap.devices.length > 0) {
        setSelectedSerial((prev) => prev ?? snap.devices[0].serial);
      }
    });

    const unsubDevices = window.droiddeck.onDevicesUpdate((payload) => {
      setDevices(payload.devices);
      setBatteryHistory(payload.history);
      setSelectedSerial((prev) => {
        if (prev && payload.devices.some((d) => d.serial === prev)) return prev;
        return payload.devices[0]?.serial ?? null;
      });
    });

    const unsubOutput = window.droiddeck.onCommandOutput((chunk: CommandOutputChunk) => {
      setConsoleEntries((prev) =>
        prev.map((entry) =>
          entry.id === chunk.runId
            ? { ...entry, chunks: [...entry.chunks, { stream: chunk.stream, text: chunk.text }] }
            : entry
        )
      );
    });

    const unsubExit = window.droiddeck.onCommandExit((ev: CommandExitEvent) => {
      setActiveRunId((curr) => (curr === ev.runId ? null : curr));
      setConsoleEntries((prev) =>
        prev.map((entry) =>
          entry.id === ev.runId
            ? {
                ...entry,
                running: false,
                exitCode: ev.code,
                durationMs: ev.durationMs,
                cancelled: ev.cancelled
              }
            : entry
        )
      );
    });

    const unsubProgress = window.droiddeck.onPlatformToolsProgress((prog) => {
      setToolsProgress(prog);
      if (prog.stage === 'done') {
        void refreshTools();
      }
    });

    return () => {
      unsubDevices();
      unsubOutput();
      unsubExit();
      unsubProgress();
    };
  }, [applyThemeAttributes, refreshTools]);

  useEffect(() => {
    applyThemeAttributes(settings);
  }, [settings, applyThemeAttributes]);

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      applyThemeAttributes(next);
      if (window.droiddeck) {
        const saved = await window.droiddeck.updateSettings(patch);
        setSettings(saved);
        if (patch.customAdbPath !== undefined || patch.customFastbootPath !== undefined) {
          void refreshTools();
        }
      }
    },
    [settings, applyThemeAttributes, refreshTools]
  );

  const installPlatformTools = useCallback(async () => {
    if (!window.droiddeck) return;
    setToolsProgress({ stage: 'downloading', percent: 0 });
    await window.droiddeck.installPlatformTools();
    await refreshTools();
  }, [refreshTools]);

  const refreshDevices = useCallback(async () => {
    if (!window.droiddeck) return;
    await window.droiddeck.refreshDevices();
  }, []);

  const executeCommand = useCallback(
    async (rawCommand: string, options?: { switchToConsole?: boolean }) => {
      const trimmed = rawCommand.trim();
      if (!trimmed || !window.droiddeck) return;
      if (options?.switchToConsole) {
        setActiveTab('console');
      }

      const res = await window.droiddeck.runCommand({
        rawCommand: trimmed,
        selectedSerial,
        autoTargetDevice: settings.autoTargetDevice
      });

      if (res.error) {
        setConsoleEntries((prev) => [
          ...prev,
          {
            id: res.runId,
            command: res.resolvedCommand,
            chunks: [{ stream: 'system', text: `${res.error}\n` }],
            exitCode: 1,
            durationMs: 0,
            running: false
          }
        ]);
        return;
      }

      setActiveRunId(res.runId);
      setConsoleEntries((prev) => [
        ...prev,
        {
          id: res.runId,
          command: res.resolvedCommand,
          chunks: [],
          running: true
        }
      ]);
    },
    [selectedSerial, settings.autoTargetDevice]
  );

  const cancelActiveCommand = useCallback(async () => {
    if (!activeRunId || !window.droiddeck) return;
    await window.droiddeck.cancelCommand(activeRunId);
  }, [activeRunId]);

  const clearConsole = useCallback(() => {
    setConsoleEntries([]);
  }, []);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.serial === selectedSerial) ?? devices[0] ?? null,
    [devices, selectedSerial]
  );

  const t = useMemo(() => getDictionary(settings.language), [settings.language]);

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        settings,
        updateSettings,
        t,
        tools,
        refreshTools,
        toolsProgress,
        installPlatformTools,
        devices,
        batteryHistory,
        selectedSerial,
        setSelectedSerial,
        selectedDevice,
        refreshDevices,
        consoleEntries,
        activeRunId,
        executeCommand,
        cancelActiveCommand,
        clearConsole
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
