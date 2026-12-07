const cp = require('node:child_process');
const path = require('node:path');

const electronBinary = require('electron');
const suiteScript = path.resolve(__dirname, 'electron-ipc-suite.cjs');

const res = cp.spawnSync(electronBinary, [suiteScript], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ELECTRON_ENABLE_LOGGING: '1',
  },
});

if (res.error) console.error('Spawn error:', res.error);
console.log('Electron IPC exit code:', res.status, 'signal:', res.signal);
process.exit(res.status ?? 1);
