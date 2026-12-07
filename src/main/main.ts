import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  Menu,
  Tray,
  nativeImage,
  session,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { closeDatabase } from './database/client';
import { runMigrations } from './database/migrate';
import { seedDatabaseIfEmpty } from './database/seed';
import { registerIpcHandlers } from './ipc';
import { isAllowedNavigationTarget } from './security/validators';
import { getSettings } from './services/settingsService';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

function appendMainLog(message: string): void {
  try {
    const logDir = app.getPath('userData');
    fs.mkdirSync(logDir, { recursive: true });
    const line = `[${new Date().toISOString()}] ${message}\n`;
    fs.appendFileSync(path.join(logDir, 'main.log'), line, 'utf8');
  } catch {
    // Ignore logging errors
  }
}

function resolveAssetPath(filename: string): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'assets', filename),
    path.join(process.resourcesPath ?? '', 'assets', filename),
    path.resolve(__dirname, '../../assets', filename),
    path.join(app.getAppPath(), 'assets', filename),
    path.resolve(process.cwd(), 'assets', filename),
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function toElectronAccelerator(humanShortcut: string): string {
  return humanShortcut
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (lower === 'ctrl' || lower === 'control' || lower === 'cmd' || lower === 'command') {
        return 'CommandOrControl';
      }
      if (lower === 'alt' || lower === 'option') return 'Alt';
      if (lower === 'shift') return 'Shift';
      if (lower === 'win' || lower === 'super' || lower === 'meta') return 'Super';
      if (lower === 'space') return 'Space';
      if (lower === 'esc' || lower === 'escape') return 'Escape';
      return part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    })
    .join('+');
}

function focusMainAndTriggerQuickAdd(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  mainWindow.webContents.send('desktop:quickAdd');
}

let shortcutStatus = {
  shortcutRegistered: false,
  shortcutAccelerator: 'CommandOrControl+Shift+Space',
  shortcutError: undefined as string | undefined,
};

function registerGlobalQuickAddShortcut(humanShortcut: string): void {
  globalShortcut.unregisterAll();
  const accel = toElectronAccelerator(humanShortcut);
  if (!accel || !accel.includes('+')) {
    shortcutStatus = {
      shortcutRegistered: false,
      shortcutAccelerator: accel,
      shortcutError: 'Include at least one modifier key (e.g. Ctrl + Shift + Space).',
    };
    return;
  }

  try {
    const ok = globalShortcut.register(accel, focusMainAndTriggerQuickAdd);
    shortcutStatus = ok
      ? {
          shortcutRegistered: true,
          shortcutAccelerator: accel,
          shortcutError: undefined,
        }
      : {
          shortcutRegistered: false,
          shortcutAccelerator: accel,
          shortcutError: `Windows rejected or already assigned "${accel}".`,
        };
  } catch (err) {
    shortcutStatus = {
      shortcutRegistered: false,
      shortcutAccelerator: accel,
      shortcutError:
        err instanceof Error ? err.message : `Invalid shortcut accelerator "${accel}".`,
    };
  }
}

function createTray(): void {
  const iconPath = resolveAssetPath('icon.png');
  if (!fs.existsSync(iconPath)) {
    appendMainLog(`Tray icon not found at ${iconPath}`);
    return;
  }

  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  if (icon.isEmpty()) {
    appendMainLog(`Tray icon failed to load from ${iconPath}`);
    return;
  }

  tray = new Tray(icon);
  tray.setToolTip('LifeOS — Obsidian Violet Desktop');
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open LifeOS',
      click: () => {
        if (!mainWindow) return;
        mainWindow.show();
        mainWindow.focus();
      },
    },
    {
      label: 'Quick Add',
      click: focusMainAndTriggerQuickAdd,
    },
    {
      label: 'Hide Window',
      click: () => {
        mainWindow?.hide();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit LifeOS',
      click: () => {
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (!mainWindow) return;
    mainWindow.show();
    mainWindow.focus();
  });
}

function createWindow(): void {
  const iconPath = resolveAssetPath('icon.ico');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 740,
    show: false,
    backgroundColor: '#080809',
    title: 'LifeOS',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    appendMainLog(`did-fail-load (${code}): ${desc} url=${url}`);
    dialog.showErrorBox('LifeOS Load Error', `Failed to load application UI (${code}): ${desc}`);
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    appendMainLog(`render-process-gone: ${JSON.stringify(details)}`);
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const isDev = process.env.NODE_ENV === 'development';
  const indexHtml = path.resolve(__dirname, '../../dist/index.html');
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationTarget(targetUrl, isDev, indexHtml)) {
      event.preventDefault();
      appendMainLog(`Blocked unexpected navigation to ${targetUrl}`);
    }
  });

  if (isDev) {
    void mainWindow.loadURL('http://localhost:5173');
  } else {
    void mainWindow.loadFile(indexHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    try {
      app.setAppUserModelId('com.lifeos.desktop');
      session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
        if (permission === 'media') {
          callback(true);
          return;
        }
        callback(false);
      });
      runMigrations();
      seedDatabaseIfEmpty();

      registerIpcHandlers({
        onShortcutChanged: (newShortcut) => {
          registerGlobalQuickAddShortcut(newShortcut);
        },
        getShortcutStatus: () => shortcutStatus,
        triggerQuickAdd: focusMainAndTriggerQuickAdd,
      });

      createWindow();
      createTray();

      const settings = getSettings();
      registerGlobalQuickAddShortcut(settings.quickAddShortcut);
    } catch (err) {
      const msg = err instanceof Error ? err.stack || err.message : String(err);
      appendMainLog(`Startup error: ${msg}`);
      dialog.showErrorBox('LifeOS Startup Error', msg);
      app.quit();
    }
  });

  app.on('before-quit', () => {
    globalShortcut.unregisterAll();
    closeDatabase();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
