import { describe, expect, it } from 'vitest';
import type { DeviceInfo } from '../src/shared/types';
import {
  checkTargetSafety,
  sanitizeFilenamePart,
  validateCommandInput,
  validateHostPort,
  validateSettingsPatch
} from '../src/shared/validation';
import { isSafeZipEntry } from '../src/main/zipSafety';

const adbDev: DeviceInfo = {
  serial: 'ADB123',
  mode: 'adb',
  transport: 'adb',
  model: 'Pixel 8'
};

const fbDev1: DeviceInfo = {
  serial: 'FB001',
  mode: 'fastboot',
  transport: 'fastboot',
  model: 'OnePlus 12'
};

const fbDev2: DeviceInfo = {
  serial: 'FB002',
  mode: 'fastboot',
  transport: 'fastboot',
  model: 'Pixel 7'
};

describe('validation & security', () => {
  it('validates settings patches strictly and clamps poll intervals', () => {
    const clean = validateSettingsPatch({
      language: 'ru',
      uiStyle: 'glass',
      theme: 'hacked',
      pollIntervalMs: 250,
      autoTargetDevice: false,
      unknownKey: 'drop-me'
    });
    expect(clean).toEqual({
      language: 'ru',
      uiStyle: 'glass',
      pollIntervalMs: 1500,
      autoTargetDevice: false
    });
  });

  it('rejects empty, oversized, or null-byte command strings', () => {
    expect(validateCommandInput('   ').ok).toBe(false);
    expect(validateCommandInput('adb devices\0').ok).toBe(false);
    expect(validateCommandInput('a'.repeat(5000)).ok).toBe(false);
    expect(validateCommandInput('  fastboot erase frp  ')).toEqual({
      ok: true,
      command: 'fastboot erase frp'
    });
  });

  it('sanitizes wireless ADB serials in screenshot filenames', () => {
    expect(sanitizeFilenamePart('192.168.1.42:5555')).toBe('192.168.1.42_5555');
    expect(sanitizeFilenamePart('../evil/name*?.png')).toBe('__evil_name_.png');
  });

  it('blocks Zip-Slip archive traversal paths', () => {
    const base = '/tmp/droiddeck';
    expect(isSafeZipEntry(base, 'platform-tools/adb')).toBe(true);
    expect(isSafeZipEntry(base, '../outside.exe')).toBe(false);
    expect(isSafeZipEntry(base, 'platform-tools/../../etc/passwd')).toBe(false);
  });

  it('validates wireless ADB host:port values', () => {
    expect(validateHostPort('192.168.1.42:5555')).toBe(true);
    expect(validateHostPort('[fe80::1]:5555')).toBe(true);
    expect(validateHostPort('-flag:5555')).toBe(false);
    expect(validateHostPort('192.168.1.42')).toBe(false);
    expect(validateHostPort('192.168.1.42:99999')).toBe(false);
  });

  it('enforces target safety for destructive commands across multiple devices', () => {
    // Ambiguous multiple fastboot devices without autoTarget or -s
    expect(
      checkTargetSafety({
        tool: 'fastboot',
        isDestructive: true,
        isGlobalCommand: false,
        hasExplicitTarget: false,
        autoTargetDevice: false,
        selectedSerial: null,
        devices: [fbDev1, fbDev2]
      })
    ).toEqual({ ok: false, reason: 'ambiguous_multiple_devices' });

    // Auto-target injects selected serial safely
    expect(
      checkTargetSafety({
        tool: 'fastboot',
        isDestructive: true,
        isGlobalCommand: false,
        hasExplicitTarget: false,
        autoTargetDevice: true,
        selectedSerial: 'FB002',
        devices: [adbDev, fbDev1, fbDev2]
      })
    ).toEqual({ ok: true, targetDevice: fbDev2, injectSerial: 'FB002' });

    // Explicit -s to disconnected device is blocked for destructive operations
    expect(
      checkTargetSafety({
        tool: 'fastboot',
        isDestructive: true,
        isGlobalCommand: false,
        hasExplicitTarget: true,
        explicitSerial: 'MISSING99',
        autoTargetDevice: true,
        selectedSerial: 'FB001',
        devices: [fbDev1]
      })
    ).toEqual({ ok: false, reason: 'target_disconnected' });
  });
});
