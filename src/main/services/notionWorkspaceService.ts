import { app, dialog, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { asc, count, desc, eq } from 'drizzle-orm';
import type {
  AttachmentDTO,
  BlockType,
  NoteBacklinkDTO,
  NoteBlockDTO,
  NoteBlockProps,
  NoteDTO,
  RichTextSegment,
  WorkspaceDatabaseDTO,
  WorkspaceDatabaseViewType,
  WorkspaceDbPropertyDTO,
  WorkspaceDbRowDTO,
  WorkspacePropType,
} from '../../shared/types';
import { getDb, getRawSqlite } from '../database/client';
import { isBlockedExecutableAttachment } from '../security/validators';
import {
  appSettings,
  attachments,
  noteBlocks,
  noteLinks,
  notes,
  workspaceDatabases,
  workspaceDbProperties,
  workspaceDbRows,
} from '../database/schema';

export interface NoteBlockInput {
  type: BlockType;
  indent?: number;
  richText: RichTextSegment[];
  props?: NoteBlockProps;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getAttachmentsDir(): string {
  const dir = path.join(app.getPath('userData'), 'attachments');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function resolveAttachmentPath(storedFileName: string): string {
  const baseDir = path.resolve(getAttachmentsDir());
  const candidate = path.resolve(baseDir, path.basename(storedFileName));
  if (!candidate.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid attachment path.');
  }
  return candidate;
}

function detectMimeAndKind(fileName: string): {
  mimeType: string;
  kind: 'image' | 'video' | 'audio' | 'file';
} {
  const ext = path.extname(fileName).toLowerCase();
  const imageMap: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
  };
  if (imageMap[ext]) return { mimeType: imageMap[ext], kind: 'image' };

  const videoMap: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
  };
  if (videoMap[ext]) return { mimeType: videoMap[ext], kind: 'video' };

  const audioMap: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
  };
  if (audioMap[ext]) return { mimeType: audioMap[ext], kind: 'audio' };

  const docMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.json': 'application/json',
    '.csv': 'text/csv',
    '.zip': 'application/zip',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
  return { mimeType: docMap[ext] ?? 'application/octet-stream', kind: 'file' };
}

export function plainTextFromSegments(segments: RichTextSegment[]): string {
  return segments.map((s) => s.text).join('');
}

export function blocksToPlainText(blocks: Array<{ type: BlockType; richText: RichTextSegment[]; props: NoteBlockProps }>): string {
  const lines: string[] = [];
  for (const block of blocks) {
    const text = plainTextFromSegments(block.richText).trim();
    switch (block.type) {
      case 'heading_1':
        if (text) lines.push(`# ${text}`);
        break;
      case 'heading_2':
        if (text) lines.push(`## ${text}`);
        break;
      case 'heading_3':
        if (text) lines.push(`### ${text}`);
        break;
      case 'bulleted_list':
        if (text) lines.push(`- ${text}`);
        break;
      case 'numbered_list':
        if (text) lines.push(`1. ${text}`);
        break;
      case 'todo':
        if (text) lines.push(`- [${block.props.checked ? 'x' : ' '}] ${text}`);
        break;
      case 'toggle': {
        const details = block.props.details ? plainTextFromSegments(block.props.details).trim() : '';
        if (text) lines.push(`▸ ${text}${details ? `: ${details}` : ''}`);
        break;
      }
      case 'quote':
        if (text) lines.push(`> ${text}`);
        break;
      case 'callout':
        if (text) lines.push(`${block.props.icon ?? '💡'} ${text}`);
        break;
      case 'code':
        lines.push(`\`\`\`${block.props.language ?? 'typescript'}\n${plainTextFromSegments(block.richText)}\n\`\`\``);
        break;
      case 'divider':
        lines.push('---');
        break;
      case 'table':
        for (const row of block.props.rows ?? []) {
          lines.push(`| ${row.join(' | ')} |`);
        }
        break;
      case 'media':
        lines.push(`[Media: ${block.props.caption || block.props.fileName || block.props.url || 'Embedded'}]`);
        break;
      case 'file':
        lines.push(`[File Attachment: ${block.props.fileName || 'Document'}]`);
        break;
      case 'database_view':
        lines.push(`[Linked Database View: ${block.props.sourceType ?? 'custom'}]`);
        break;
      default:
        if (text) lines.push(text);
        break;
    }
  }
  return lines.join('\n\n');
}

export function plainTextToInitialBlocks(content: string): NoteBlockInput[] {
  const lines = content.split(/\r?\n/);
  const result: NoteBlockInput[] = [];
  let inCode = false;
  let codeLang = 'typescript';
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLang = trimmed.slice(3).trim() || 'typescript';
        codeLines = [];
      } else {
        result.push({
          type: 'code',
          richText: [{ text: codeLines.join('\n') }],
          props: { language: codeLang },
        });
        inCode = false;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) continue;

    if (trimmed === '---' || trimmed === '***') {
      result.push({ type: 'divider', richText: [], props: {} });
    } else if (trimmed.startsWith('### ')) {
      result.push({ type: 'heading_3', richText: [{ text: trimmed.slice(4) }], props: {} });
    } else if (trimmed.startsWith('## ')) {
      result.push({ type: 'heading_2', richText: [{ text: trimmed.slice(3) }], props: {} });
    } else if (trimmed.startsWith('# ')) {
      result.push({ type: 'heading_1', richText: [{ text: trimmed.slice(2) }], props: {} });
    } else if (/^-\s*\[([ xX])\]\s+/.test(trimmed)) {
      const checked = /^-\s*\[[xX]\]/.test(trimmed);
      const label = trimmed.replace(/^-\s*\[[ xX]\]\s+/, '');
      result.push({ type: 'todo', richText: [{ text: label }], props: { checked } });
    } else if (/^[-*]\s+/.test(trimmed)) {
      result.push({ type: 'bulleted_list', richText: [{ text: trimmed.slice(2) }], props: {} });
    } else if (/^\d+\.\s+/.test(trimmed)) {
      result.push({
        type: 'numbered_list',
        richText: [{ text: trimmed.replace(/^\d+\.\s+/, '') }],
        props: {},
      });
    } else if (trimmed.startsWith('> ')) {
      result.push({ type: 'quote', richText: [{ text: trimmed.slice(2) }], props: {} });
    } else {
      result.push({ type: 'paragraph', richText: [{ text: trimmed }], props: {} });
    }
  }

  if (inCode && codeLines.length > 0) {
    result.push({
      type: 'code',
      richText: [{ text: codeLines.join('\n') }],
      props: { language: codeLang },
    });
  }

  if (result.length === 0) {
    result.push({ type: 'paragraph', richText: [{ text: '' }], props: {} });
  }
  return result;
}

function mapBlockRow(row: typeof noteBlocks.$inferSelect): NoteBlockDTO {
  return {
    id: row.id,
    noteId: row.noteId,
    type: row.type as BlockType,
    sortOrder: row.sortOrder,
    indent: row.indent,
    richText: safeJson<RichTextSegment[]>(row.richTextJson, [{ text: '' }]),
    props: safeJson<NoteBlockProps>(row.propsJson, {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function ensureBlocksForNote(noteRow: typeof notes.$inferSelect): NoteBlockDTO[] {
  const db = getDb();
  const existing = db
    .select()
    .from(noteBlocks)
    .where(eq(noteBlocks.noteId, noteRow.id))
    .orderBy(asc(noteBlocks.sortOrder), asc(noteBlocks.id))
    .all();

  if (existing.length > 0) {
    return existing.map(mapBlockRow);
  }

  const nowIso = new Date().toISOString();
  const seedBlocks = plainTextToInitialBlocks(noteRow.content);
  const inserted: NoteBlockDTO[] = [];
  for (let i = 0; i < seedBlocks.length; i++) {
    const b = seedBlocks[i];
    const row = db
      .insert(noteBlocks)
      .values({
        noteId: noteRow.id,
        type: b.type,
        sortOrder: i,
        indent: b.indent ?? 0,
        richTextJson: JSON.stringify(b.richText),
        propsJson: JSON.stringify(b.props ?? {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning()
      .get();
    inserted.push(mapBlockRow(row));
  }
  return inserted;
}

export function mapNoteToDto(
  row: typeof notes.$inferSelect,
  allNotesById?: Map<number, typeof notes.$inferSelect>,
  allLinks?: Array<typeof noteLinks.$inferSelect>
): NoteDTO {
  const db = getDb();
  const blocks = ensureBlocksForNote(row);
  const linkRows =
    allLinks ?? db.select().from(noteLinks).where(eq(noteLinks.targetNoteId, row.id)).all();

  const backlinks: NoteBacklinkDTO[] = [];
  const seenSources = new Set<number>();
  for (const l of linkRows) {
    if (l.targetNoteId !== row.id || l.sourceNoteId === row.id || seenSources.has(l.sourceNoteId)) {
      continue;
    }
    seenSources.add(l.sourceNoteId);
    const src =
      allNotesById?.get(l.sourceNoteId) ??
      db.select().from(notes).where(eq(notes.id, l.sourceNoteId)).get();
    if (src) {
      backlinks.push({
        sourceNoteId: src.id,
        sourceTitle: src.title,
        sourceIcon: src.icon,
      });
    }
  }

  return {
    id: row.id,
    parentId: row.parentId ?? null,
    title: row.title,
    icon: row.icon || '📄',
    category: row.category,
    tags: safeJson<string[]>(row.tagsJson, []),
    isFavorite: Boolean(row.isFavorite),
    sortOrder: row.sortOrder ?? 0,
    content: row.content,
    blocks,
    backlinks,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listAllNotesDtos(): NoteDTO[] {
  const db = getDb();
  const allRows = db
    .select()
    .from(notes)
    .orderBy(desc(notes.isFavorite), asc(notes.sortOrder), desc(notes.updatedAt))
    .all();
  const notesMap = new Map(allRows.map((n) => [n.id, n]));
  const allLinks = db.select().from(noteLinks).all();
  return allRows.map((row) => mapNoteToDto(row, notesMap, allLinks));
}

export function saveNoteBlocks(noteId: number, blocks: NoteBlockInput[]): NoteDTO {
  const db = getDb();
  const raw = getRawSqlite();
  const existingNote = db.select().from(notes).where(eq(notes.id, noteId)).get();
  if (!existingNote) {
    throw new Error('Note not found.');
  }

  const nowIso = new Date().toISOString();
  const targetPageIds = new Set<number>();

  for (const b of blocks) {
    for (const seg of b.richText ?? []) {
      if (typeof seg.pageLinkId === 'number' && seg.pageLinkId > 0 && seg.pageLinkId !== noteId) {
        targetPageIds.add(seg.pageLinkId);
      }
    }
    for (const seg of b.props?.details ?? []) {
      if (typeof seg.pageLinkId === 'number' && seg.pageLinkId > 0 && seg.pageLinkId !== noteId) {
        targetPageIds.add(seg.pageLinkId);
      }
    }
  }

  const plainContent = blocksToPlainText(
    blocks.map((b) => ({
      type: b.type,
      richText: b.richText,
      props: b.props ?? {},
    }))
  );

  const tx = raw.transaction(() => {
    db.delete(noteBlocks).where(eq(noteBlocks.noteId, noteId)).run();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      db.insert(noteBlocks)
        .values({
          noteId,
          type: b.type,
          sortOrder: i,
          indent: Math.max(0, Math.min(4, b.indent ?? 0)),
          richTextJson: JSON.stringify(b.richText ?? []),
          propsJson: JSON.stringify(b.props ?? {}),
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    }

    db.delete(noteLinks).where(eq(noteLinks.sourceNoteId, noteId)).run();
    for (const targetId of targetPageIds) {
      const targetExists = db.select().from(notes).where(eq(notes.id, targetId)).get();
      if (targetExists) {
        db.insert(noteLinks)
          .values({
            sourceNoteId: noteId,
            targetNoteId: targetId,
            createdAt: nowIso,
          })
          .run();
      }
    }

    db.update(notes)
      .set({ content: plainContent, updatedAt: nowIso })
      .where(eq(notes.id, noteId))
      .run();
  });

  tx();
  const updated = db.select().from(notes).where(eq(notes.id, noteId)).get()!;
  return mapNoteToDto(updated);
}

export async function pickAndSaveAttachment(
  noteId: number | null,
  filterMode: 'media' | 'any'
): Promise<AttachmentDTO | null> {
  const filters =
    filterMode === 'media'
      ? [
          {
            name: 'Images, Video & Audio',
            extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'mp4', 'webm', 'mp3', 'wav', 'ogg'],
          },
        ]
      : [{ name: 'All Files', extensions: ['*'] }];

  const result = await dialog.showOpenDialog({
    title: filterMode === 'media' ? 'Select Image or Media File' : 'Attach File to LifeOS Note',
    properties: ['openFile'],
    filters,
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  const sourcePath = result.filePaths[0];
  const stat = fs.statSync(sourcePath);
  const originalName = path.basename(sourcePath);
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storedFileName = `${Date.now()}-${safeName}`;
  const destPath = resolveAttachmentPath(storedFileName);
  fs.copyFileSync(sourcePath, destPath);

  const { mimeType, kind } = detectMimeAndKind(originalName);
  const db = getDb();
  const row = db
    .insert(attachments)
    .values({
      noteId: noteId ?? null,
      fileName: originalName,
      storedFileName,
      mimeType,
      byteSize: stat.size,
      kind,
      createdAt: new Date().toISOString(),
    })
    .returning()
    .get();

  return {
    id: row.id,
    noteId: row.noteId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    kind: row.kind,
    createdAt: row.createdAt,
  };
}

export function listAttachments(): AttachmentDTO[] {
  const db = getDb();
  return db
    .select()
    .from(attachments)
    .orderBy(desc(attachments.id))
    .all()
    .map((row) => ({
      id: row.id,
      noteId: row.noteId,
      fileName: row.fileName,
      mimeType: row.mimeType,
      byteSize: row.byteSize,
      kind: row.kind,
      createdAt: row.createdAt,
    }));
}

export function readAttachmentDataUrl(attachmentId: number): {
  dataUrl: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
} {
  const db = getDb();
  const row = db.select().from(attachments).where(eq(attachments.id, attachmentId)).get();
  if (!row) throw new Error('Attachment not found.');
  if (isBlockedExecutableAttachment(row.fileName) || isBlockedExecutableAttachment(row.storedFileName)) {
    throw new Error('Opening executable or script attachments directly is blocked for security.');
  }
  const filePath = resolveAttachmentPath(row.storedFileName);
  if (!fs.existsSync(filePath)) {
    throw new Error('Attached file missing from local vault.');
  }
  const stat = fs.statSync(filePath);
  if (stat.size > 25 * 1024 * 1024) {
    throw new Error('Media file exceeds 25 MB inline preview limit; open externally instead.');
  }
  const buf = fs.readFileSync(filePath);
  return {
    dataUrl: `data:${row.mimeType};base64,${buf.toString('base64')}`,
    fileName: row.fileName,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
  };
}

export async function openAttachmentInOs(attachmentId: number): Promise<void> {
  const db = getDb();
  const row = db.select().from(attachments).where(eq(attachments.id, attachmentId)).get();
  if (!row) throw new Error('Attachment not found.');
  if (isBlockedExecutableAttachment(row.fileName) || isBlockedExecutableAttachment(row.storedFileName)) {
    throw new Error('Opening executable or script attachments directly is blocked for security.');
  }
  const filePath = resolveAttachmentPath(row.storedFileName);
  if (!fs.existsSync(filePath)) {
    throw new Error('Attached file not found on disk.');
  }
  const errMsg = await shell.openPath(filePath);
  if (errMsg) {
    throw new Error(errMsg);
  }
}

function mapPropertyRow(row: typeof workspaceDbProperties.$inferSelect): WorkspaceDbPropertyDTO {
  return {
    id: row.id,
    databaseId: row.databaseId,
    name: row.name,
    propType: row.propType,
    options: safeJson<string[]>(row.optionsJson, []),
    sortOrder: row.sortOrder,
  };
}

function mapDbRow(row: typeof workspaceDbRows.$inferSelect): WorkspaceDbRowDTO {
  return {
    id: row.id,
    databaseId: row.databaseId,
    title: row.title,
    values: safeJson<Record<string, string | number | boolean | null>>(row.valuesJson, {}),
    linkedNoteId: row.linkedNoteId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function getWorkspaceDatabaseDto(databaseId: number): WorkspaceDatabaseDTO {
  const db = getDb();
  const row = db
    .select()
    .from(workspaceDatabases)
    .where(eq(workspaceDatabases.id, databaseId))
    .get();
  if (!row) throw new Error('Database not found.');
  const props = db
    .select()
    .from(workspaceDbProperties)
    .where(eq(workspaceDbProperties.databaseId, databaseId))
    .orderBy(asc(workspaceDbProperties.sortOrder), asc(workspaceDbProperties.id))
    .all()
    .map(mapPropertyRow);
  const rows = db
    .select()
    .from(workspaceDbRows)
    .where(eq(workspaceDbRows.databaseId, databaseId))
    .orderBy(asc(workspaceDbRows.id))
    .all()
    .map(mapDbRow);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    icon: row.icon,
    defaultView: row.defaultView,
    properties: props,
    rows,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function ensureStarterWorkspaceDatabase(): void {
  const db = getDb();
  const flag = db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, 'notion_workspace_seeded'))
    .get();
  if (flag) return;

  const existingCount = db.select({ value: count() }).from(workspaceDatabases).get()?.value ?? 0;
  const nowIso = new Date().toISOString();

  if (existingCount === 0) {
    const dbRow = db
      .insert(workspaceDatabases)
      .values({
        title: 'Knowledge & Reading Tracker',
        description: 'Connected Notion-style SQLite database for specs, study guides, and active notes',
        icon: '🗃️',
        defaultView: 'table',
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning()
      .get();

    const statusProp = db
      .insert(workspaceDbProperties)
      .values({
        databaseId: dbRow.id,
        name: 'Status',
        propType: 'status',
        optionsJson: JSON.stringify(['To Read', 'In Review', 'Mastered']),
        sortOrder: 0,
      })
      .returning()
      .get();

    const areaProp = db
      .insert(workspaceDbProperties)
      .values({
        databaseId: dbRow.id,
        name: 'Area',
        propType: 'select',
        optionsJson: JSON.stringify(['Design', 'Computer Science', 'Productivity', 'General']),
        sortOrder: 1,
      })
      .returning()
      .get();

    const dateProp = db
      .insert(workspaceDbProperties)
      .values({
        databaseId: dbRow.id,
        name: 'Target Date',
        propType: 'date',
        optionsJson: '[]',
        sortOrder: 2,
      })
      .returning()
      .get();

    const doneProp = db
      .insert(workspaceDbProperties)
      .values({
        databaseId: dbRow.id,
        name: 'Reviewed',
        propType: 'checkbox',
        optionsJson: '[]',
        sortOrder: 3,
      })
      .returning()
      .get();

    const allNotes = db.select().from(notes).all();
    const todayIso = nowIso.slice(0, 10);

    const sampleRows = [
      {
        title: allNotes[0]?.title ?? 'Obsidian Violet Architecture Spec',
        status: 'Mastered',
        area: 'Design',
        reviewed: true,
        linkedNoteId: allNotes[0]?.id ?? null,
      },
      {
        title: allNotes[1]?.title ?? 'Dynamic Programming Patterns',
        status: 'In Review',
        area: 'Computer Science',
        reviewed: false,
        linkedNoteId: allNotes[1]?.id ?? null,
      },
      {
        title: allNotes[2]?.title ?? 'PM Weekly Sync Action Items',
        status: 'To Read',
        area: 'Productivity',
        reviewed: false,
        linkedNoteId: allNotes[2]?.id ?? null,
      },
    ];

    for (const item of sampleRows) {
      db.insert(workspaceDbRows)
        .values({
          databaseId: dbRow.id,
          title: item.title,
          valuesJson: JSON.stringify({
            [String(statusProp.id)]: item.status,
            [String(areaProp.id)]: item.area,
            [String(dateProp.id)]: todayIso,
            [String(doneProp.id)]: item.reviewed,
          }),
          linkedNoteId: item.linkedNoteId,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    }
  }

  db.insert(appSettings)
    .values({ key: 'notion_workspace_seeded', valueJson: 'true', updatedAt: nowIso })
    .onConflictDoNothing()
    .run();
}

export function listWorkspaceDatabases(): WorkspaceDatabaseDTO[] {
  ensureStarterWorkspaceDatabase();
  const db = getDb();
  return db
    .select()
    .from(workspaceDatabases)
    .orderBy(asc(workspaceDatabases.id))
    .all()
    .map((r) => getWorkspaceDatabaseDto(r.id));
}

export function createWorkspaceDatabase(input: {
  title: string;
  description?: string;
  icon?: string;
  defaultView?: WorkspaceDatabaseViewType;
}): WorkspaceDatabaseDTO {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const row = db
    .insert(workspaceDatabases)
    .values({
      title: input.title,
      description: input.description ?? '',
      icon: input.icon ?? '🗃️',
      defaultView: input.defaultView ?? 'table',
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .returning()
    .get();

  db.insert(workspaceDbProperties)
    .values([
      {
        databaseId: row.id,
        name: 'Status',
        propType: 'status',
        optionsJson: JSON.stringify(['Backlog', 'In Progress', 'Done']),
        sortOrder: 0,
      },
      {
        databaseId: row.id,
        name: 'Due Date',
        propType: 'date',
        optionsJson: '[]',
        sortOrder: 1,
      },
      {
        databaseId: row.id,
        name: 'Done',
        propType: 'checkbox',
        optionsJson: '[]',
        sortOrder: 2,
      },
    ])
    .run();

  return getWorkspaceDatabaseDto(row.id);
}

export function updateWorkspaceDatabase(input: {
  id: number;
  title?: string;
  description?: string;
  icon?: string;
  defaultView?: WorkspaceDatabaseViewType;
}): WorkspaceDatabaseDTO {
  const db = getDb();
  const existing = db
    .select()
    .from(workspaceDatabases)
    .where(eq(workspaceDatabases.id, input.id))
    .get();
  if (!existing) throw new Error('Database not found.');
  db.update(workspaceDatabases)
    .set({
      title: input.title ?? existing.title,
      description: input.description ?? existing.description,
      icon: input.icon ?? existing.icon,
      defaultView: input.defaultView ?? existing.defaultView,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(workspaceDatabases.id, input.id))
    .run();
  return getWorkspaceDatabaseDto(input.id);
}

export function deleteWorkspaceDatabase(id: number): void {
  const db = getDb();
  db.delete(workspaceDatabases).where(eq(workspaceDatabases.id, id)).run();
}

export function addWorkspaceDbProperty(input: {
  databaseId: number;
  name: string;
  propType: WorkspacePropType;
  options?: string[];
}): WorkspaceDatabaseDTO {
  const db = getDb();
  const current = db
    .select()
    .from(workspaceDbProperties)
    .where(eq(workspaceDbProperties.databaseId, input.databaseId))
    .all();
  db.insert(workspaceDbProperties)
    .values({
      databaseId: input.databaseId,
      name: input.name,
      propType: input.propType,
      optionsJson: JSON.stringify(input.options ?? []),
      sortOrder: current.length,
    })
    .run();
  return getWorkspaceDatabaseDto(input.databaseId);
}

export function deleteWorkspaceDbProperty(databaseId: number, propertyId: number): WorkspaceDatabaseDTO {
  const db = getDb();
  db.delete(workspaceDbProperties).where(eq(workspaceDbProperties.id, propertyId)).run();
  return getWorkspaceDatabaseDto(databaseId);
}

export function createWorkspaceDbRow(input: {
  databaseId: number;
  title: string;
  values?: Record<string, string | number | boolean | null>;
  createLinkedNote?: boolean;
}): WorkspaceDatabaseDTO {
  const db = getDb();
  const nowIso = new Date().toISOString();
  let linkedNoteId: number | null = null;
  if (input.createLinkedNote) {
    const page = db
      .insert(notes)
      .values({
        title: input.title,
        icon: '📄',
        category: 'Database Page',
        tagsJson: JSON.stringify(['Database']),
        content: `# ${input.title}\n\nLinked page created from database row.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning()
      .get();
    linkedNoteId = page.id;
  }

  db.insert(workspaceDbRows)
    .values({
      databaseId: input.databaseId,
      title: input.title,
      valuesJson: JSON.stringify(input.values ?? {}),
      linkedNoteId,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .run();
  return getWorkspaceDatabaseDto(input.databaseId);
}

export function updateWorkspaceDbRow(input: {
  databaseId: number;
  rowId: number;
  title?: string;
  values?: Record<string, string | number | boolean | null>;
  linkedNoteId?: number | null;
}): WorkspaceDatabaseDTO {
  const db = getDb();
  const existing = db
    .select()
    .from(workspaceDbRows)
    .where(eq(workspaceDbRows.id, input.rowId))
    .get();
  if (!existing) throw new Error('Database row not found.');
  db.update(workspaceDbRows)
    .set({
      title: input.title ?? existing.title,
      valuesJson: input.values !== undefined ? JSON.stringify(input.values) : existing.valuesJson,
      linkedNoteId: input.linkedNoteId !== undefined ? input.linkedNoteId : existing.linkedNoteId,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(workspaceDbRows.id, input.rowId))
    .run();
  return getWorkspaceDatabaseDto(input.databaseId);
}

export function deleteWorkspaceDbRow(databaseId: number, rowId: number): WorkspaceDatabaseDTO {
  const db = getDb();
  db.delete(workspaceDbRows).where(eq(workspaceDbRows.id, rowId)).run();
  return getWorkspaceDatabaseDto(databaseId);
}
