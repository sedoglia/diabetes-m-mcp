/**
 * Atomic file replacement
 *
 * writeFileSync on an existing file truncates it before writing, so a process
 * killed (or a PC shut down) at the wrong moment leaves it empty. Writing to a
 * temporary file in the same directory, flushing it and renaming it over the
 * target means the target always holds either the old or the new content.
 */

import { closeSync, fsyncSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const RENAME_ATTEMPTS = 5;
const RENAME_RETRY_MS = 50;

/**
 * Renames, retrying the transient errors Windows raises while another process
 * (a second server instance, an antivirus) has the target open
 */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? '';
      if (attempt >= RENAME_ATTEMPTS || !['EPERM', 'EACCES', 'EBUSY'].includes(code)) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, RENAME_RETRY_MS * attempt));
    }
  }
}

/**
 * Replaces the content of a file atomically, readable by the owner only
 */
export async function writeFileAtomic(path: string, content: string): Promise<void> {
  const tempPath = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;

  try {
    const fd = openSync(tempPath, 'wx', 0o600);
    try {
      writeFileSync(fd, content);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    await renameWithRetry(tempPath, path);
  } catch (error) {
    try {
      unlinkSync(tempPath);
    } catch {
      // Nothing to clean up
    }
    throw error;
  }
}
