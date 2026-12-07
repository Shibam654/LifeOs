const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const exePath = path.resolve(__dirname, '../../release/win-unpacked/LifeOS.exe');
const setupPath = path.resolve(__dirname, '../../release/LifeOS-Setup-2.4.0.exe');

if (!fs.existsSync(exePath) || !fs.existsSync(setupPath)) {
  console.error('Missing packaged artifacts. Run `npm run dist:win` first.');
  process.exit(1);
}

console.log('LifeOS.exe bytes:', fs.statSync(exePath).size);
console.log('LifeOS-Setup-2.4.0.exe bytes:', fs.statSync(setupPath).size);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-pkg-smoke-'));
const t0 = Date.now();
const child = cp.spawn(exePath, [`--user-data-dir=${tmp}`], {
  env: process.env,
  detached: false,
  stdio: 'ignore',
});

const dbPath = path.join(tmp, 'lifeos.db');
const settingsPath = path.join(tmp, 'lifeos-settings.json');
const logPath = path.join(tmp, 'main.log');
const deadline = Date.now() + 15000;

function terminateAndClean(exitCode) {
  try {
    cp.execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
  } catch {
    // ignore if exited
  }
  setTimeout(() => {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {
      // ignore Windows handle release delay
    }
    process.exit(exitCode);
  }, 500);
}

function poll() {
  if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0 && fs.existsSync(settingsPath)) {
    const elapsed = Date.now() - t0;
    setTimeout(() => {
      const logContent = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
      console.log('PACKAGED_EXE_BOOT_MS:', elapsed);
      console.log('PACKAGED_DB_SIZE_BYTES:', fs.statSync(dbPath).size);
      console.log('PACKAGED_SETTINGS_CREATED:', fs.existsSync(settingsPath));
      console.log('MAIN_LOG_ERRORS:', logContent.length === 0 ? 'NONE' : logContent);
      terminateAndClean(0);
    }, 800);
    return;
  }
  if (Date.now() > deadline) {
    const logContent = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : 'NO_LOG';
    console.error('PACKAGED_EXE_TIMEOUT:', logContent);
    terminateAndClean(1);
    return;
  }
  setTimeout(poll, 100);
}

poll();
