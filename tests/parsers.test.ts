import { describe, expect, it } from 'vitest';
import {
  classifyOutputLine,
  detectDisconnectError,
  parseAdbDevices,
  parseBatteryVoltageMv,
  parseDumpsysBattery,
  parseFastbootDevices,
  parseFastbootVars,
  parseGetprop,
  parseSysfsBattery
} from '../src/shared/parsers';

describe('parsers', () => {
  it('parses adb devices -l with daemon startup lines', () => {
    const raw = `
* daemon not running; starting now at tcp:5037
* daemon started successfully
List of devices attached
39141FDH30082A         device product:husky model:Pixel_8_Pro device:husky transport_id:1
ABC12345               unauthorized usb:1-2
`;
    const devices = parseAdbDevices(raw);
    expect(devices).toHaveLength(2);
    expect(devices[0]).toEqual({
      serial: '39141FDH30082A',
      mode: 'adb',
      product: 'husky',
      model: 'Pixel 8 Pro',
      codename: 'husky'
    });
    expect(devices[1]).toEqual({
      serial: 'ABC12345',
      mode: 'unauthorized'
    });
  });

  it('parses fastboot devices output', () => {
    const devices = parseFastbootDevices('28191FDF60019K\tfastboot\n9911AA\tfastbootd\n');
    expect(devices).toEqual([
      { serial: '28191FDF60019K', mode: 'fastboot' },
      { serial: '9911AA', mode: 'fastbootd' }
    ]);
  });

  it('parses dumpsys battery and sysfs telemetry', () => {
    const dumpsys = `
Current Battery Service state:
  AC powered: false
  USB powered: true
  Wireless powered: false
  status: 2
  health: 2
  present: true
  level: 84
  scale: 100
  voltage: 4185
  temperature: 314
  technology: Li-ion
`;
    const parsed = parseDumpsysBattery(dumpsys, 12345);
    expect(parsed).toMatchObject({
      available: true,
      source: 'adb',
      level: 84,
      status: 'charging',
      health: 'good',
      temperatureC: 31.4,
      voltageMv: 4185,
      plugged: 'USB',
      technology: 'Li-ion',
      updatedAt: 12345
    });

    const sysfs = parseSysfsBattery('current_now=1420000\ncycle_count=112\ncharge_counter=4240000\n');
    expect(sysfs).toEqual({
      currentMa: 1420,
      cycleCount: 112,
      chargeCounterMah: 4240
    });
  });

  it('parses fastboot getvar stderr lines and battery voltages', () => {
    const out = `
(bootloader) product: pineapple
(bootloader) unlocked: yes
(bootloader) battery-voltage: 4092mV
(bootloader) battery-soc-ok: yes
Finished. Total time: 0.012s
`;
    const vars = parseFastbootVars(out);
    expect(vars).toEqual({
      product: 'pineapple',
      unlocked: 'yes',
      'battery-voltage': '4092mV',
      'battery-soc-ok': 'yes'
    });

    expect(parseBatteryVoltageMv('4092mV')).toBe(4092);
    expect(parseBatteryVoltageMv('4.12V')).toBe(4120);
    expect(parseBatteryVoltageMv('4150000uV')).toBe(4150);
    expect(parseBatteryVoltageMv('4050')).toBe(4050);
  });

  it('parses getprop output', () => {
    const props = parseGetprop('[ro.product.model]: [Pixel 8 Pro]\n[ro.build.version.release]: [15]\n');
    expect(props['ro.product.model']).toBe('Pixel 8 Pro');
    expect(props['ro.build.version.release']).toBe('15');
  });

  it('classifies console output lines and detects USB disconnect faults', () => {
    expect(classifyOutputLine("Erasing 'frp' OKAY [  0.011s]", 'stderr')).toBe('success');
    expect(classifyOutputLine("FAILED (remote: 'not allowed in locked state')", 'stderr')).toBe('error');
    expect(classifyOutputLine('< waiting for any device >', 'stderr')).toBe('warn');
    expect(classifyOutputLine('(bootloader) unlocked: yes', 'stderr')).toBe('meta');
    expect(detectDisconnectError("adb: error: device '39141FDH' not found")).toBe(true);
    expect(detectDisconnectError('Success')).toBe(false);
  });
});
