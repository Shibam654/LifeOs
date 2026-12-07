import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupIsolatedUserData, setupIsolatedUserData } from '../helpers/electronMock';

vi.mock('electron', async () => {
  const { createElectronMockModule } = await import('../helpers/electronMock');
  return createElectronMockModule();
});

import { closeDatabase, getDatabasePath, getDb, getRawSqlite } from '../../src/main/database/client';
import { runMigrations } from '../../src/main/database/migrate';
import { seedDatabaseIfEmpty } from '../../src/main/database/seed';
import {
  assignments,
  attendance,
  notes,
  noteBlocks,
  projects,
  subjects,
  tasks,
  workspaceDatabases,
  workspaceDbProperties,
  workspaceDbRows,
} from '../../src/main/database/schema';

const EXPECTED_TABLES = [
  'app_settings',
  'projects',
  'tasks',
  'goals',
  'habits',
  'events',
  'subjects',
  'attendance',
  'assignments',
  'notes',
  'note_blocks',
  'note_links',
  'attachments',
  'workspace_databases',
  'workspace_db_properties',
  'workspace_db_rows',
  'ai_conversations',
  'ai_messages',
  'ai_memories',
  'live_voice_sessions',
  'live_voice_turns',
];

describe('SQLite Migrations, Integrity, Cascades & Backup/Restore', () => {
  let tempDir = '';

  beforeEach(() => {
    tempDir = setupIsolatedUserData('lifeos-db-');
  });

  afterEach(() => {
    cleanupIsolatedUserData(tempDir);
  });

  it('creates all 21 schema tables cleanly via Drizzle migrations and passes SQLite pragmas', () => {
    runMigrations();
    const sqlite = getRawSqlite();

    const rows = sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'`)
      .all() as Array<{ name: string }>;
    const tableNames = rows.map((r) => r.name);

    for (const expected of EXPECTED_TABLES) {
      expect(tableNames).toContain(expected);
    }

    const journalMode = sqlite.pragma('journal_mode', { simple: true });
    const fkEnabled = sqlite.pragma('foreign_keys', { simple: true });
    const integrity = sqlite.pragma('integrity_check', { simple: true });
    const fkViolations = sqlite.pragma('foreign_key_check');

    expect(journalMode).toBe('wal');
    expect(fkEnabled).toBe(1);
    expect(integrity).toBe('ok');
    expect(fkViolations).toEqual([]);
  });

  it('upgrades a legacy v0 database to latest migrations while preserving existing user data', () => {
    const dbPath = getDatabasePath();
    closeDatabase();

    // Bootstrap legacy schema from initial migration only
    const legacySqlite = new Database(dbPath);
    const initialSql = fs.readFileSync(path.resolve(process.cwd(), 'drizzle', '0000_large_lake.sql'), 'utf8');
    const statements = initialSql.split('--> statement-breakpoint').map((s) => s.trim()).filter(Boolean);
    for (const stmt of statements) {
      legacySqlite.exec(stmt);
    }

    // Record migration 0000 in __drizzle_migrations matching Drizzle journal timestamp
    const journal = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'drizzle', 'meta', '_journal.json'), 'utf8')
    ) as { entries: Array<{ when: number }> };
    legacySqlite.exec(`
      CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
        id SERIAL PRIMARY KEY,
        hash text NOT NULL,
        created_at numeric
      );
    `);
    legacySqlite
      .prepare('INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)')
      .run('legacy_0000', journal.entries[0].when);

    const now = new Date().toISOString();
    legacySqlite
      .prepare(
        'INSERT INTO notes (title, category, tags_json, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run('Legacy Architecture Spec', 'Engineering', '["legacy"]', '# Legacy Header\n- Keep me', now, now);
    legacySqlite.close();

    // Run upgrade migrations (0001 -> 0003) and seeding
    runMigrations();
    seedDatabaseIfEmpty();

    const db = getDb();
    const preserved = db.select().from(notes).where(eq(notes.title, 'Legacy Architecture Spec')).get();
    expect(preserved).toBeDefined();
    expect(preserved?.content).toContain('Legacy Header');
    expect(preserved?.isFavorite).toBe(false);

    const integrity = getRawSqlite().pragma('integrity_check', { simple: true });
    expect(integrity).toBe('ok');
  });

  it('enforces foreign key cascades and SET NULL relationships cleanly', () => {
    runMigrations();
    const db = getDb();
    const now = new Date().toISOString();

    // Project -> Task SET NULL
    const project = db
      .insert(projects)
      .values({ category: 'Work', title: 'Alpha', description: '', createdAt: now, updatedAt: now })
      .returning()
      .get();
    const task = db
      .insert(tasks)
      .values({ projectId: project.id, title: 'Subtask A', createdAt: now })
      .returning()
      .get();
    db.delete(projects).where(eq(projects.id, project.id)).run();
    const orphanTask = db.select().from(tasks).where(eq(tasks.id, task.id)).get();
    expect(orphanTask?.projectId).toBeNull();

    // Subject -> attendance + assignments CASCADE
    const subject = db
      .insert(subjects)
      .values({ code: 'CS101', name: 'Systems', createdAt: now })
      .returning()
      .get();
    db.insert(attendance)
      .values({ subjectId: subject.id, dateIso: '2026-12-07', status: 'present', createdAt: now })
      .run();
    db.insert(assignments)
      .values({ subjectId: subject.id, title: 'Lab 1', dueLabel: 'Fri', dueAt: now, createdAt: now })
      .run();
    db.delete(subjects).where(eq(subjects.id, subject.id)).run();
    expect(db.select().from(attendance).where(eq(attendance.subjectId, subject.id)).all()).toHaveLength(0);
    expect(db.select().from(assignments).where(eq(assignments.subjectId, subject.id)).all()).toHaveLength(0);

    // Workspace DB -> properties & rows CASCADE
    const wsDb = db
      .insert(workspaceDatabases)
      .values({ title: 'DB1', createdAt: now, updatedAt: now })
      .returning()
      .get();
    db.insert(workspaceDbProperties)
      .values({ databaseId: wsDb.id, name: 'Status', propType: 'status', createdAt: now })
      .run();
    db.insert(workspaceDbRows)
      .values({ databaseId: wsDb.id, title: 'Row 1', createdAt: now, updatedAt: now })
      .run();
    db.delete(workspaceDatabases).where(eq(workspaceDatabases.id, wsDb.id)).run();
    expect(db.select().from(workspaceDbProperties).where(eq(workspaceDbProperties.databaseId, wsDb.id)).all()).toHaveLength(0);
    expect(db.select().from(workspaceDbRows).where(eq(workspaceDbRows.databaseId, wsDb.id)).all()).toHaveLength(0);
  });

  it('rolls back partial writes cleanly when an error occurs inside a SQLite transaction', () => {
    runMigrations();
    const db = getDb();
    const raw = getRawSqlite();
    const now = new Date().toISOString();

    const note = db
      .insert(notes)
      .values({ title: 'Transactional Note', content: 'Initial', createdAt: now, updatedAt: now })
      .returning()
      .get();

    const failingTx = raw.transaction(() => {
      db.insert(noteBlocks)
        .values({ noteId: note.id, type: 'paragraph', sortOrder: 0, richTextJson: '[{"text":"Should rollback"}]', createdAt: now, updatedAt: now })
        .run();
      throw new Error('Simulated mid-transaction failure');
    });

    expect(() => failingTx()).toThrow('Simulated mid-transaction failure');
    expect(db.select().from(noteBlocks).where(eq(noteBlocks.noteId, note.id)).all()).toHaveLength(0);
  });

  it('supports atomic SQLite backup and clean restore verification', async () => {
    runMigrations();
    seedDatabaseIfEmpty();
    const db = getDb();
    const raw = getRawSqlite();

    const beforeCount = db.select().from(notes).all().length;
    const backupPath = path.join(tempDir, 'lifeos-backup.db');
    await raw.backup(backupPath);

    // Mutate live DB after backup
    const now = new Date().toISOString();
    db.insert(notes)
      .values({ title: 'Post-Backup Ephemeral Note', content: 'Temporary', createdAt: now, updatedAt: now })
      .run();
    expect(db.select().from(notes).all().length).toBe(beforeCount + 1);

    // Close DB, restore backup file over live path, reopen & verify integrity
    const livePath = getDatabasePath();
    closeDatabase();
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(livePath + suffix)) fs.rmSync(livePath + suffix, { force: true });
    }
    fs.copyFileSync(backupPath, livePath);

    const restoredIntegrity = getRawSqlite().pragma('integrity_check', { simple: true });
    const restoredCount = getDb().select().from(notes).all().length;

    expect(restoredIntegrity).toBe('ok');
    expect(restoredCount).toBe(beforeCount);
  });
});
