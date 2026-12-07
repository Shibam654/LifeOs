const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function findRcedit() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const cacheDir = path.join(localAppData, 'electron-builder', 'Cache', 'winCodeSign');
  if (!fs.existsSync(cacheDir)) return null;
  for (const entry of fs.readdirSync(cacheDir)) {
    const candidate = path.join(cacheDir, entry, 'rcedit-x64.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const iconPath = path.resolve(__dirname, '../assets/icon.ico');
  const rcedit = findRcedit();

  if (rcedit && fs.existsSync(exePath) && fs.existsSync(iconPath)) {
    execFileSync(rcedit, [
      exePath,
      '--set-icon',
      iconPath,
      '--set-version-string',
      'ProductName',
      'LifeOS',
      '--set-version-string',
      'FileDescription',
      'LifeOS Desktop Productivity OS',
      '--set-version-string',
      'CompanyName',
      'LifeOS',
      '--set-file-version',
      context.packager.appInfo.version,
      '--set-product-version',
      context.packager.appInfo.version,
    ]);
  }
};
