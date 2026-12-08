import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { classifyCommand, formatArgsForDisplay } from '../shared/commandParser';
import { detectDisconnectError } from '../shared/parsers';
import { checkTargetSafety, validateCommandInput } from '../shared/validation';
import type {
  CommandExitEvent,
  CommandOutputChunk,
  DeviceInfo,
  ToolStatus
} from '../shared/types';

export interface RunCommandRequest {
  runId?: string;
  rawCommand: string;
  selectedSerial: string | null;
  autoTargetDevice: boolean;
}

export class CommandRunner {
  private activeRuns = new Map<string, ChildProcess>();

  constructor(
    private getTools: () => Promise<ToolStatus>,
    private getDevices: () => DeviceInfo[],
    private onPauseMonitor: (paused: boolean) => void,
    private onAfterCommand: () => void,
    private emitOutput: (chunk: CommandOutputChunk) => void,
    private emitExit: (event: CommandExitEvent) => void
  ) {}

  async start(request: RunCommandRequest): Promise<{
    runId: string;
    resolvedCommand: string;
    targetDeviceLabel?: string;
    error?: string;
  }> {
    const runId =
      typeof request.runId === 'string' && request.runId.length > 0 && request.runId.length <= 64
        ? request.runId
        : crypto.randomUUID();

    const validation = validateCommandInput(request.rawCommand);
    if (!validation.ok) {
      return {
        runId,
        resolvedCommand: String(request.rawCommand ?? ''),
        error: validation.error
      };
    }

    const parsed = classifyCommand(validation.command);
    if (!parsed.tool) {
      return {
        runId,
        resolvedCommand: validation.command,
        error: 'Command must start with `adb` or `fastboot`.'
      };
    }

    const tools = await this.getTools();
    const binPath = parsed.tool === 'adb' ? tools.adbPath : tools.fastbootPath;
    if (!binPath) {
      return {
        runId,
        resolvedCommand: validation.command,
        error: `${parsed.tool} binary was not found. Install Platform Tools or configure the path in Settings.`
      };
    }

    const safety = checkTargetSafety({
      tool: parsed.tool,
      isDestructive: parsed.isDestructive,
      isGlobalCommand: parsed.isGlobalCommand,
      hasExplicitTarget: parsed.hasExplicitTarget,
      explicitSerial: parsed.explicitSerial,
      autoTargetDevice: request.autoTargetDevice,
      selectedSerial: request.selectedSerial,
      devices: this.getDevices()
    });

    if (!safety.ok) {
      const errorMap = {
        no_matching_device: `No ${parsed.tool} device is currently connected for this destructive command.`,
        ambiguous_multiple_devices: `Multiple ${parsed.tool} devices are connected. Select a target device or pass -s <serial> explicitly.`,
        target_disconnected: `Target device (${parsed.explicitSerial ?? 'unknown'}) is not connected in ${parsed.tool} mode.`
      };
      return {
        runId,
        resolvedCommand: validation.command,
        error: errorMap[safety.reason]
      };
    }

    const finalArgs = [...parsed.args];
    if (safety.injectSerial) {
      finalArgs.unshift('-s', safety.injectSerial);
    }

    const resolvedCommand = formatArgsForDisplay(parsed.tool, finalArgs);
    const targetDeviceLabel = safety.targetDevice
      ? `${safety.targetDevice.model || safety.targetDevice.product || safety.targetDevice.serial} (${safety.targetDevice.serial})`
      : undefined;

    if (process.env.DROIDDECK_DEMO === '1') {
      const startedAt = Date.now();
      setTimeout(() => {
        this.emitOutput({
          runId,
          stream: 'stdout',
          text: `[demo] Executed: ${resolvedCommand}\n(bootloader) battery-voltage: 4092mV\n(bootloader) battery-soc-ok: yes\nErasing 'frp' OKAY [  0.011s]\nFinished. Total time: 0.014s\n`
        });
        this.emitExit({ runId, code: 0, durationMs: Date.now() - startedAt });
      }, 90);
      return { runId, resolvedCommand, targetDeviceLabel };
    }

    const startedAt = Date.now();
    this.onPauseMonitor(true);

    // Defer spawn to next tick so the caller registers `runId` in UI state before first chunk arrives
    setImmediate(() => {
      const child = spawn(binPath, finalArgs, {
        windowsHide: true,
        shell: false,
        env: process.env
      });

      this.activeRuns.set(runId, child);
      let sawDisconnect = false;

      child.stdout.on('data', (data: Buffer) => {
        const text = data.toString('utf8');
        if (detectDisconnectError(text)) sawDisconnect = true;
        this.emitOutput({ runId, stream: 'stdout', text });
      });

      child.stderr.on('data', (data: Buffer) => {
        const text = data.toString('utf8');
        if (detectDisconnectError(text)) sawDisconnect = true;
        this.emitOutput({ runId, stream: 'stderr', text });
      });

      child.on('error', (err) => {
        this.activeRuns.delete(runId);
        if (this.activeRuns.size === 0) {
          this.onPauseMonitor(false);
          this.onAfterCommand();
        }
        this.emitOutput({ runId, stream: 'stderr', text: `${err.message}\n` });
        this.emitExit({
          runId,
          code: 1,
          durationMs: Date.now() - startedAt,
          disconnected: sawDisconnect
        });
      });

      child.on('close', (code) => {
        const wasActive = this.activeRuns.has(runId);
        this.activeRuns.delete(runId);
        if (this.activeRuns.size === 0) {
          this.onPauseMonitor(false);
          this.onAfterCommand();
        }
        this.emitExit({
          runId,
          code,
          durationMs: Date.now() - startedAt,
          cancelled: !wasActive,
          disconnected: sawDisconnect
        });
      });
    });

    return { runId, resolvedCommand, targetDeviceLabel };
  }

  cancel(runId: string): boolean {
    const child = this.activeRuns.get(runId);
    if (!child) return false;
    this.activeRuns.delete(runId);

    const pid = child.pid;
    try {
      child.kill('SIGTERM');
    } catch {
      // Ignore kill errors if already exited
    }

    if (pid) {
      if (process.platform === 'win32') {
        setTimeout(() => {
          if (child.exitCode === null) {
            execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => {});
          }
        }, 600);
      } else {
        setTimeout(() => {
          if (child.exitCode === null) {
            try {
              process.kill(pid, 'SIGKILL');
            } catch {
              // Ignore
            }
          }
        }, 1200);
      }
    }

    if (this.activeRuns.size === 0) {
      this.onPauseMonitor(false);
      this.onAfterCommand();
    }
    return true;
  }

  captureScreenshot(serial: string, outputPath: string): Promise<{ ok: boolean; error?: string }> {
    const connected = this.getDevices().some((d) => d.serial === serial && d.transport === 'adb');
    if (!connected && process.env.DROIDDECK_DEMO !== '1') {
      return Promise.resolve({ ok: false, error: 'Selected ADB device is not connected.' });
    }

    return new Promise((resolve) => {
      void this.getTools().then((tools) => {
        if (!tools.adbPath) {
          resolve({ ok: false, error: 'ADB binary not found' });
          return;
        }
        const child = spawn(tools.adbPath, ['-s', serial, 'exec-out', 'screencap', '-p'], {
          windowsHide: true,
          shell: false
        });
        const chunks: Buffer[] = [];
        let stderrText = '';

        child.stdout.on('data', (d: Buffer) => chunks.push(d));
        child.stderr.on('data', (d: Buffer) => {
          stderrText += d.toString('utf8');
        });
        child.on('error', (err) => resolve({ ok: false, error: err.message }));
        child.on('close', (code) => {
          if (code !== 0 || chunks.length === 0) {
            resolve({ ok: false, error: stderrText.trim() || `Exit code ${code}` });
            return;
          }
          try {
            fs.writeFileSync(outputPath, Buffer.concat(chunks));
            resolve({ ok: true });
          } catch (err) {
            resolve({ ok: false, error: err instanceof Error ? err.message : String(err) });
          }
        });
      });
    });
  }
}
