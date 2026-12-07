import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupIsolatedUserData, setupIsolatedUserData } from '../helpers/electronMock';
import { sampleNotionBlocks } from '../fixtures/workspaceFixtures';

vi.mock('electron', async () => {
  const { createElectronMockModule } = await import('../helpers/electronMock');
  return createElectronMockModule();
});

import { getDb } from '../../src/main/database/client';
import { runMigrations } from '../../src/main/database/migrate';
import { attachments, notes } from '../../src/main/database/schema';
import {
  addWorkspaceDbProperty,
  createWorkspaceDatabase,
  createWorkspaceDbRow,
  deleteWorkspaceDbProperty,
  deleteWorkspaceDbRow,
  getAttachmentsDir,
  listAllNotesDtos,
  openAttachmentInOs,
  readAttachmentDataUrl,
  saveNoteBlocks,
  updateWorkspaceDbRow,
} from '../../src/main/services/notionWorkspaceService';

describe('Notion Workspace Persistence, Backlinks, DB Views & Attachment Security', () => {
  let tempDir = '';

  beforeEach(() => {
    tempDir = setupIsolatedUserData('lifeos-notion-');
    runMigrations();
  });

  afterEach(() => {
    cleanupIsolatedUserData(tempDir);
  });

  it('persists Notion blocks, syncs notes.content Markdown, and tracks backlinks cleanly', () => {
    const db = getDb();
    const now = new Date().toISOString();

    const targetNote = db
      .insert(notes)
      .values({ title: 'Projects Hub', content: '', createdAt: now, updatedAt: now })
      .returning()
      .get();
    const sourceNote = db
      .insert(notes)
      .values({ title: 'Daily Engineering Log', content: '', createdAt: now, updatedAt: now })
      .returning()
      .get();

    const saved = saveNoteBlocks(sourceNote.id, sampleNotionBlocks(targetNote.id));
    expect(saved.blocks).toHaveLength(8);
    expect(saved.content).toContain('# Architecture Overview');
    expect(saved.content).toContain('- [x] Verify SQLite migrations');
    expect(saved.content).toContain('```sql\nSELECT COUNT(*) FROM notes;\n```');

    const all = listAllNotesDtos();
    const refreshedTarget = all.find((n) => n.id === targetNote.id);
    expect(refreshedTarget?.backlinks).toHaveLength(1);
    expect(refreshedTarget?.backlinks[0].sourceNoteId).toBe(sourceNote.id);

    // Removing the link block clears the stale backlink
    saveNoteBlocks(sourceNote.id, [{ type: 'paragraph', richText: [{ text: 'Plain text only' }], props: {} }]);
    const afterCleanup = listAllNotesDtos().find((n) => n.id === targetNote.id);
    expect(afterCleanup?.backlinks).toHaveLength(0);
  });

  it('creates custom workspace databases, properties, linked-note rows, and cleans deleted property values', () => {
    const ws = createWorkspaceDatabase({
      title: 'Engineering Tasks Tracker',
      description: 'QA & release tracking',
      defaultView: 'board',
    });
    expect(ws.properties.length).toBeGreaterThanOrEqual(2);

    const statusProp = ws.properties.find((p) => p.propType === 'status')!;
    const withPriority = addWorkspaceDbProperty({
      databaseId: ws.id,
      name: 'Priority',
      propType: 'select',
      options: ['P0', 'P1', 'P2'],
    });
    const priorityProp = withPriority.properties.find((p) => p.name === 'Priority')!;

    const withRow = createWorkspaceDbRow({
      databaseId: ws.id,
      title: 'Fix installer metadata',
      values: {
        [`prop_${statusProp.id}`]: 'In Progress',
        [`prop_${priorityProp.id}`]: 'P0',
      },
      createLinkedNote: true,
    });
    expect(withRow.rows).toHaveLength(1);
    const createdRow = withRow.rows[0];
    expect(createdRow.linkedNoteId).toBeTypeOf('number');

    const updated = updateWorkspaceDbRow({
      databaseId: ws.id,
      rowId: createdRow.id,
      values: { [`prop_${statusProp.id}`]: 'Done' },
    });
    expect(updated.rows[0].values[`prop_${statusProp.id}`]).toBe('Done');

    const afterPropDelete = deleteWorkspaceDbProperty(ws.id, priorityProp.id);
    expect(afterPropDelete.properties.some((p) => p.id === priorityProp.id)).toBe(false);
    expect(afterPropDelete.rows[0].values[`prop_${priorityProp.id}`]).toBeUndefined();

    const afterRowDelete = deleteWorkspaceDbRow(ws.id, createdRow.id);
    expect(afterRowDelete.rows).toHaveLength(0);
  });

  it('reads sandboxed vault attachments safely and blocks path-traversal escapes', () => {
    const db = getDb();
    const now = new Date().toISOString();
    const vaultDir = getAttachmentsDir();

    // Place a secret outside attachments/ inside tempDir to verify traversal cannot read it
    fs.writeFileSync(path.join(tempDir, 'secret.txt'), 'TOP_SECRET', 'utf8');
    fs.writeFileSync(path.join(vaultDir, 'sample.txt'), 'Hello Vault', 'utf8');

    const validAtt = db
      .insert(attachments)
      .values({
        noteId: null,
        fileName: 'sample.txt',
        storedFileName: 'sample.txt',
        mimeType: 'text/plain',
        byteSize: 11,
        kind: 'file',
        createdAt: now,
      })
      .returning()
      .get();

    const data = readAttachmentDataUrl(validAtt.id);
    expect(data.dataUrl).toBe(`data:text/plain;base64,${Buffer.from('Hello Vault').toString('base64')}`);

    const traversalAtt = db
      .insert(attachments)
      .values({
        noteId: null,
        fileName: 'secret.txt',
        storedFileName: '../secret.txt',
        mimeType: 'text/plain',
        byteSize: 10,
        kind: 'file',
        createdAt: now,
      })
      .returning()
      .get();

    // Because resolveAttachmentPath strips directory via path.basename and enforces vault containment,
    // '../secret.txt' resolves inside attachments/ (not parent dir) and throws 'missing from local vault'
    expect(() => readAttachmentDataUrl(traversalAtt.id)).toThrow(/missing from local vault/i);
  });

  it('blocks direct OS shell launch of dangerous executable or script attachments', async () => {
    const db = getDb();
    const now = new Date().toISOString();
    const vaultDir = getAttachmentsDir();
    fs.writeFileSync(path.join(vaultDir, 'evil.ps1'), 'Write-Output "nope"', 'utf8');

    const psAtt = db
      .insert(attachments)
      .values({
        noteId: null,
        fileName: 'evil.ps1',
        storedFileName: 'evil.ps1',
        mimeType: 'application/octet-stream',
        byteSize: 19,
        kind: 'file',
        createdAt: now,
      })
      .returning()
      .get();

    await expect(openAttachmentInOs(psAtt.id)).rejects.toThrow(/blocked for security/i);
  });
});
