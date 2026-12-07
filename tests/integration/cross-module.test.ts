import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupIsolatedUserData, setupIsolatedUserData } from '../helpers/electronMock';

vi.mock('electron', async () => {
  const { createElectronMockModule } = await import('../helpers/electronMock');
  return createElectronMockModule();
});

vi.mock('electron-store', () => {
  return {
    default: class MockElectronStore<T extends Record<string, unknown>> {
      private data: Record<string, unknown>;
      constructor(opts: { defaults?: T } = {}) {
        this.data = { ...(opts.defaults ?? {}) };
      }
      get(key: string) {
        return this.data[key];
      }
      set(key: string, value: unknown) {
        this.data[key] = value;
      }
    },
  };
});

import { getDb } from '../../src/main/database/client';
import { runMigrations } from '../../src/main/database/migrate';
import { seedDatabaseIfEmpty } from '../../src/main/database/seed';
import { aiMemories, appSettings, notes, projects, tasks } from '../../src/main/database/schema';
import {
  buildContextSnapshot,
  buildLearnedMemorySnapshot,
  saveLearnedMemories,
} from '../../src/main/services/geminiService';
import {
  getElevenLabsApiKey,
  getGeminiApiKey,
  getSettings,
  updateSettings,
} from '../../src/main/services/settingsService';
import { saveNoteBlocks } from '../../src/main/services/notionWorkspaceService';

describe('Cross-Module Integration: Settings, AI Context, Learned Memories & Notion Sync', () => {
  let tempDir = '';

  beforeEach(() => {
    tempDir = setupIsolatedUserData('lifeos-int-');
    runMigrations();
    seedDatabaseIfEmpty();
  });

  afterEach(() => {
    cleanupIsolatedUserData(tempDir);
  });

  it('persists API keys without ever exposing raw secrets on getSettings() DTO and mirrors preferences to SQLite', () => {
    const shortcutSpy = vi.fn();
    const updated = updateSettings(
      {
        displayName: 'Shibam QA',
        geminiApiKey: 'AIzaSyFakeTestSecretKey123456789',
        elevenLabsApiKey: 'sk_test_elevenlabs_secret_987654',
        elevenLabsVoiceId: 'pNInz6obpgDQGcFmaJgB',
        quickAddShortcut: 'Ctrl + Alt + N',
      },
      shortcutSpy
    );

    expect(shortcutSpy).toHaveBeenCalledWith('Ctrl + Alt + N');
    expect(updated.displayName).toBe('Shibam QA');
    expect(updated.hasGeminiApiKey).toBe(true);
    expect(updated.hasElevenLabsApiKey).toBe(true);

    const serialized = JSON.stringify(getSettings());
    expect(serialized).not.toContain('AIzaSyFakeTestSecretKey123456789');
    expect(serialized).not.toContain('sk_test_elevenlabs_secret_987654');

    expect(getGeminiApiKey()).toBe('AIzaSyFakeTestSecretKey123456789');
    expect(getElevenLabsApiKey()).toBe('sk_test_elevenlabs_secret_987654');

    const row = getDb().select().from(appSettings).where(eq(appSettings.key, 'desktop_preferences')).get();
    expect(row).toBeDefined();
    expect(JSON.parse(row!.valueJson).displayName).toBe('Shibam QA');
  });

  it('feeds synced Notion note blocks, projects, and tasks into the AI context snapshot and deduplicates learned memories', () => {
    const db = getDb();
    const now = new Date().toISOString();

    const proj = db
      .insert(projects)
      .values({ category: 'Engineering', title: 'QA Pipeline', description: 'CI release readiness', createdAt: now, updatedAt: now })
      .returning()
      .get();

    db.insert(tasks)
      .values({ projectId: proj.id, title: 'Verify Windows installer', status: 'in_progress', priority: 'high_impact', inDailyFocus: true, createdAt: now })
      .run();

    const note = db
      .insert(notes)
      .values({ title: 'Release Checklist', content: '', createdAt: now, updatedAt: now })
      .returning()
      .get();
    saveNoteBlocks(note.id, [
      { type: 'heading_1', richText: [{ text: 'Release Gate' }], props: {} },
      { type: 'todo', richText: [{ text: 'Pass integrity check' }], props: { checked: true } },
    ]);

    const snapshot = buildContextSnapshot(['projects', 'notes']);
    expect(snapshot).toContain('QA Pipeline');
    expect(snapshot).toContain('Verify Windows installer');
    expect(snapshot).toContain('Release Checklist');
    expect(snapshot).toContain('Pass integrity check');

    const saved1 = saveLearnedMemories(
      [
        { category: 'preference', fact: 'Prefers concise bulleted release reports' },
        { category: 'study', fact: 'Focuses best during morning 90-minute blocks' },
      ],
      'chat'
    );
    const saved2 = saveLearnedMemories(
      [{ category: 'preference', fact: 'prefers concise bulleted release reports' }],
      'chat'
    );
    expect(saved1).toHaveLength(2);
    expect(saved2).toHaveLength(1);
    expect(saved2[0].mentions).toBe(2);

    const memoryPrompt = buildLearnedMemorySnapshot();
    expect(memoryPrompt).toContain('Prefers concise bulleted release reports');
    expect(db.select().from(aiMemories).all().length).toBe(2);
  });
});
