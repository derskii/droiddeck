import path from 'node:path';

/**
 * Prevent Zip-Slip path traversal when extracting platform-tools archives.
 */
export function isSafeZipEntry(baseDir: string, entryName: string): boolean {
  if (!entryName || entryName.includes('\0')) return false;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, entryName);
  return (
    resolvedTarget === resolvedBase ||
    resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)
  );
}
