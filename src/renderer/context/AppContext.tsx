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
  disconnected?: boolean;
  running: boolean;
}

const MAX_CONSOLE_ENTRIES = 120;
const MAX_ENTRY_CHARS = 200_000;

interface AppContextValue {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  t: TranslationDict;
  tools: ToolStatus;
  refreshTools: (force?: boolean) => Promise<void>;
  toolsProgress: PlatformToolsProgress | null;
  installPlatformTools: () => Promise<void>;
  devices: DeviceInfo[];
  batteryHistory: Record<string, BatteryHistoryPoint[]>;
  selectedSerial: string | null;
  setSelectedSerial: (serial: string | null) => void;
  selectedDevice: DeviceInfo | null;
  refreshDevices: () => Promise<void>;
  commandHistory: string[];
  recordHistory: (cmd: string) => Promise<void>;
  clearCommandHistory: () => Promise<void>;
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
  uiStyle: 'md3',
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

function appendChunkBounded(
  chunks: ConsoleEntry['chunks'],
  next: { stream: 'stdout' | 'stderr' | 'system'; text: string }
): ConsoleEntry['chunks'] {
  const totalChars = chunks.reduce((acc, c) => acc + c.text.length, 0);
  if (totalChars >= MAX_ENTRY_CHARS) return chunks;

  const remaining = MAX_ENTRY_CHARS - totalChars;
  const slicedText = next.text.length > remaining ? `${next.text.slice(0, remaining)}\n...[truncated]` : next.text;

  // Merge consecutive chunks from the same stream to minimize React DOM nodes
  if (chunks.length > 0 && chunks[chunks.length - 1].stream === next.stream) {
    const updated = [...chunks];
    updated[updated.length - 1] = {
      stream: next.stream,
      text: updated[updated.length - 1].text + slicedText
    };
    return updated;
  }

  return [...chunks, { stream: next.stream, text: slicedText }];
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [tools, setTools] = useState<ToolStatus>(DEFAULT_TOOLS);
  const [toolsProgress, setToolsProgress] = useState<PlatformToolsProgress | null>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [batteryHistory, setBatteryHistory] = useState<Record<string, BatteryHistoryPoint[]>>({});
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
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
    document.documentElement.setAttribute('data-style', s.uiStyle ?? 'md3');
  }, []);

  const refreshTools = useCallback(async (force = false) => {
    if (!window.droiddeck) return;
    const status = await window.droiddeck.getToolsStatus(force);
    setTools(status);
  }, []);

  useEffect(() => {
    if (!window.droiddeck) return;

    void window.droiddeck.getSettings().then((loaded) => {
      setSettings(loaded);
      applyThemeAttributes(loaded);
    });

    void window.droiddeck.getHistory().then((hist) => {
      setCommandHistory(hist);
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
      setConsoleEntries((prev) => {
        const idx = prev.findIndex((e) => e.id === chunk.runId);
        if (idx === -1) {
          return [
            ...prev,
            {
              id: chunk.runId,
              command: '…',
              chunks: [{ stream: chunk.stream, text: chunk.text }],
              running: true
            }
          ].slice(-MAX_CONSOLE_ENTRIES);
        }
        return prev.map((entry) =>
          entry.id === chunk.runId
            ? { ...entry, chunks: appendChunkBounded(entry.chunks, chunk) }
            : entry
        );
      });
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
                cancelled: ev.cancelled,
                disconnected: ev.disconnected
              }
            : entry
        )
      );
    });

    const unsubProgress = window.droiddeck.onPlatformToolsProgress((prog) => {
      setToolsProgress(prog);
      if (prog.stage === 'done') {
        void refreshTools(true);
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
          void refreshTools(true);
        }
      }
    },
    [settings, applyThemeAttributes, refreshTools]
  );

  const recordHistory = useCallback(async (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    if (window.droiddeck) {
      const saved = await window.droiddeck.addHistory(trimmed);
      setCommandHistory(saved);
    } else {
      setCommandHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 100));
    }
  }, []);

  const clearCommandHistory = useCallback(async () => {
    if (window.droiddeck) {
      const cleared = await window.droiddeck.clearHistory();
      setCommandHistory(cleared);
    } else {
      setCommandHistory([]);
    }
  }, []);

  const installPlatformTools = useCallback(async () => {
    if (!window.droiddeck) return;
    setToolsProgress({ stage: 'downloading', percent: 0 });
    await window.droiddeck.installPlatformTools();
    await refreshTools(true);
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

      const clientRunId = crypto.randomUUID();
      setActiveRunId(clientRunId);
      setConsoleEntries((prev) =>
        [
          ...prev,
          {
            id: clientRunId,
            command: trimmed,
            chunks: [],
            running: true
          }
        ].slice(-MAX_CONSOLE_ENTRIES)
      );

      const res = await window.droiddeck.runCommand({
        runId: clientRunId,
        rawCommand: trimmed,
        selectedSerial,
        autoTargetDevice: settings.autoTargetDevice
      });

      if (res.error) {
        setActiveRunId((curr) => (curr === clientRunId ? null : curr));
        setConsoleEntries((prev) =>
          prev.map((entry) =>
            entry.id === clientRunId
              ? {
                  ...entry,
                  command: res.resolvedCommand || trimmed,
                  chunks: [{ stream: 'system', text: `${res.error}\n` }],
                  exitCode: 1,
                  durationMs: 0,
                  running: false
                }
              : entry
          )
        );
        return;
      }

      setConsoleEntries((prev) =>
        prev.map((entry) =>
          entry.id === clientRunId ? { ...entry, command: res.resolvedCommand } : entry
        )
      );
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
        commandHistory,
        recordHistory,
        clearCommandHistory,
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
