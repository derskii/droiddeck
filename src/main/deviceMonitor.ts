import { execFile } from 'node:child_process';
import {
  parseAdbDevices,
  parseBatteryVoltageMv,
  parseDumpsysBattery,
  parseFastbootDevices,
  parseFastbootVars,
  parseGetprop,
  parseSysfsBattery
} from '../shared/parsers';
import type {
  BatteryHistoryPoint,
  BatteryTelemetry,
  DeviceInfo,
  ToolStatus
} from '../shared/types';

function execCapture(
  binPath: string,
  args: string[],
  timeout = 3500
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  return new Promise((resolve) => {
    execFile(binPath, args, { windowsHide: true, timeout }, (err, stdout, stderr) => {
      const exitCode =
        err && typeof (err as NodeJS.ErrnoException).code === 'number'
          ? Number((err as NodeJS.ErrnoException).code)
          : err
            ? 1
            : 0;
      resolve({
        stdout: stdout ?? '',
        stderr: stderr ?? '',
        code: exitCode
      });
    });
  });
}

const SYSFS_BATTERY_CMD =
  'for k in current_now cycle_count charge_counter; do ' +
  'p="/sys/class/power_supply/battery/$k"; ' +
  'if [ -r "$p" ]; then echo "$k=$(cat "$p" 2>/dev/null)"; fi; ' +
  'done';

function buildDemoDevices(tick: number): {
  devices: DeviceInfo[];
  history: Record<string, BatteryHistoryPoint[]>;
} {
  const now = Date.now();
  const baseTemp = 31.4 + Math.sin(tick * 0.45) * 0.6;
  const baseVoltage = 4185 + Math.round(Math.cos(tick * 0.35) * 18);
  const currentMa = 1420 + Math.round(Math.sin(tick * 0.5) * 90);
  const powerW = Number(((baseVoltage / 1000) * (currentMa / 1000)).toFixed(2));

  const adbDevice: DeviceInfo = {
    serial: '39141FDH30082A',
    mode: 'adb',
    transport: 'adb',
    manufacturer: 'Google',
    model: 'Pixel 8 Pro',
    product: 'husky',
    codename: 'husky',
    androidVersion: '15',
    apiLevel: '35',
    securityPatch: '2026-11-05',
    abi: 'arm64-v8a',
    battery: {
      available: true,
      source: 'adb',
      level: 84,
      status: 'charging',
      health: 'good',
      temperatureC: Number(baseTemp.toFixed(1)),
      voltageMv: baseVoltage,
      currentMa,
      powerW,
      plugged: 'USB',
      technology: 'Li-ion',
      cycleCount: 112,
      chargeCounterMah: 4240,
      updatedAt: now
    }
  };

  const fastbootDevice: DeviceInfo = {
    serial: '28191FDF60019K',
    mode: 'fastboot',
    transport: 'fastboot',
    model: 'OnePlus 12 (Bootloader)',
    product: 'pineapple',
    codename: 'waffle',
    bootloaderVersion: 'Q_V0002_LA1.0.1',
    unlocked: true,
    currentSlot: 'a',
    isUserspace: false,
    battery: {
      available: true,
      source: 'fastboot',
      voltageMv: 4092,
      socOk: true,
      updatedAt: now
    },
    fastbootVars: {
      product: 'pineapple',
      variant: 'SM8650',
      'version-bootloader': 'Q_V0002_LA1.0.1',
      unlocked: 'yes',
      'current-slot': 'a',
      'slot-count': '2',
      'is-userspace': 'no',
      'battery-voltage': '4092mV',
      'battery-soc-ok': 'yes',
      secure: 'yes',
      'max-download-size': '0x30000000'
    }
  };

  const historyPoints: BatteryHistoryPoint[] = Array.from({ length: 18 }, (_, i) => {
    const idx = i - 17;
    return {
      timestamp: now + idx * 2000,
      level: i < 10 ? 83 : 84,
      temperatureC: Number((30.9 + Math.sin((tick + i) * 0.45) * 0.6).toFixed(1)),
      voltageMv: 4160 + Math.round(Math.cos((tick + i) * 0.35) * 20)
    };
  });

  return {
    devices: [adbDevice, fastbootDevice],
    history: {
      [adbDevice.serial]: historyPoints,
      [fastbootDevice.serial]: [
        { timestamp: now - 4000, voltageMv: 4090 },
        { timestamp: now - 2000, voltageMv: 4091 },
        { timestamp: now, voltageMv: 4092 }
      ]
    }
  };
}

/**
 * Produce a deterministic signature of device states & readings (ignoring updatedAt)
 * so idle polling avoids redundant IPC renders when nothing actually changed.
 */
function buildSnapshotSignature(devices: DeviceInfo[]): string {
  return JSON.stringify(
    devices.map((d) => ({
      ...d,
      battery: d.battery ? { ...d.battery, updatedAt: 0 } : undefined
    }))
  );
}

export class DeviceMonitor {
  private timer: NodeJS.Timeout | null = null;
  private isPolling = false;
  private paused = false;
  private windowActive = true;
  private tickCount = 0;
  private basePollIntervalMs = 2000;
  private adbStaticCache = new Map<string, Partial<DeviceInfo>>();
  private fastbootStaticCache = new Map<string, Partial<DeviceInfo>>();
  private fastbootBatteryCache = new Map<string, BatteryTelemetry>();
  private batteryHistory = new Map<string, BatteryHistoryPoint[]>();
  private lastDevices: DeviceInfo[] = [];
  private lastSignature = '';

  constructor(
    private getTools: () => Promise<ToolStatus>,
    private onUpdate: (devices: DeviceInfo[], history: Record<string, BatteryHistoryPoint[]>) => void
  ) {}

  private effectiveIntervalMs(): number {
    return this.windowActive
      ? this.basePollIntervalMs
      : Math.max(this.basePollIntervalMs * 3, 6000);
  }

  private scheduleTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.timer = setInterval(() => {
      void this.pollNow();
    }, this.effectiveIntervalMs());
  }

  start(pollIntervalMs: number): void {
    this.basePollIntervalMs = pollIntervalMs;
    this.stop();
    void this.pollNow(true);
    this.scheduleTimer();
  }

  setPollInterval(pollIntervalMs: number): void {
    if (this.basePollIntervalMs === pollIntervalMs && this.timer) return;
    this.basePollIntervalMs = pollIntervalMs;
    if (this.timer) {
      this.scheduleTimer();
    }
  }

  setWindowActive(active: boolean): void {
    if (this.windowActive === active) return;
    this.windowActive = active;
    if (this.timer) {
      this.scheduleTimer();
    }
    if (active) {
      void this.pollNow();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getSnapshot(): { devices: DeviceInfo[]; history: Record<string, BatteryHistoryPoint[]> } {
    return {
      devices: this.lastDevices,
      history: Object.fromEntries(this.batteryHistory.entries())
    };
  }

  private pushHistory(serial: string, battery?: BatteryTelemetry): void {
    if (!battery || !battery.available) return;
    const list = this.batteryHistory.get(serial) ?? [];
    list.push({
      timestamp: battery.updatedAt,
      level: battery.level,
      temperatureC: battery.temperatureC,
      voltageMv: battery.voltageMv
    });
    if (list.length > 40) {
      list.splice(0, list.length - 40);
    }
    this.batteryHistory.set(serial, list);
  }

  async pollNow(forceDeep = false): Promise<void> {
    if (this.isPolling || this.paused) return;
    this.isPolling = true;
    this.tickCount++;

    try {
      if (process.env.DROIDDECK_DEMO === '1') {
        const demo = buildDemoDevices(this.tickCount);
        this.lastDevices = demo.devices;
        for (const [k, v] of Object.entries(demo.history)) {
          this.batteryHistory.set(k, v);
        }
        this.lastSignature = buildSnapshotSignature(demo.devices);
        this.onUpdate(demo.devices, Object.fromEntries(this.batteryHistory.entries()));
        return;
      }

      const tools = await this.getTools();
      const [adbRaw, fbRaw] = await Promise.all([
        tools.adbPath ? execCapture(tools.adbPath, ['devices', '-l'], 2500) : Promise.resolve(null),
        tools.fastbootPath ? execCapture(tools.fastbootPath, ['devices'], 2500) : Promise.resolve(null)
      ]);

      const adbEntries = adbRaw ? parseAdbDevices(adbRaw.stdout) : [];
      const fbEntries = fbRaw ? parseFastbootDevices(fbRaw.stdout) : [];

      const activeSerials = new Set<string>([
        ...adbEntries.map((d) => d.serial),
        ...fbEntries.map((d) => d.serial)
      ]);

      for (const key of this.adbStaticCache.keys()) {
        if (!activeSerials.has(key)) this.adbStaticCache.delete(key);
      }
      for (const key of this.fastbootStaticCache.keys()) {
        if (!activeSerials.has(key)) {
          this.fastbootStaticCache.delete(key);
          this.fastbootBatteryCache.delete(key);
        }
      }

      const resolvedDevices: DeviceInfo[] = [];

      if (tools.adbPath) {
        for (const entry of adbEntries) {
          const base: DeviceInfo = {
            serial: entry.serial,
            mode: entry.mode,
            transport: 'adb',
            model: entry.model,
            product: entry.product,
            codename: entry.codename
          };

          if (entry.mode === 'adb') {
            let staticInfo = this.adbStaticCache.get(entry.serial);
            if (!staticInfo || forceDeep) {
              const propRes = await execCapture(tools.adbPath, ['-s', entry.serial, 'shell', 'getprop'], 3000);
              const props = parseGetprop(propRes.stdout);
              staticInfo = {
                manufacturer: props['ro.product.manufacturer'] || undefined,
                model: props['ro.product.model'] || entry.model,
                codename: props['ro.product.device'] || entry.codename,
                product: props['ro.product.name'] || entry.product,
                androidVersion: props['ro.build.version.release'] || undefined,
                apiLevel: props['ro.build.version.sdk'] || undefined,
                securityPatch: props['ro.build.version.security_patch'] || undefined,
                abi: props['ro.product.cpu.abi'] || undefined
              };
              this.adbStaticCache.set(entry.serial, staticInfo);
            }

            const [dumpsysRes, sysfsRes] = await Promise.all([
              execCapture(tools.adbPath, ['-s', entry.serial, 'shell', 'dumpsys', 'battery'], 2500),
              execCapture(tools.adbPath, ['-s', entry.serial, 'shell', SYSFS_BATTERY_CMD], 2500)
            ]);

            const battery = parseDumpsysBattery(dumpsysRes.stdout);
            const sysfs = parseSysfsBattery(sysfsRes.stdout);
            battery.currentMa = sysfs.currentMa;
            battery.cycleCount = sysfs.cycleCount;
            battery.chargeCounterMah = sysfs.chargeCounterMah;

            if (battery.voltageMv !== undefined && battery.currentMa !== undefined) {
              battery.powerW = Number(
                Math.abs((battery.voltageMv / 1000) * (battery.currentMa / 1000)).toFixed(2)
              );
            }

            this.pushHistory(entry.serial, battery);
            resolvedDevices.push({ ...base, ...staticInfo, battery });
          } else {
            resolvedDevices.push(base);
          }
        }
      }

      if (tools.fastbootPath) {
        for (const entry of fbEntries) {
          let staticInfo = this.fastbootStaticCache.get(entry.serial);
          if (!staticInfo || forceDeep) {
            const varRes = await execCapture(
              tools.fastbootPath,
              ['-s', entry.serial, 'getvar', 'all'],
              4000
            );
            const vars = parseFastbootVars(`${varRes.stdout}\n${varRes.stderr}`);
            const unlockedRaw = vars['unlocked']?.toLowerCase();
            const isUserspace = vars['is-userspace']?.toLowerCase() === 'yes';

            staticInfo = {
              mode: isUserspace ? 'fastbootd' : entry.mode,
              product: vars['product'] || undefined,
              codename: vars['variant'] || undefined,
              bootloaderVersion: vars['version-bootloader'] || undefined,
              unlocked: unlockedRaw === 'yes' ? true : unlockedRaw === 'no' ? false : null,
              currentSlot: vars['current-slot'] || undefined,
              isUserspace,
              fastbootVars: vars
            };
            this.fastbootStaticCache.set(entry.serial, staticInfo);
          }

          let battery = this.fastbootBatteryCache.get(entry.serial);
          if (!battery || forceDeep || this.tickCount % 3 === 0) {
            const [voltRes, socRes] = await Promise.all([
              execCapture(tools.fastbootPath, ['-s', entry.serial, 'getvar', 'battery-voltage'], 2000),
              execCapture(tools.fastbootPath, ['-s', entry.serial, 'getvar', 'battery-soc-ok'], 2000)
            ]);
            const voltVars = parseFastbootVars(`${voltRes.stdout}\n${voltRes.stderr}`);
            const socVars = parseFastbootVars(`${socRes.stdout}\n${socRes.stderr}`);
            const voltageMv = parseBatteryVoltageMv(
              voltVars['battery-voltage'] ?? staticInfo.fastbootVars?.['battery-voltage']
            );
            const socRaw = (
              socVars['battery-soc-ok'] ?? staticInfo.fastbootVars?.['battery-soc-ok']
            )?.toLowerCase();
            const socOk =
              socRaw === 'yes' || socRaw === 'true'
                ? true
                : socRaw === 'no' || socRaw === 'false'
                  ? false
                  : undefined;

            battery = {
              available: voltageMv !== undefined || socOk !== undefined,
              source: 'fastboot',
              voltageMv,
              socOk,
              updatedAt: Date.now()
            };
            this.fastbootBatteryCache.set(entry.serial, battery);
            this.pushHistory(entry.serial, battery);
          }

          resolvedDevices.push({
            serial: entry.serial,
            mode: staticInfo.mode ?? entry.mode,
            transport: 'fastboot',
            ...staticInfo,
            battery
          });
        }
      }

      const nextSignature = buildSnapshotSignature(resolvedDevices);
      this.lastDevices = resolvedDevices;

      // Only push IPC updates when something actually changed (or forced refresh)
      if (forceDeep || nextSignature !== this.lastSignature) {
        this.lastSignature = nextSignature;
        this.onUpdate(resolvedDevices, Object.fromEntries(this.batteryHistory.entries()));
      }
    } finally {
      this.isPolling = false;
    }
  }
}
