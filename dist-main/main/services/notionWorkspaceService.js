"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAttachmentsDir = getAttachmentsDir;
exports.plainTextFromSegments = plainTextFromSegments;
exports.blocksToPlainText = blocksToPlainText;
exports.plainTextToInitialBlocks = plainTextToInitialBlocks;
exports.ensureBlocksForNote = ensureBlocksForNote;
exports.mapNoteToDto = mapNoteToDto;
exports.listAllNotesDtos = listAllNotesDtos;
exports.saveNoteBlocks = saveNoteBlocks;
exports.pickAndSaveAttachment = pickAndSaveAttachment;
exports.listAttachments = listAttachments;
exports.readAttachmentDataUrl = readAttachmentDataUrl;
exports.openAttachmentInOs = openAttachmentInOs;
exports.getWorkspaceDatabaseDto = getWorkspaceDatabaseDto;
exports.ensureStarterWorkspaceDatabase = ensureStarterWorkspaceDatabase;
exports.listWorkspaceDatabases = listWorkspaceDatabases;
exports.createWorkspaceDatabase = createWorkspaceDatabase;
exports.updateWorkspaceDatabase = updateWorkspaceDatabase;
exports.deleteWorkspaceDatabase = deleteWorkspaceDatabase;
exports.addWorkspaceDbProperty = addWorkspaceDbProperty;
exports.deleteWorkspaceDbProperty = deleteWorkspaceDbProperty;
exports.createWorkspaceDbRow = createWorkspaceDbRow;
exports.updateWorkspaceDbRow = updateWorkspaceDbRow;
exports.deleteWorkspaceDbRow = deleteWorkspaceDbRow;
const electron_1 = require("electron");
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const drizzle_orm_1 = require("drizzle-orm");
const client_1 = require("../database/client");
const schema_1 = require("../database/schema");
function safeJson(raw, fallback) {
    if (!raw)
        return fallback;
    try {
        return JSON.parse(raw);
    }
    catch {
        return fallback;
    }
}
function getAttachmentsDir() {
    const dir = node_path_1.default.join(electron_1.app.getPath('userData'), 'attachments');
    node_fs_1.default.mkdirSync(dir, { recursive: true });
    return dir;
}
function resolveAttachmentPath(storedFileName) {
    const baseDir = node_path_1.default.resolve(getAttachmentsDir());
    const candidate = node_path_1.default.resolve(baseDir, node_path_1.default.basename(storedFileName));
    if (!candidate.startsWith(baseDir + node_path_1.default.sep)) {
        throw new Error('Invalid attachment path.');
    }
    return candidate;
}
function detectMimeAndKind(fileName) {
    const ext = node_path_1.default.extname(fileName).toLowerCase();
    const imageMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.bmp': 'image/bmp',
    };
    if (imageMap[ext])
        return { mimeType: imageMap[ext], kind: 'image' };
    const videoMap = {
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.mov': 'video/quicktime',
    };
    if (videoMap[ext])
        return { mimeType: videoMap[ext], kind: 'video' };
    const audioMap = {
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        '.m4a': 'audio/mp4',
    };
    if (audioMap[ext])
        return { mimeType: audioMap[ext], kind: 'audio' };
    const docMap = {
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
function plainTextFromSegments(segments) {
    return segments.map((s) => s.text).join('');
}
function blocksToPlainText(blocks) {
    const lines = [];
    for (const block of blocks) {
        const text = plainTextFromSegments(block.richText).trim();
        switch (block.type) {
            case 'heading_1':
                if (text)
                    lines.push(`# ${text}`);
                break;
            case 'heading_2':
                if (text)
                    lines.push(`## ${text}`);
                break;
            case 'heading_3':
                if (text)
                    lines.push(`### ${text}`);
                break;
            case 'bulleted_list':
                if (text)
                    lines.push(`- ${text}`);
                break;
            case 'numbered_list':
                if (text)
                    lines.push(`1. ${text}`);
                break;
            case 'todo':
                if (text)
                    lines.push(`- [${block.props.checked ? 'x' : ' '}] ${text}`);
                break;
            case 'toggle': {
                const details = block.props.details ? plainTextFromSegments(block.props.details).trim() : '';
                if (text)
                    lines.push(`▸ ${text}${details ? `: ${details}` : ''}`);
                break;
            }
            case 'quote':
                if (text)
                    lines.push(`> ${text}`);
                break;
            case 'callout':
                if (text)
                    lines.push(`${block.props.icon ?? '💡'} ${text}`);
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
                if (text)
                    lines.push(text);
                break;
        }
    }
    return lines.join('\n\n');
}
function plainTextToInitialBlocks(content) {
    const lines = content.split(/\r?\n/);
    const result = [];
    let inCode = false;
    let codeLang = 'typescript';
    let codeLines = [];
    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (trimmed.startsWith('```')) {
            if (!inCode) {
                inCode = true;
                codeLang = trimmed.slice(3).trim() || 'typescript';
                codeLines = [];
            }
            else {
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
        if (!trimmed)
            continue;
        if (trimmed === '---' || trimmed === '***') {
            result.push({ type: 'divider', richText: [], props: {} });
        }
        else if (trimmed.startsWith('### ')) {
            result.push({ type: 'heading_3', richText: [{ text: trimmed.slice(4) }], props: {} });
        }
        else if (trimmed.startsWith('## ')) {
            result.push({ type: 'heading_2', richText: [{ text: trimmed.slice(3) }], props: {} });
        }
        else if (trimmed.startsWith('# ')) {
            result.push({ type: 'heading_1', richText: [{ text: trimmed.slice(2) }], props: {} });
        }
        else if (/^-\s*\[([ xX])\]\s+/.test(trimmed)) {
            const checked = /^-\s*\[[xX]\]/.test(trimmed);
            const label = trimmed.replace(/^-\s*\[[ xX]\]\s+/, '');
            result.push({ type: 'todo', richText: [{ text: label }], props: { checked } });
        }
        else if (/^[-*]\s+/.test(trimmed)) {
            result.push({ type: 'bulleted_list', richText: [{ text: trimmed.slice(2) }], props: {} });
        }
        else if (/^\d+\.\s+/.test(trimmed)) {
            result.push({
                type: 'numbered_list',
                richText: [{ text: trimmed.replace(/^\d+\.\s+/, '') }],
                props: {},
            });
        }
        else if (trimmed.startsWith('> ')) {
            result.push({ type: 'quote', richText: [{ text: trimmed.slice(2) }], props: {} });
        }
        else {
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
function mapBlockRow(row) {
    return {
        id: row.id,
        noteId: row.noteId,
        type: row.type,
        sortOrder: row.sortOrder,
        indent: row.indent,
        richText: safeJson(row.richTextJson, [{ text: '' }]),
        props: safeJson(row.propsJson, {}),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}
function ensureBlocksForNote(noteRow) {
    const db = (0, client_1.getDb)();
    const existing = db
        .select()
        .from(schema_1.noteBlocks)
        .where((0, drizzle_orm_1.eq)(schema_1.noteBlocks.noteId, noteRow.id))
        .orderBy((0, drizzle_orm_1.asc)(schema_1.noteBlocks.sortOrder), (0, drizzle_orm_1.asc)(schema_1.noteBlocks.id))
        .all();
    if (existing.length > 0) {
        return existing.map(mapBlockRow);
    }
    const nowIso = new Date().toISOString();
    const seedBlocks = plainTextToInitialBlocks(noteRow.content);
    const inserted = [];
    for (let i = 0; i < seedBlocks.length; i++) {
        const b = seedBlocks[i];
        const row = db
            .insert(schema_1.noteBlocks)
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
function mapNoteToDto(row, allNotesById, allLinks) {
    const db = (0, client_1.getDb)();
    const blocks = ensureBlocksForNote(row);
    const linkRows = allLinks ?? db.select().from(schema_1.noteLinks).where((0, drizzle_orm_1.eq)(schema_1.noteLinks.targetNoteId, row.id)).all();
    const backlinks = [];
    const seenSources = new Set();
    for (const l of linkRows) {
        if (l.targetNoteId !== row.id || l.sourceNoteId === row.id || seenSources.has(l.sourceNoteId)) {
            continue;
        }
        seenSources.add(l.sourceNoteId);
        const src = allNotesById?.get(l.sourceNoteId) ??
            db.select().from(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, l.sourceNoteId)).get();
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
        tags: safeJson(row.tagsJson, []),
        isFavorite: Boolean(row.isFavorite),
        sortOrder: row.sortOrder ?? 0,
        content: row.content,
        blocks,
        backlinks,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}
function listAllNotesDtos() {
    const db = (0, client_1.getDb)();
    const allRows = db
        .select()
        .from(schema_1.notes)
        .orderBy((0, drizzle_orm_1.desc)(schema_1.notes.isFavorite), (0, drizzle_orm_1.asc)(schema_1.notes.sortOrder), (0, drizzle_orm_1.desc)(schema_1.notes.updatedAt))
        .all();
    const notesMap = new Map(allRows.map((n) => [n.id, n]));
    const allLinks = db.select().from(schema_1.noteLinks).all();
    return allRows.map((row) => mapNoteToDto(row, notesMap, allLinks));
}
function saveNoteBlocks(noteId, blocks) {
    const db = (0, client_1.getDb)();
    const raw = (0, client_1.getRawSqlite)();
    const existingNote = db.select().from(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, noteId)).get();
    if (!existingNote) {
        throw new Error('Note not found.');
    }
    const nowIso = new Date().toISOString();
    const targetPageIds = new Set();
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
    const plainContent = blocksToPlainText(blocks.map((b) => ({
        type: b.type,
        richText: b.richText,
        props: b.props ?? {},
    })));
    const tx = raw.transaction(() => {
        db.delete(schema_1.noteBlocks).where((0, drizzle_orm_1.eq)(schema_1.noteBlocks.noteId, noteId)).run();
        for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            db.insert(schema_1.noteBlocks)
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
        db.delete(schema_1.noteLinks).where((0, drizzle_orm_1.eq)(schema_1.noteLinks.sourceNoteId, noteId)).run();
        for (const targetId of targetPageIds) {
            const targetExists = db.select().from(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, targetId)).get();
            if (targetExists) {
                db.insert(schema_1.noteLinks)
                    .values({
                    sourceNoteId: noteId,
                    targetNoteId: targetId,
                    createdAt: nowIso,
                })
                    .run();
            }
        }
        db.update(schema_1.notes)
            .set({ content: plainContent, updatedAt: nowIso })
            .where((0, drizzle_orm_1.eq)(schema_1.notes.id, noteId))
            .run();
    });
    tx();
    const updated = db.select().from(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, noteId)).get();
    return mapNoteToDto(updated);
}
async function pickAndSaveAttachment(noteId, filterMode) {
    const filters = filterMode === 'media'
        ? [
            {
                name: 'Images, Video & Audio',
                extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'mp4', 'webm', 'mp3', 'wav', 'ogg'],
            },
        ]
        : [{ name: 'All Files', extensions: ['*'] }];
    const result = await electron_1.dialog.showOpenDialog({
        title: filterMode === 'media' ? 'Select Image or Media File' : 'Attach File to LifeOS Note',
        properties: ['openFile'],
        filters,
    });
    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }
    const sourcePath = result.filePaths[0];
    const stat = node_fs_1.default.statSync(sourcePath);
    const originalName = node_path_1.default.basename(sourcePath);
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storedFileName = `${Date.now()}-${safeName}`;
    const destPath = resolveAttachmentPath(storedFileName);
    node_fs_1.default.copyFileSync(sourcePath, destPath);
    const { mimeType, kind } = detectMimeAndKind(originalName);
    const db = (0, client_1.getDb)();
    const row = db
        .insert(schema_1.attachments)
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
function listAttachments() {
    const db = (0, client_1.getDb)();
    return db
        .select()
        .from(schema_1.attachments)
        .orderBy((0, drizzle_orm_1.desc)(schema_1.attachments.id))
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
function readAttachmentDataUrl(attachmentId) {
    const db = (0, client_1.getDb)();
    const row = db.select().from(schema_1.attachments).where((0, drizzle_orm_1.eq)(schema_1.attachments.id, attachmentId)).get();
    if (!row)
        throw new Error('Attachment not found.');
    const filePath = resolveAttachmentPath(row.storedFileName);
    if (!node_fs_1.default.existsSync(filePath)) {
        throw new Error('Attached file missing from local vault.');
    }
    const stat = node_fs_1.default.statSync(filePath);
    if (stat.size > 25 * 1024 * 1024) {
        throw new Error('Media file exceeds 25 MB inline preview limit; open externally instead.');
    }
    const buf = node_fs_1.default.readFileSync(filePath);
    return {
        dataUrl: `data:${row.mimeType};base64,${buf.toString('base64')}`,
        fileName: row.fileName,
        mimeType: row.mimeType,
        byteSize: row.byteSize,
    };
}
async function openAttachmentInOs(attachmentId) {
    const db = (0, client_1.getDb)();
    const row = db.select().from(schema_1.attachments).where((0, drizzle_orm_1.eq)(schema_1.attachments.id, attachmentId)).get();
    if (!row)
        throw new Error('Attachment not found.');
    const filePath = resolveAttachmentPath(row.storedFileName);
    if (!node_fs_1.default.existsSync(filePath)) {
        throw new Error('Attached file not found on disk.');
    }
    const errMsg = await electron_1.shell.openPath(filePath);
    if (errMsg) {
        throw new Error(errMsg);
    }
}
function mapPropertyRow(row) {
    return {
        id: row.id,
        databaseId: row.databaseId,
        name: row.name,
        propType: row.propType,
        options: safeJson(row.optionsJson, []),
        sortOrder: row.sortOrder,
    };
}
function mapDbRow(row) {
    return {
        id: row.id,
        databaseId: row.databaseId,
        title: row.title,
        values: safeJson(row.valuesJson, {}),
        linkedNoteId: row.linkedNoteId ?? null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}
function getWorkspaceDatabaseDto(databaseId) {
    const db = (0, client_1.getDb)();
    const row = db
        .select()
        .from(schema_1.workspaceDatabases)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDatabases.id, databaseId))
        .get();
    if (!row)
        throw new Error('Database not found.');
    const props = db
        .select()
        .from(schema_1.workspaceDbProperties)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDbProperties.databaseId, databaseId))
        .orderBy((0, drizzle_orm_1.asc)(schema_1.workspaceDbProperties.sortOrder), (0, drizzle_orm_1.asc)(schema_1.workspaceDbProperties.id))
        .all()
        .map(mapPropertyRow);
    const rows = db
        .select()
        .from(schema_1.workspaceDbRows)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDbRows.databaseId, databaseId))
        .orderBy((0, drizzle_orm_1.asc)(schema_1.workspaceDbRows.id))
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
function ensureStarterWorkspaceDatabase() {
    const db = (0, client_1.getDb)();
    const flag = db
        .select()
        .from(schema_1.appSettings)
        .where((0, drizzle_orm_1.eq)(schema_1.appSettings.key, 'notion_workspace_seeded'))
        .get();
    if (flag)
        return;
    const existingCount = db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.workspaceDatabases).get()?.value ?? 0;
    const nowIso = new Date().toISOString();
    if (existingCount === 0) {
        const dbRow = db
            .insert(schema_1.workspaceDatabases)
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
            .insert(schema_1.workspaceDbProperties)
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
            .insert(schema_1.workspaceDbProperties)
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
            .insert(schema_1.workspaceDbProperties)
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
            .insert(schema_1.workspaceDbProperties)
            .values({
            databaseId: dbRow.id,
            name: 'Reviewed',
            propType: 'checkbox',
            optionsJson: '[]',
            sortOrder: 3,
        })
            .returning()
            .get();
        const allNotes = db.select().from(schema_1.notes).all();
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
            db.insert(schema_1.workspaceDbRows)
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
    db.insert(schema_1.appSettings)
        .values({ key: 'notion_workspace_seeded', valueJson: 'true', updatedAt: nowIso })
        .onConflictDoNothing()
        .run();
}
function listWorkspaceDatabases() {
    ensureStarterWorkspaceDatabase();
    const db = (0, client_1.getDb)();
    return db
        .select()
        .from(schema_1.workspaceDatabases)
        .orderBy((0, drizzle_orm_1.asc)(schema_1.workspaceDatabases.id))
        .all()
        .map((r) => getWorkspaceDatabaseDto(r.id));
}
function createWorkspaceDatabase(input) {
    const db = (0, client_1.getDb)();
    const nowIso = new Date().toISOString();
    const row = db
        .insert(schema_1.workspaceDatabases)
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
    db.insert(schema_1.workspaceDbProperties)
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
function updateWorkspaceDatabase(input) {
    const db = (0, client_1.getDb)();
    const existing = db
        .select()
        .from(schema_1.workspaceDatabases)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDatabases.id, input.id))
        .get();
    if (!existing)
        throw new Error('Database not found.');
    db.update(schema_1.workspaceDatabases)
        .set({
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        icon: input.icon ?? existing.icon,
        defaultView: input.defaultView ?? existing.defaultView,
        updatedAt: new Date().toISOString(),
    })
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDatabases.id, input.id))
        .run();
    return getWorkspaceDatabaseDto(input.id);
}
function deleteWorkspaceDatabase(id) {
    const db = (0, client_1.getDb)();
    db.delete(schema_1.workspaceDatabases).where((0, drizzle_orm_1.eq)(schema_1.workspaceDatabases.id, id)).run();
}
function addWorkspaceDbProperty(input) {
    const db = (0, client_1.getDb)();
    const current = db
        .select()
        .from(schema_1.workspaceDbProperties)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDbProperties.databaseId, input.databaseId))
        .all();
    db.insert(schema_1.workspaceDbProperties)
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
function deleteWorkspaceDbProperty(databaseId, propertyId) {
    const db = (0, client_1.getDb)();
    db.delete(schema_1.workspaceDbProperties).where((0, drizzle_orm_1.eq)(schema_1.workspaceDbProperties.id, propertyId)).run();
    return getWorkspaceDatabaseDto(databaseId);
}
function createWorkspaceDbRow(input) {
    const db = (0, client_1.getDb)();
    const nowIso = new Date().toISOString();
    let linkedNoteId = null;
    if (input.createLinkedNote) {
        const page = db
            .insert(schema_1.notes)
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
    db.insert(schema_1.workspaceDbRows)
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
function updateWorkspaceDbRow(input) {
    const db = (0, client_1.getDb)();
    const existing = db
        .select()
        .from(schema_1.workspaceDbRows)
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDbRows.id, input.rowId))
        .get();
    if (!existing)
        throw new Error('Database row not found.');
    db.update(schema_1.workspaceDbRows)
        .set({
        title: input.title ?? existing.title,
        valuesJson: input.values !== undefined ? JSON.stringify(input.values) : existing.valuesJson,
        linkedNoteId: input.linkedNoteId !== undefined ? input.linkedNoteId : existing.linkedNoteId,
        updatedAt: new Date().toISOString(),
    })
        .where((0, drizzle_orm_1.eq)(schema_1.workspaceDbRows.id, input.rowId))
        .run();
    return getWorkspaceDatabaseDto(input.databaseId);
}
function deleteWorkspaceDbRow(databaseId, rowId) {
    const db = (0, client_1.getDb)();
    db.delete(schema_1.workspaceDbRows).where((0, drizzle_orm_1.eq)(schema_1.workspaceDbRows.id, rowId)).run();
    return getWorkspaceDatabaseDto(databaseId);
}
