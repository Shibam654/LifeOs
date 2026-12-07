const cp = require('node:child_process');
const path = require('node:path');

const electronBinary = require('electron');
const vitestEntry = path.resolve(__dirname, '../node_modules/vitest/vitest.mjs');
const args = process.argv.slice(2);
const vitestArgs = args.length > 0 ? args : ['run'];

const result = cp.spawnSync(electronBinary, [vitestEntry, ...vitestArgs], {
  env: {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
  },
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
