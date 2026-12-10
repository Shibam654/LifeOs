import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  Menu,
  Tray,
  nativeImage,
  screen,
  session,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { closeDatabase } from './database/client';
import { runMigrations } from './database/migrate';
import { seedDatabaseIfEmpty } from './database/seed';
import { registerIpcHandlers } from './ipc';
import { isAllowedNavigationTarget } from './security/validators';
import { getSettings, updateSettings } from './services/settingsService';
import type { NavRoute, WidgetSection } from '../shared/types';

const WIDGET_COMPACT_SIZE = 120; // ~3 cm x 3 cm at 96 DPI
const WIDGET_EXPANDED_WIDTH = 440;
const WIDGET_EXPANDED_HEIGHT = 650;

let mainWindow: BrowserWindow | null = null;
let widgetWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let widgetMoveTimer: NodeJS.Timeout | null = null;
let widgetExpanded = false;
let widgetCompactOrigin: { x: number; y: number } | null = null;
let widgetIgnoreBlurUntil = 0;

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
        openMainWindow();
      },
    },
    {
      label: 'Show / Toggle Desktop Widget',
      click: () => {
        if (widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible()) {
          widgetWindow.hide();
        } else {
          if (!getSettings().widgetEnabled) {
            updateSettings({ widgetEnabled: true });
          }
          createOrShowWidgetWindow();
        }
      },
    },
    {
      label: 'Quick Add',
      click: focusMainAndTriggerQuickAdd,
    },
    {
      label: 'Hide Main Window',
      click: () => {
        mainWindow?.hide();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit LifeOS',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    openMainWindow();
  });
}

function openMainWindow(route?: NavRoute): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
  }
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (route) {
    if (mainWindow.webContents.isLoading()) {
      mainWindow.webContents.once('did-finish-load', () => {
        mainWindow?.webContents.send('desktop:navigate', route);
      });
    } else {
      mainWindow.webContents.send('desktop:navigate', route);
    }
  }
}

function resolveWidgetInitialPosition(width: number, height: number): { x: number; y: number } {
  const settings = getSettings();
  if (
    settings.widgetRememberPosition &&
    typeof settings.widgetX === 'number' &&
    typeof settings.widgetY === 'number'
  ) {
    const savedRect = { x: settings.widgetX, y: settings.widgetY, width, height };
    const matched = screen.getDisplayMatching(savedRect);
    const area = matched.workArea;
    const withinX = savedRect.x >= area.x - 40 && savedRect.x <= area.x + area.width - 120;
    const withinY = savedRect.y >= area.y - 20 && savedRect.y <= area.y + area.height - 120;
    if (withinX && withinY) {
      return { x: savedRect.x, y: savedRect.y };
    }
  }
  const primary = screen.getPrimaryDisplay().workArea;
  return {
    x: primary.x + primary.width - width - 28,
    y: primary.y + 28,
  };
}

function syncWidgetWithSettings(): void {
  const settings = getSettings();
  if (!settings.widgetEnabled) {
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.hide();
    }
    return;
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.setAlwaysOnTop(settings.widgetAlwaysOnTop, 'floating');
  }
}

function expandWidgetWindow(section: WidgetSection = 'overview'): void {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  if (!widgetExpanded) {
    const [cx, cy] = widgetWindow.getPosition();
    widgetCompactOrigin = { x: cx, y: cy };
  }
  const anchor = widgetCompactOrigin ?? resolveWidgetInitialPosition(WIDGET_COMPACT_SIZE, WIDGET_COMPACT_SIZE);
  const display = screen.getDisplayMatching({
    x: anchor.x,
    y: anchor.y,
    width: WIDGET_COMPACT_SIZE,
    height: WIDGET_COMPACT_SIZE,
  });
  const area = display.workArea;
  const ex = Math.max(
    area.x + 12,
    Math.min(anchor.x, area.x + area.width - WIDGET_EXPANDED_WIDTH - 12)
  );
  const ey = Math.max(
    area.y + 12,
    Math.min(anchor.y, area.y + area.height - WIDGET_EXPANDED_HEIGHT - 12)
  );

  widgetIgnoreBlurUntil = Date.now() + 280;
  widgetExpanded = true;
  widgetWindow.setMinimumSize(WIDGET_COMPACT_SIZE, WIDGET_COMPACT_SIZE);
  widgetWindow.setBounds({
    x: ex,
    y: ey,
    width: WIDGET_EXPANDED_WIDTH,
    height: WIDGET_EXPANDED_HEIGHT,
  });
  widgetWindow.show();
  widgetWindow.focus();
  widgetWindow.webContents.send('widget:state', { expanded: true, section });
}

function collapseWidgetWindow(): void {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  widgetExpanded = false;
  const origin =
    widgetCompactOrigin ?? resolveWidgetInitialPosition(WIDGET_COMPACT_SIZE, WIDGET_COMPACT_SIZE);
  widgetWindow.setMinimumSize(WIDGET_COMPACT_SIZE, WIDGET_COMPACT_SIZE);
  widgetWindow.setBounds({
    x: origin.x,
    y: origin.y,
    width: WIDGET_COMPACT_SIZE,
    height: WIDGET_COMPACT_SIZE,
  });
  widgetWindow.webContents.send('widget:state', { expanded: false, section: null });
}

function createOrShowWidgetWindow(): void {
  const settings = getSettings();
  if (!settings.widgetEnabled) {
    return;
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.setAlwaysOnTop(settings.widgetAlwaysOnTop, 'floating');
    if (widgetWindow.isMinimized()) widgetWindow.restore();
    collapseWidgetWindow();
    widgetWindow.show();
    widgetWindow.focus();
    return;
  }

  const width = WIDGET_COMPACT_SIZE;
  const height = WIDGET_COMPACT_SIZE;
  const { x, y } = resolveWidgetInitialPosition(width, height);
  widgetCompactOrigin = { x, y };
  widgetExpanded = false;
  const iconPath = resolveAssetPath('icon.ico');

  widgetWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    minWidth: WIDGET_COMPACT_SIZE,
    minHeight: WIDGET_COMPACT_SIZE,
    maxWidth: 540,
    maxHeight: 780,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    skipTaskbar: false,
    hasShadow: false,
    show: false,
    alwaysOnTop: settings.widgetAlwaysOnTop,
    title: 'LifeOS Desktop Companion',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  if (settings.widgetAlwaysOnTop) {
    widgetWindow.setAlwaysOnTop(true, 'floating');
  }

  widgetWindow.once('ready-to-show', () => {
    widgetWindow?.webContents.send('widget:state', { expanded: false, section: null });
    widgetWindow?.show();
  });

  widgetWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const isDev = process.env.NODE_ENV === 'development';
  const indexHtml = path.resolve(__dirname, '../../dist/index.html');
  widgetWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationTarget(targetUrl, isDev, indexHtml)) {
      event.preventDefault();
      appendMainLog(`Blocked unexpected widget navigation to ${targetUrl}`);
    }
  });

  if (isDev) {
    void widgetWindow.loadURL('http://localhost:5173/?mode=widget');
  } else {
    void widgetWindow.loadFile(indexHtml, { query: { mode: 'widget' } });
  }

  widgetWindow.on('moved', () => {
    if (!widgetWindow || widgetWindow.isDestroyed() || widgetExpanded) return;
    const [nextX, nextY] = widgetWindow.getPosition();
    widgetCompactOrigin = { x: nextX, y: nextY };
    if (!getSettings().widgetRememberPosition) return;
    if (widgetMoveTimer) clearTimeout(widgetMoveTimer);
    widgetMoveTimer = setTimeout(() => {
      if (!widgetWindow || widgetWindow.isDestroyed() || widgetExpanded) return;
      const [savedX, savedY] = widgetWindow.getPosition();
      updateSettings({ widgetX: savedX, widgetY: savedY });
    }, 250);
  });

  widgetWindow.on('blur', () => {
    if (Date.now() < widgetIgnoreBlurUntil) return;
    if (widgetExpanded) {
      collapseWidgetWindow();
    }
  });

  widgetWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      collapseWidgetWindow();
      widgetWindow?.hide();
    }
  });

  widgetWindow.on('closed', () => {
    widgetExpanded = false;
    widgetWindow = null;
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
    if (!widgetWindow || widgetWindow.isDestroyed() || !widgetWindow.isVisible()) {
      isQuitting = true;
      widgetWindow?.destroy();
      app.quit();
    }
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    openMainWindow();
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
        onShowWidget: () => {
          if (!getSettings().widgetEnabled) {
            updateSettings({ widgetEnabled: true });
          }
          createOrShowWidgetWindow();
        },
        onHideWidget: () => {
          if (widgetWindow && !widgetWindow.isDestroyed()) {
            widgetWindow.hide();
          }
          if (!mainWindow || mainWindow.isDestroyed()) {
            isQuitting = true;
            widgetWindow?.destroy();
            app.quit();
          }
        },
        onMinimizeWidget: () => {
          widgetWindow?.minimize();
        },
        onExpandWidget: (section) => {
          expandWidgetWindow(section ?? 'overview');
        },
        onCollapseWidget: () => {
          collapseWidgetWindow();
        },
        onToggleWidgetAlwaysOnTop: () => {
          widgetIgnoreBlurUntil = Date.now() + 200;
          const current = getSettings().widgetAlwaysOnTop;
          const next = !current;
          updateSettings({ widgetAlwaysOnTop: next });
          if (widgetWindow && !widgetWindow.isDestroyed()) {
            widgetWindow.setAlwaysOnTop(next, 'floating');
          }
          return next;
        },
        onOpenMainApp: (route) => {
          collapseWidgetWindow();
          openMainWindow(route);
        },
        onSettingsUpdated: () => {
          syncWidgetWithSettings();
        },
      });

      createWindow();
      createTray();

      const settings = getSettings();
      registerGlobalQuickAddShortcut(settings.quickAddShortcut);
      if (settings.widgetEnabled && settings.widgetStartWithApp) {
        createOrShowWidgetWindow();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.stack || err.message : String(err);
      appendMainLog(`Startup error: ${msg}`);
      dialog.showErrorBox('LifeOS Startup Error', msg);
      app.quit();
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
    closeDatabase();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
