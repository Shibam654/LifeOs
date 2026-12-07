import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeDatabase } from '../../src/main/database/client';

/**
 * Creates a disposable userData directory in the OS temp folder and sets
 * LIFEOS_TEST_USERDATA so the mocked `electron` app.getPath('userData') resolves here.
 */
export function setupIsolatedUserData(prefix = 'lifeos-test-'): string {
  closeDatabase();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  process.env.LIFEOS_TEST_USERDATA = dir;
  return dir;
}

/**
 * Closes any active SQLite handles and removes the temporary userData directory.
 */
export function cleanupIsolatedUserData(dir: string): void {
  closeDatabase();
  if (dir && fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Factory used inside `vi.mock('electron', ...)` to emulate Electron APIs cleanly in Vitest.
 */
export function createElectronMockModule() {
  return {
    app: {
      isPackaged: false,
      getPath: (name: string) => {
        const base = process.env.LIFEOS_TEST_USERDATA || path.join(os.tmpdir(), 'lifeos-default-test');
        fs.mkdirSync(base, { recursive: true });
        return name === 'userData' ? base : path.join(base, name);
      },
      getAppPath: () => process.cwd(),
      setLoginItemSettings: () => {},
    },
    safeStorage: {
      isEncryptionAvailable: () => false,
      encryptString: (s: string) => Buffer.from(s, 'utf8'),
      decryptString: (b: Buffer) => b.toString('utf8'),
    },
    dialog: {
      showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
    },
    shell: {
      openPath: async () => '',
    },
  };
}
