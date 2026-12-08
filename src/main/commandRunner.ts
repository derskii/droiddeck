import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import { classifyCommand } from '../shared/commandParser';
import type {
  CommandExitEvent,
  CommandOutputChunk,
  DeviceInfo,
  ToolStatus
} from '../shared/types';

export interface RunCommandRequest {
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
    private emitOutput: (chunk: CommandOutputChunk) => void,
    private emitExit: (event: CommandExitEvent) => void
  ) {}

  async start(request: RunCommandRequest): Promise<{ runId: string; resolvedCommand: string; error?: string }> {
    const runId = crypto.randomUUID();
    const parsed = classifyCommand(request.rawCommand);

    if (!parsed.tool) {
      return {
        runId,
        resolvedCommand: request.rawCommand,
        error: 'Command must start with `adb` or `fastboot`.'
      };
    }

    const tools = await this.getTools();
    const binPath = parsed.tool === 'adb' ? tools.adbPath : tools.fastbootPath;
    if (!binPath) {
      return {
        runId,
        resolvedCommand: request.rawCommand,
        error: `${parsed.tool} binary was not found. Install Platform Tools or configure the path in Settings.`
      };
    }

    const finalArgs = [...parsed.args];
    if (
      request.autoTargetDevice &&
      request.selectedSerial &&
      !parsed.hasExplicitTarget &&
      !parsed.isGlobalCommand
    ) {
      const targetDevice = this.getDevices().find((d) => d.serial === request.selectedSerial);
      if (targetDevice && targetDevice.transport === parsed.tool) {
        finalArgs.unshift('-s', request.selectedSerial);
      }
    }

    const resolvedCommand = `${parsed.tool} ${finalArgs.join(' ')}`.trim();

    if (process.env.DROIDDECK_DEMO === '1') {
      const startedAt = Date.now();
      setTimeout(() => {
        this.emitOutput({
          runId,
          stream: 'stdout',
          text: `[demo] Executed: ${resolvedCommand}\n(bootloader) battery-voltage: 4092mV\n(bootloader) battery-soc-ok: yes\nFinished. Total time: 0.014s\n`
        });
        this.emitExit({ runId, code: 0, durationMs: Date.now() - startedAt });
      }, 120);
      return { runId, resolvedCommand };
    }

    const startedAt = Date.now();
    this.onPauseMonitor(true);

    const child = spawn(binPath, finalArgs, {
      windowsHide: true,
      env: process.env
    });

    this.activeRuns.set(runId, child);

    child.stdout.on('data', (data: Buffer) => {
      this.emitOutput({ runId, stream: 'stdout', text: data.toString('utf8') });
    });

    child.stderr.on('data', (data: Buffer) => {
      this.emitOutput({ runId, stream: 'stderr', text: data.toString('utf8') });
    });

    child.on('error', (err) => {
      this.activeRuns.delete(runId);
      if (this.activeRuns.size === 0) this.onPauseMonitor(false);
      this.emitOutput({ runId, stream: 'stderr', text: `${err.message}\n` });
      this.emitExit({ runId, code: 1, durationMs: Date.now() - startedAt });
    });

    child.on('close', (code) => {
      const wasActive = this.activeRuns.has(runId);
      this.activeRuns.delete(runId);
      if (this.activeRuns.size === 0) this.onPauseMonitor(false);
      this.emitExit({
        runId,
        code,
        durationMs: Date.now() - startedAt,
        cancelled: !wasActive
      });
    });

    return { runId, resolvedCommand };
  }

  cancel(runId: string): boolean {
    const child = this.activeRuns.get(runId);
    if (!child) return false;
    this.activeRuns.delete(runId);
    child.kill();
    if (this.activeRuns.size === 0) this.onPauseMonitor(false);
    return true;
  }

  captureScreenshot(serial: string, outputPath: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      void this.getTools().then((tools) => {
        if (!tools.adbPath) {
          resolve({ ok: false, error: 'ADB binary not found' });
          return;
        }
        const child = spawn(tools.adbPath, ['-s', serial, 'exec-out', 'screencap', '-p'], {
          windowsHide: true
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
            const fs = require('node:fs') as typeof import('node:fs');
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
