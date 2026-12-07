"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runMigrations = runMigrations;
const electron_1 = require("electron");
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const migrator_1 = require("drizzle-orm/better-sqlite3/migrator");
const client_1 = require("./client");
function resolveMigrationsFolder() {
    const candidates = [
        node_path_1.default.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'drizzle'),
        node_path_1.default.join(electron_1.app.getAppPath(), 'drizzle'),
        node_path_1.default.resolve(__dirname, '../../../drizzle'),
        node_path_1.default.resolve(process.cwd(), 'drizzle'),
    ];
    for (const candidate of candidates) {
        if (candidate && node_fs_1.default.existsSync(node_path_1.default.join(candidate, 'meta', '_journal.json'))) {
            return candidate;
        }
    }
    throw new Error(`Drizzle migrations folder not found. Checked: ${candidates.join(', ')}`);
}
function runMigrations() {
    const db = (0, client_1.getDb)();
    const migrationsFolder = resolveMigrationsFolder();
    (0, migrator_1.migrate)(db, { migrationsFolder });
}
