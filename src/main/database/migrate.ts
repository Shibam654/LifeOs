import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { getDb } from './client';

function resolveMigrationsFolder(): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'drizzle'),
    path.join(app.getAppPath(), 'drizzle'),
    path.resolve(__dirname, '../../../drizzle'),
    path.resolve(process.cwd(), 'drizzle'),
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(path.join(candidate, 'meta', '_journal.json'))) {
      return candidate;
    }
  }

  throw new Error(`Drizzle migrations folder not found. Checked: ${candidates.join(', ')}`);
}

export function runMigrations(): void {
  const db = getDb();
  const migrationsFolder = resolveMigrationsFolder();
  migrate(db, { migrationsFolder });
}
