const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const electronBinary = require('electron');
const suiteScript = path.resolve(__dirname, 'electron-e2e-suite.cjs');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-e2e-session-'));

try {
  console.log('--- E2E Phase 1: Cold Boot, Onboarding & All 8 Routes ---');
  const r1 = cp.spawnSync(electronBinary, [suiteScript, `--user-data=${tempDir}`], {
    stdio: 'inherit',
    env: process.env,
  });
  if (r1.status !== 0) {
    process.exit(r1.status ?? 1);
  }

  console.log('--- E2E Phase 2: App Restart Persistence Verification ---');
  const r2 = cp.spawnSync(electronBinary, [suiteScript, '--phase2', `--user-data=${tempDir}`], {
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(r2.status ?? 1);
} finally {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup lock
  }
}
