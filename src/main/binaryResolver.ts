import { app } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AppSettings, ToolStatus } from '../shared/types';

function binaryName(tool: 'adb' | 'fastboot'): string {
  return process.platform === 'win32' ? `${tool}.exe` : tool;
}

function isExecutableFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    if (process.platform !== 'win32') {
      fs.accessSync(filePath, fs.constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

function findInPath(binName: string): string | null {
  const pathVar = process.env.PATH || '';
  const dirs = pathVar.split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, binName);
    if (isExecutableFile(candidate)) return candidate;
  }
  return null;
}

function commonSdkCandidates(binName: string): string[] {
  const home = os.homedir();
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return [
      path.join(localAppData, 'Android', 'Sdk', 'platform-tools', binName),
      path.join('C:', 'platform-tools', binName),
      path.join('C:', 'adb', binName),
      path.join(home, 'platform-tools', binName)
    ];
  }
  return [
    path.join(home, 'Android', 'Sdk', 'platform-tools', binName),
    path.join(home, 'platform-tools', binName),
    path.join('/usr/local/bin', binName),
    path.join('/usr/bin', binName),
    path.join('/opt/android-sdk/platform-tools', binName)
  ];
}

export function getManagedPlatformToolsDir(): string {
  return path.join(app.getPath('userData'), 'platform-tools');
}

export function resolveBinary(tool: 'adb' | 'fastboot', customPath?: string): string | null {
  const name = binaryName(tool);

  if (customPath && isExecutableFile(customPath)) {
    return customPath;
  }

  const managedCandidate = path.join(getManagedPlatformToolsDir(), name);
  if (isExecutableFile(managedCandidate)) {
    return managedCandidate;
  }

  const fromPath = findInPath(name);
  if (fromPath) {
    return fromPath;
  }

  for (const candidate of commonSdkCandidates(name)) {
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }

  return null;
}

function readToolVersion(binPath: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(binPath, args, { windowsHide: true, timeout: 3000 }, (err, stdout, stderr) => {
      if (err) {
        resolve(null);
        return;
      }
      const line = `${stdout}\n${stderr}`.split(/\r?\n/).find((l) => l.trim().length > 0);
      resolve(line ? line.trim() : null);
    });
  });
}

export async function getToolStatus(settings: AppSettings): Promise<ToolStatus> {
  if (process.env.DROIDDECK_DEMO === '1') {
    return {
      adbPath: process.platform === 'win32' ? 'C:\\platform-tools\\adb.exe' : '/usr/bin/adb',
      fastbootPath: process.platform === 'win32' ? 'C:\\platform-tools\\fastboot.exe' : '/usr/bin/fastboot',
      adbVersion: 'Android Debug Bridge version 1.0.41 (Version 35.0.2)',
      fastbootVersion: 'fastboot version 35.0.2-12147458',
      bundledInstalled: true,
      platform: process.platform
    };
  }

  const adbPath = resolveBinary('adb', settings.customAdbPath);
  const fastbootPath = resolveBinary('fastboot', settings.customFastbootPath);

  const managedAdb = path.join(getManagedPlatformToolsDir(), binaryName('adb'));
  const managedFastboot = path.join(getManagedPlatformToolsDir(), binaryName('fastboot'));

  const [adbVersion, fastbootVersion] = await Promise.all([
    adbPath ? readToolVersion(adbPath, ['--version']) : Promise.resolve(null),
    fastbootPath ? readToolVersion(fastbootPath, ['--version']) : Promise.resolve(null)
  ]);

  return {
    adbPath,
    fastbootPath,
    adbVersion,
    fastbootVersion,
    bundledInstalled: isExecutableFile(managedAdb) && isExecutableFile(managedFastboot),
    platform: process.platform
  };
}
