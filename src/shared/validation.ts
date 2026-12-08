import type {
  AccentPalette,
  AppSettings,
  DeviceInfo,
  Locale,
  ThemeMode,
  TransportKind,
  UiStyle
} from './types';

const VALID_LOCALES = new Set<Locale>(['ru', 'en']);
const VALID_THEMES = new Set<ThemeMode>(['system', 'dark', 'light']);
const VALID_ACCENTS = new Set<AccentPalette>(['teal', 'blue', 'sage', 'rose', 'mono']);
const VALID_STYLES = new Set<UiStyle>(['md3', 'miuix', 'glass']);

/**
 * Strictly allowlist and sanitize incoming settings patches from IPC.
 */
export function validateSettingsPatch(raw: unknown): Partial<AppSettings> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const input = raw as Record<string, unknown>;
  const patch: Partial<AppSettings> = {};

  if (typeof input.language === 'string' && VALID_LOCALES.has(input.language as Locale)) {
    patch.language = input.language as Locale;
  }
  if (typeof input.theme === 'string' && VALID_THEMES.has(input.theme as ThemeMode)) {
    patch.theme = input.theme as ThemeMode;
  }
  if (typeof input.accent === 'string' && VALID_ACCENTS.has(input.accent as AccentPalette)) {
    patch.accent = input.accent as AccentPalette;
  }
  if (typeof input.uiStyle === 'string' && VALID_STYLES.has(input.uiStyle as UiStyle)) {
    patch.uiStyle = input.uiStyle as UiStyle;
  }
  if (typeof input.pollIntervalMs === 'number' && Number.isFinite(input.pollIntervalMs)) {
    patch.pollIntervalMs = Math.max(1500, Math.min(15000, Math.round(input.pollIntervalMs)));
  }
  if (typeof input.autoTargetDevice === 'boolean') {
    patch.autoTargetDevice = input.autoTargetDevice;
  }
  if (typeof input.customAdbPath === 'string' && !input.customAdbPath.includes('\0')) {
    patch.customAdbPath = input.customAdbPath.trim().slice(0, 512);
  }
  if (typeof input.customFastbootPath === 'string' && !input.customFastbootPath.includes('\0')) {
    patch.customFastbootPath = input.customFastbootPath.trim().slice(0, 512);
  }

  return patch;
}

/**
 * Validate raw command input before parsing or spawning.
 */
export function validateCommandInput(
  raw: unknown
): { ok: true; command: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Command must be a string.' };
  }
  if (raw.includes('\0')) {
    return { ok: false, error: 'Command contains invalid null bytes.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Command is empty.' };
  }
  if (trimmed.length > 4096) {
    return { ok: false, error: 'Command exceeds maximum length (4096 chars).' };
  }
  return { ok: true, command: trimmed };
}

/**
 * Replace Windows/POSIX reserved filename characters (including `:` from Wi-Fi ADB serials).
 */
export function sanitizeFilenamePart(value: string): string {
  const cleaned = value
    .replace(/\.\.+/g, '_')
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
    .replace(/\.+$/g, '');
  return cleaned || 'device';
}

/**
 * Validate `host:port` (IPv4, hostname, or `[IPv6]:port`) for Wireless ADB.
 */
export function validateHostPort(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed) || trimmed.startsWith('-')) return false;

  const ipv6Match = /^\[([0-9a-fA-F:]+)\]:(\d{1,5})$/.exec(trimmed);
  if (ipv6Match) {
    const port = Number(ipv6Match[2]);
    return port >= 1 && port <= 65535;
  }

  const hostPortMatch = /^([a-zA-Z0-9.-]+):(\d{1,5})$/.exec(trimmed);
  if (!hostPortMatch) return false;
  const host = hostPortMatch[1];
  const port = Number(hostPortMatch[2]);
  if (port < 1 || port > 65535) return false;
  if (host.startsWith('-') || host.startsWith('.') || host.endsWith('.')) return false;
  return true;
}

export type TargetSafetyResult =
  | { ok: true; targetDevice: DeviceInfo | null; injectSerial: string | null }
  | {
      ok: false;
      reason: 'no_matching_device' | 'ambiguous_multiple_devices' | 'target_disconnected';
    };

/**
 * Verify device targeting safety before executing adb/fastboot commands,
 * especially destructive writes/erases across multiple connected devices.
 */
export function checkTargetSafety(params: {
  tool: TransportKind;
  isDestructive: boolean;
  isGlobalCommand: boolean;
  hasExplicitTarget: boolean;
  explicitSerial?: string | null;
  autoTargetDevice: boolean;
  selectedSerial: string | null;
  devices: DeviceInfo[];
}): TargetSafetyResult {
  const matchingDevices = params.devices.filter((d) => d.transport === params.tool);

  if (params.hasExplicitTarget) {
    if (params.explicitSerial) {
      const explicitDev = matchingDevices.find((d) => d.serial === params.explicitSerial) ?? null;
      if (params.isDestructive && !explicitDev) {
        return { ok: false, reason: 'target_disconnected' };
      }
      return { ok: true, targetDevice: explicitDev, injectSerial: null };
    }
    return { ok: true, targetDevice: null, injectSerial: null };
  }

  if (params.isGlobalCommand) {
    return { ok: true, targetDevice: null, injectSerial: null };
  }

  const selectedMatch = params.selectedSerial
    ? matchingDevices.find((d) => d.serial === params.selectedSerial) ?? null
    : null;

  if (params.autoTargetDevice && selectedMatch) {
    return { ok: true, targetDevice: selectedMatch, injectSerial: selectedMatch.serial };
  }

  if (params.isDestructive) {
    if (matchingDevices.length === 0) {
      return { ok: false, reason: 'no_matching_device' };
    }
    if (matchingDevices.length > 1) {
      return { ok: false, reason: 'ambiguous_multiple_devices' };
    }
    // Single matching device even with autoTarget off
    return { ok: true, targetDevice: matchingDevices[0], injectSerial: null };
  }

  return { ok: true, targetDevice: selectedMatch ?? matchingDevices[0] ?? null, injectSerial: null };
}
