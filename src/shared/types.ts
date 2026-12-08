export type DeviceMode =
  | 'adb'
  | 'fastboot'
  | 'fastbootd'
  | 'recovery'
  | 'sideload'
  | 'unauthorized'
  | 'offline';

export type TransportKind = 'adb' | 'fastboot';

export type Locale = 'ru' | 'en';
export type ThemeMode = 'system' | 'dark' | 'light';
export type AccentPalette = 'teal' | 'blue' | 'sage' | 'rose' | 'mono';
export type UiStyle = 'md3' | 'miuix' | 'glass';

export type OutputLineTone = 'normal' | 'error' | 'warn' | 'success' | 'meta';
export type PartitionRisk = 'safe' | 'moderate' | 'critical' | 'fatal';

export interface BatteryTelemetry {
  available: boolean;
  source: TransportKind;
  level?: number;
  status?: string;
  health?: string;
  temperatureC?: number;
  voltageMv?: number;
  currentMa?: number;
  powerW?: number;
  plugged?: string;
  technology?: string;
  cycleCount?: number;
  chargeCounterMah?: number;
  socOk?: boolean;
  updatedAt: number;
}

export interface BatteryHistoryPoint {
  timestamp: number;
  level?: number;
  temperatureC?: number;
  voltageMv?: number;
}

export interface DeviceInfo {
  serial: string;
  mode: DeviceMode;
  transport: TransportKind;
  model?: string;
  manufacturer?: string;
  product?: string;
  codename?: string;
  androidVersion?: string;
  apiLevel?: string;
  securityPatch?: string;
  abi?: string;
  bootloaderVersion?: string;
  unlocked?: boolean | null;
  currentSlot?: string;
  isUserspace?: boolean;
  battery?: BatteryTelemetry;
  fastbootVars?: Record<string, string>;
}

export interface ToolStatus {
  adbPath: string | null;
  fastbootPath: string | null;
  adbVersion: string | null;
  fastbootVersion: string | null;
  bundledInstalled: boolean;
  platform: NodeJS.Platform;
}

export interface AppSettings {
  language: Locale;
  theme: ThemeMode;
  accent: AccentPalette;
  uiStyle: UiStyle;
  pollIntervalMs: number;
  autoTargetDevice: boolean;
  customAdbPath: string;
  customFastbootPath: string;
}

export interface PartitionInfo {
  name: string;
  en: string;
  ru: string;
  detailsEn: string;
  detailsRu: string;
  risk: PartitionRisk;
  caution?: boolean;
  backupable?: boolean;
  backupHintEn?: string;
  backupHintRu?: string;
  commonForErase?: boolean;
  commonForFlash?: boolean;
}

export interface AutocompleteContext {
  selectedDevice?: DeviceInfo | null;
  devices?: DeviceInfo[];
}

export interface AutocompleteSuggestion {
  insertText: string;
  display: string;
  description: string;
  details?: string;
  risk?: PartitionRisk;
  backupable?: boolean;
  backupHint?: string;
  kind: 'tool' | 'subcommand' | 'arg' | 'flag' | 'partition' | 'device';
  dangerous?: boolean;
  deviceHint?: boolean;
  appendSpace: boolean;
}

export interface AutocompleteResult {
  suggestions: AutocompleteSuggestion[];
  ghostSuffix: string;
}

export interface CommandOutputChunk {
  runId: string;
  stream: 'stdout' | 'stderr' | 'system';
  text: string;
}

export interface CommandExitEvent {
  runId: string;
  code: number | null;
  durationMs: number;
  cancelled?: boolean;
  disconnected?: boolean;
}

export interface PlatformToolsProgress {
  stage: 'downloading' | 'extracting' | 'done' | 'error';
  percent: number;
  message?: string;
}
