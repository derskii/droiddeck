import type { BatteryTelemetry, DeviceMode, OutputLineTone } from './types';

export interface ParsedAdbDeviceLine {
  serial: string;
  mode: DeviceMode;
  product?: string;
  model?: string;
  codename?: string;
}

export interface ParsedFastbootDeviceLine {
  serial: string;
  mode: DeviceMode;
}

const BATTERY_STATUS_MAP: Record<string, string> = {
  '1': 'unknown',
  '2': 'charging',
  '3': 'discharging',
  '4': 'not_charging',
  '5': 'full'
};

const BATTERY_HEALTH_MAP: Record<string, string> = {
  '1': 'unknown',
  '2': 'good',
  '3': 'overheat',
  '4': 'dead',
  '5': 'over_voltage',
  '6': 'unspecified_failure',
  '7': 'cold'
};

/**
 * Parse output of `adb devices -l`, ignoring daemon startup notices.
 */
export function parseAdbDevices(stdout: string): ParsedAdbDeviceLine[] {
  const results: ParsedAdbDeviceLine[] = [];
  const lines = stdout.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('List of devices')) continue;
    if (line.startsWith('* daemon')) continue;

    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;

    const serial = parts[0];
    const state = parts[1];
    let mode: DeviceMode;
    switch (state) {
      case 'device':
        mode = 'adb';
        break;
      case 'recovery':
        mode = 'recovery';
        break;
      case 'sideload':
        mode = 'sideload';
        break;
      case 'unauthorized':
        mode = 'unauthorized';
        break;
      case 'offline':
        mode = 'offline';
        break;
      default:
        continue;
    }

    const entry: ParsedAdbDeviceLine = { serial, mode };
    for (const token of parts.slice(2)) {
      const idx = token.indexOf(':');
      if (idx === -1) continue;
      const key = token.slice(0, idx);
      const val = token.slice(idx + 1).replace(/_/g, ' ');
      if (key === 'product') entry.product = val;
      else if (key === 'model') entry.model = val;
      else if (key === 'device') entry.codename = val;
    }

    results.push(entry);
  }

  return results;
}

/**
 * Parse output of `fastboot devices`.
 */
export function parseFastbootDevices(stdout: string): ParsedFastbootDeviceLine[] {
  const results: ParsedFastbootDeviceLine[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\S+)\s+(fastboot|fastbootd)\b/i.exec(line);
    if (!match) continue;
    results.push({
      serial: match[1],
      mode: match[2].toLowerCase() === 'fastbootd' ? 'fastbootd' : 'fastboot'
    });
  }
  return results;
}

/**
 * Parse `adb shell getprop` lines of shape `[key]: [value]`.
 */
export function parseGetprop(stdout: string): Record<string, string> {
  const props: Record<string, string> = {};
  for (const rawLine of stdout.split(/\r?\n/)) {
    const match = /^\[([^\]]+)\]:\s*\[([^\]]*)\]/.exec(rawLine.trim());
    if (match) {
      props[match[1]] = match[2];
    }
  }
  return props;
}

/**
 * Parse `adb shell dumpsys battery` output into normalized telemetry.
 */
export function parseDumpsysBattery(stdout: string, now = Date.now()): BatteryTelemetry {
  const map: Record<string, string> = {};
  for (const rawLine of stdout.split(/\r?\n/)) {
    const idx = rawLine.indexOf(':');
    if (idx === -1) continue;
    const key = rawLine.slice(0, idx).trim().toLowerCase();
    const value = rawLine.slice(idx + 1).trim();
    if (key) map[key] = value;
  }

  const ac = map['ac powered'] === 'true';
  const usb = map['usb powered'] === 'true';
  const wireless = map['wireless powered'] === 'true';
  const dock = map['dock powered'] === 'true';

  const pluggedSources: string[] = [];
  if (ac) pluggedSources.push('AC');
  if (usb) pluggedSources.push('USB');
  if (wireless) pluggedSources.push('Wireless');
  if (dock) pluggedSources.push('Dock');

  const rawLevel = Number(map['level']);
  const rawScale = Number(map['scale'] || '100');
  const level =
    Number.isFinite(rawLevel) && Number.isFinite(rawScale) && rawScale > 0
      ? Math.round((rawLevel / rawScale) * 100)
      : undefined;

  const rawTemp = Number(map['temperature']);
  const temperatureC = Number.isFinite(rawTemp) ? Math.round(rawTemp) / 10 : undefined;

  const rawVoltage = Number(map['voltage']);
  let voltageMv: number | undefined;
  if (Number.isFinite(rawVoltage) && rawVoltage > 0) {
    // Some kernels report uV (>100_000) instead of mV (~4200)
    voltageMv = rawVoltage > 100000 ? Math.round(rawVoltage / 1000) : Math.round(rawVoltage);
  }

  const statusCode = map['status'];
  const healthCode = map['health'];

  return {
    available: level !== undefined || voltageMv !== undefined || temperatureC !== undefined,
    source: 'adb',
    level,
    status: BATTERY_STATUS_MAP[statusCode] ?? (statusCode || undefined),
    health: BATTERY_HEALTH_MAP[healthCode] ?? (healthCode || undefined),
    temperatureC,
    voltageMv,
    plugged: pluggedSources.length > 0 ? pluggedSources.join(' + ') : 'battery',
    technology: map['technology'] || undefined,
    updatedAt: now
  };
}

/**
 * Parse batched sysfs battery metrics formatted as `key=value`.
 */
export function parseSysfsBattery(stdout: string): {
  currentMa?: number;
  cycleCount?: number;
  chargeCounterMah?: number;
} {
  const values: Record<string, number> = {};
  for (const rawLine of stdout.split(/\r?\n/)) {
    const idx = rawLine.indexOf('=');
    if (idx === -1) continue;
    const key = rawLine.slice(0, idx).trim();
    const num = Number(rawLine.slice(idx + 1).trim());
    if (key && Number.isFinite(num)) {
      values[key] = num;
    }
  }

  let currentMa: number | undefined;
  if (values['current_now'] !== undefined) {
    const raw = values['current_now'];
    // Sysfs current_now is typically in microamperes (e.g. 850000 or -420000).
    currentMa = Math.abs(raw) > 25000 ? Math.round(raw / 1000) : Math.round(raw);
  }

  let chargeCounterMah: number | undefined;
  if (values['charge_counter'] !== undefined && values['charge_counter'] > 0) {
    const raw = values['charge_counter'];
    chargeCounterMah = raw > 50000 ? Math.round(raw / 1000) : Math.round(raw);
  }

  const cycleCount =
    values['cycle_count'] !== undefined && values['cycle_count'] >= 0
      ? Math.round(values['cycle_count'])
      : undefined;

  return { currentMa, cycleCount, chargeCounterMah };
}

/**
 * Parse combined stdout+stderr from `fastboot getvar`.
 */
export function parseFastbootVars(output: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const rawLine of output.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^Finished\.\s*Total time:/i.test(trimmed)) continue;
    if (/^getvar:/i.test(trimmed)) continue;

    const cleaned = trimmed.replace(/^\(bootloader\)\s*/i, '');
    const idx = cleaned.indexOf(':');
    if (idx === -1) continue;

    const key = cleaned.slice(0, idx).trim();
    const val = cleaned.slice(idx + 1).trim();
    if (key) {
      vars[key] = val;
    }
  }
  return vars;
}

/**
 * Normalize fastboot battery-voltage string (`4120mV`, `4.12V`, `4120000uV`, `4120`).
 */
export function parseBatteryVoltageMv(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;

  const numMatch = /^(-?\d+(?:\.\d+)?)\s*(uv|mv|v)?$/.exec(trimmed);
  if (!numMatch) return undefined;

  const num = Number(numMatch[1]);
  const unit = numMatch[2];
  if (!Number.isFinite(num) || num <= 0) return undefined;

  if (unit === 'v') return Math.round(num * 1000);
  if (unit === 'uv') return Math.round(num / 1000);
  if (unit === 'mv') return Math.round(num);

  // Unitless heuristics
  if (num < 20) return Math.round(num * 1000);
  if (num > 100000) return Math.round(num / 1000);
  return Math.round(num);
}

const ERROR_LINE_RE =
  /(\berror:|\bfailed\b|failure\s*\[|exception|permission denied|cannot load|no such file|device .* not found|no devices\/emulators found|protocol fault|status read failed|usb write failed|unauthorized|remote: '.*(fail|not allowed|denied|error))/i;

const WARN_LINE_RE =
  /(\bwarning\b|\bwarn\b|waiting for any device|deprecated|< waiting for|\boffline\b)/i;

const SUCCESS_LINE_RE =
  /(\bokay\b|\bsuccess\b|finished\.\s*total time:|performing streamed install|erasing\s+'|writing\s+'|sending\s+')/i;

/**
 * Classify a single line of adb/fastboot output for clear visual highlighting.
 */
export function classifyOutputLine(
  line: string,
  stream: 'stdout' | 'stderr' | 'system'
): OutputLineTone {
  if (stream === 'system') return 'error';
  if (ERROR_LINE_RE.test(line)) return 'error';
  if (WARN_LINE_RE.test(line)) return 'warn';
  if (SUCCESS_LINE_RE.test(line)) return 'success';
  if (line.trimStart().startsWith('(bootloader)')) return 'meta';
  if (stream === 'stderr' && line.trim()) return 'normal';
  return 'normal';
}

/**
 * Detect whether command output indicates USB disconnection during execution.
 */
export function detectDisconnectError(text: string): boolean {
  return /(device '.*' not found|no devices\/emulators found|device offline|status read failed|usb write failed|protocol fault|broken pipe)/i.test(
    text
  );
}
