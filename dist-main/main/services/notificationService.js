"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.showDesktopNotification = showDesktopNotification;
const electron_1 = require("electron");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
function resolveIconPath() {
    const candidates = [
        node_path_1.default.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'assets', 'icon.png'),
        node_path_1.default.join(process.resourcesPath ?? '', 'assets', 'icon.png'),
        node_path_1.default.resolve(__dirname, '../../../assets', 'icon.png'),
    ];
    for (const c of candidates) {
        if (c && node_fs_1.default.existsSync(c))
            return c;
    }
    return undefined;
}
function showDesktopNotification(title, body) {
    if (!electron_1.Notification.isSupported())
        return;
    const icon = resolveIconPath();
    const notification = new electron_1.Notification({
        title,
        body,
        icon,
    });
    notification.show();
}
