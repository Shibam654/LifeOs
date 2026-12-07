"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const client_1 = require("./database/client");
const migrate_1 = require("./database/migrate");
const seed_1 = require("./database/seed");
const ipc_1 = require("./ipc");
const settingsService_1 = require("./services/settingsService");
let mainWindow = null;
let tray = null;
function appendMainLog(message) {
    try {
        const logDir = electron_1.app.getPath('userData');
        node_fs_1.default.mkdirSync(logDir, { recursive: true });
        const line = `[${new Date().toISOString()}] ${message}\n`;
        node_fs_1.default.appendFileSync(node_path_1.default.join(logDir, 'main.log'), line, 'utf8');
    }
    catch {
        // Ignore logging errors
    }
}
function resolveAssetPath(filename) {
    const candidates = [
        node_path_1.default.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'assets', filename),
        node_path_1.default.join(process.resourcesPath ?? '', 'assets', filename),
        node_path_1.default.resolve(__dirname, '../../assets', filename),
        node_path_1.default.join(electron_1.app.getAppPath(), 'assets', filename),
        node_path_1.default.resolve(process.cwd(), 'assets', filename),
    ];
    for (const c of candidates) {
        if (c && node_fs_1.default.existsSync(c))
            return c;
    }
    return candidates[0];
}
function toElectronAccelerator(humanShortcut) {
    return humanShortcut
        .split('+')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
        const lower = part.toLowerCase();
        if (lower === 'ctrl' || lower === 'control' || lower === 'cmd' || lower === 'command') {
            return 'CommandOrControl';
        }
        if (lower === 'alt' || lower === 'option')
            return 'Alt';
        if (lower === 'shift')
            return 'Shift';
        if (lower === 'win' || lower === 'super' || lower === 'meta')
            return 'Super';
        if (lower === 'space')
            return 'Space';
        if (lower === 'esc' || lower === 'escape')
            return 'Escape';
        return part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    })
        .join('+');
}
function focusMainAndTriggerQuickAdd() {
    if (!mainWindow)
        return;
    if (mainWindow.isMinimized())
        mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('desktop:quickAdd');
}
let shortcutStatus = {
    shortcutRegistered: false,
    shortcutAccelerator: 'CommandOrControl+Shift+Space',
    shortcutError: undefined,
};
function registerGlobalQuickAddShortcut(humanShortcut) {
    electron_1.globalShortcut.unregisterAll();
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
        const ok = electron_1.globalShortcut.register(accel, focusMainAndTriggerQuickAdd);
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
    }
    catch (err) {
        shortcutStatus = {
            shortcutRegistered: false,
            shortcutAccelerator: accel,
            shortcutError: err instanceof Error ? err.message : `Invalid shortcut accelerator "${accel}".`,
        };
    }
}
function createTray() {
    const iconPath = resolveAssetPath('icon.png');
    if (!node_fs_1.default.existsSync(iconPath)) {
        appendMainLog(`Tray icon not found at ${iconPath}`);
        return;
    }
    const icon = electron_1.nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
    if (icon.isEmpty()) {
        appendMainLog(`Tray icon failed to load from ${iconPath}`);
        return;
    }
    tray = new electron_1.Tray(icon);
    tray.setToolTip('LifeOS — Obsidian Violet Desktop');
    const contextMenu = electron_1.Menu.buildFromTemplate([
        {
            label: 'Open LifeOS',
            click: () => {
                if (!mainWindow)
                    return;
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
                electron_1.app.quit();
            },
        },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
        if (!mainWindow)
            return;
        mainWindow.show();
        mainWindow.focus();
    });
}
function createWindow() {
    const iconPath = resolveAssetPath('icon.ico');
    mainWindow = new electron_1.BrowserWindow({
        width: 1440,
        height: 920,
        minWidth: 1120,
        minHeight: 740,
        show: false,
        backgroundColor: '#080809',
        title: 'LifeOS',
        icon: node_fs_1.default.existsSync(iconPath) ? iconPath : undefined,
        autoHideMenuBar: true,
        webPreferences: {
            preload: node_path_1.default.join(__dirname, '../preload/preload.js'),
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
        electron_1.dialog.showErrorBox('LifeOS Load Error', `Failed to load application UI (${code}): ${desc}`);
    });
    mainWindow.webContents.on('render-process-gone', (_e, details) => {
        appendMainLog(`render-process-gone: ${JSON.stringify(details)}`);
    });
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const isDev = process.env.NODE_ENV === 'development';
    if (isDev) {
        void mainWindow.loadURL('http://localhost:5173');
    }
    else {
        const indexHtml = node_path_1.default.resolve(__dirname, '../../dist/index.html');
        void mainWindow.loadFile(indexHtml);
    }
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}
const gotSingleInstanceLock = electron_1.app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    electron_1.app.quit();
}
else {
    electron_1.app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized())
                mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
    });
    electron_1.app.whenReady().then(() => {
        try {
            electron_1.app.setAppUserModelId('com.lifeos.desktop');
            electron_1.session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
                if (permission === 'media') {
                    callback(true);
                    return;
                }
                callback(false);
            });
            (0, migrate_1.runMigrations)();
            (0, seed_1.seedDatabaseIfEmpty)();
            (0, ipc_1.registerIpcHandlers)({
                onShortcutChanged: (newShortcut) => {
                    registerGlobalQuickAddShortcut(newShortcut);
                },
                getShortcutStatus: () => shortcutStatus,
                triggerQuickAdd: focusMainAndTriggerQuickAdd,
            });
            createWindow();
            createTray();
            const settings = (0, settingsService_1.getSettings)();
            registerGlobalQuickAddShortcut(settings.quickAddShortcut);
        }
        catch (err) {
            const msg = err instanceof Error ? err.stack || err.message : String(err);
            appendMainLog(`Startup error: ${msg}`);
            electron_1.dialog.showErrorBox('LifeOS Startup Error', msg);
            electron_1.app.quit();
        }
    });
    electron_1.app.on('before-quit', () => {
        electron_1.globalShortcut.unregisterAll();
        (0, client_1.closeDatabase)();
    });
    electron_1.app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            electron_1.app.quit();
        }
    });
}
