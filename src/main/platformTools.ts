import AdmZip from 'adm-zip';
import fs from 'node:fs';
import path from 'node:path';
import type { PlatformToolsProgress } from '../shared/types';
import { isSafeZipEntry } from './zipSafety';
import { getManagedPlatformToolsDir, invalidateToolStatusCache } from './binaryResolver';

const DOWNLOAD_URLS: Partial<Record<NodeJS.Platform, string>> = {
  win32: 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip',
  linux: 'https://dl.google.com/android/repository/platform-tools-latest-linux.zip'
};

export async function installOfficialPlatformTools(
  onProgress: (progress: PlatformToolsProgress) => void
): Promise<{ ok: boolean; dir?: string; error?: string }> {
  const url = DOWNLOAD_URLS[process.platform];
  if (!url) {
    const err = `Unsupported platform for automatic download: ${process.platform}`;
    onProgress({ stage: 'error', percent: 0, message: err });
    return { ok: false, error: err };
  }

  const targetDir = getManagedPlatformToolsDir();
  const parentDir = path.dirname(targetDir);
  fs.mkdirSync(parentDir, { recursive: true });
  const tempZipPath = path.join(parentDir, 'platform-tools-download.zip');

  try {
    onProgress({ stage: 'downloading', percent: 0 });
    const response = await fetch(url);
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    const totalBytes = Number(response.headers.get('content-length') || 0);
    const chunks: Buffer[] = [];
    let received = 0;

    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(Buffer.from(value));
        received += value.length;
        const pct = totalBytes > 0 ? Math.min(90, Math.round((received / totalBytes) * 90)) : 45;
        onProgress({ stage: 'downloading', percent: pct });
      }
    }

    const zipBuffer = Buffer.concat(chunks);
    fs.writeFileSync(tempZipPath, zipBuffer);

    onProgress({ stage: 'extracting', percent: 92 });
    const zip = new AdmZip(tempZipPath);
    for (const entry of zip.getEntries()) {
      if (!isSafeZipEntry(parentDir, entry.entryName)) {
        throw new Error(`Unsafe archive path rejected: ${entry.entryName}`);
      }
    }

    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    zip.extractAllTo(parentDir, true);

    if (process.platform !== 'win32') {
      for (const bin of ['adb', 'fastboot', 'mke2fs', 'make_f2fs', 'e2fsdroid']) {
        const p = path.join(targetDir, bin);
        if (fs.existsSync(p)) {
          fs.chmodSync(p, 0o755);
        }
      }
    }

    fs.rmSync(tempZipPath, { force: true });
    invalidateToolStatusCache();
    onProgress({ stage: 'done', percent: 100 });
    return { ok: true, dir: targetDir };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    try {
      fs.rmSync(tempZipPath, { force: true });
    } catch {
      // Ignore cleanup errors
    }
    onProgress({ stage: 'error', percent: 0, message });
    return { ok: false, error: message };
  }
}
