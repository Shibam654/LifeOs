"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerIpcHandlers = registerIpcHandlers;
const electron_1 = require("electron");
const drizzle_orm_1 = require("drizzle-orm");
const zod_1 = require("zod");
const client_1 = require("../database/client");
const schema_1 = require("../database/schema");
const validators_1 = require("../security/validators");
const geminiService_1 = require("../services/geminiService");
const elevenLabsService_1 = require("../services/elevenLabsService");
const liveVoiceService_1 = require("../services/liveVoiceService");
const notificationService_1 = require("../services/notificationService");
const notionWorkspaceService_1 = require("../services/notionWorkspaceService");
const settingsService_1 = require("../services/settingsService");
function safeJsonParse(raw, fallback) {
    if (!raw)
        return fallback;
    try {
        return JSON.parse(raw);
    }
    catch {
        return fallback;
    }
}
function mapEventRow(row) {
    return {
        id: row.id,
        category: row.category,
        title: row.title,
        description: row.description,
        agenda: safeJsonParse(row.agendaJson, []),
        dateIso: row.dateIso,
        startTime: row.startTime,
        endTime: row.endTime,
        meetingUrl: row.meetingUrl,
        isHighlighted: row.isHighlighted,
        createdAt: row.createdAt,
    };
}
function mapMessageRow(row) {
    return {
        id: row.id,
        conversationId: row.conversationId,
        role: row.role,
        content: row.content,
        proposal: safeJsonParse(row.proposalJson, null),
        proposalStatus: row.proposalStatus,
        createdAt: row.createdAt,
    };
}
function getConversationDto(conversationId) {
    const db = (0, client_1.getDb)();
    const conv = db.select().from(schema_1.aiConversations).where((0, drizzle_orm_1.eq)(schema_1.aiConversations.id, conversationId)).get();
    if (!conv) {
        throw new Error('Conversation not found');
    }
    const msgs = db
        .select()
        .from(schema_1.aiMessages)
        .where((0, drizzle_orm_1.eq)(schema_1.aiMessages.conversationId, conversationId))
        .orderBy((0, drizzle_orm_1.asc)(schema_1.aiMessages.id))
        .all()
        .map(mapMessageRow);
    return {
        id: conv.id,
        title: conv.title,
        contextModules: safeJsonParse(conv.contextModulesJson, ['planner', 'projects']),
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        messages: msgs,
    };
}
function listAllConversations() {
    const db = (0, client_1.getDb)();
    const convs = db.select().from(schema_1.aiConversations).orderBy((0, drizzle_orm_1.desc)(schema_1.aiConversations.updatedAt)).all();
    return convs.map((c) => getConversationDto(c.id));
}
function registerIpcHandlers(onShortcutOrOptions) {
    const options = typeof onShortcutOrOptions === 'function'
        ? { onShortcutChanged: onShortcutOrOptions }
        : onShortcutOrOptions;
    const onShortcutChanged = options.onShortcutChanged;
    const db = (0, client_1.getDb)();
    electron_1.ipcMain.handle('lifeos:bootstrap', () => {
        return {
            settings: (0, settingsService_1.getSettings)(),
            projects: db.select().from(schema_1.projects).orderBy((0, drizzle_orm_1.desc)(schema_1.projects.isFeatured), (0, drizzle_orm_1.asc)(schema_1.projects.id)).all(),
            tasks: db.select().from(schema_1.tasks).orderBy((0, drizzle_orm_1.asc)(schema_1.tasks.id)).all(),
            goals: db.select().from(schema_1.goals).orderBy((0, drizzle_orm_1.asc)(schema_1.goals.id)).all(),
            habits: db.select().from(schema_1.habits).orderBy((0, drizzle_orm_1.asc)(schema_1.habits.id)).all(),
            events: db
                .select()
                .from(schema_1.events)
                .orderBy((0, drizzle_orm_1.asc)(schema_1.events.dateIso), (0, drizzle_orm_1.asc)(schema_1.events.startTime))
                .all()
                .map(mapEventRow),
            subjects: db.select().from(schema_1.subjects).orderBy((0, drizzle_orm_1.desc)(schema_1.subjects.isFeatured), (0, drizzle_orm_1.asc)(schema_1.subjects.id)).all(),
            attendance: db.select().from(schema_1.attendance).orderBy((0, drizzle_orm_1.desc)(schema_1.attendance.dateIso)).all(),
            assignments: db.select().from(schema_1.assignments).orderBy((0, drizzle_orm_1.asc)(schema_1.assignments.id)).all(),
            notes: (0, notionWorkspaceService_1.listAllNotesDtos)(),
            workspaceDatabases: (0, notionWorkspaceService_1.listWorkspaceDatabases)(),
            attachments: (0, notionWorkspaceService_1.listAttachments)(),
            conversations: listAllConversations(),
            aiMemories: db
                .select()
                .from(schema_1.aiMemories)
                .orderBy((0, drizzle_orm_1.desc)(schema_1.aiMemories.mentions), (0, drizzle_orm_1.desc)(schema_1.aiMemories.updatedAt))
                .all(),
            liveVoiceSessions: (0, liveVoiceService_1.listLiveVoiceSessions)(),
        };
    });
    // Projects
    electron_1.ipcMain.handle('projects:create', (_e, raw) => {
        const input = validators_1.createProjectSchema.parse(raw);
        const nowIso = new Date().toISOString();
        return db
            .insert(schema_1.projects)
            .values({
            category: input.category,
            title: input.title,
            description: input.description,
            progress: input.progress ?? 0,
            isFeatured: input.isFeatured ?? false,
            createdAt: nowIso,
            updatedAt: nowIso,
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('projects:update', (_e, raw) => {
        const input = validators_1.updateProjectSchema.parse(raw);
        const existing = db.select().from(schema_1.projects).where((0, drizzle_orm_1.eq)(schema_1.projects.id, input.id)).get();
        if (!existing)
            throw new Error('Project not found');
        return db
            .update(schema_1.projects)
            .set({
            category: input.category ?? existing.category,
            title: input.title ?? existing.title,
            description: input.description ?? existing.description,
            progress: input.progress ?? existing.progress,
            isFeatured: input.isFeatured ?? existing.isFeatured,
            updatedAt: new Date().toISOString(),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.projects.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('projects:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.projects).where((0, drizzle_orm_1.eq)(schema_1.projects.id, id)).run();
    });
    // Tasks
    electron_1.ipcMain.handle('tasks:create', (_e, raw) => {
        const input = validators_1.createTaskSchema.parse(raw);
        const nowIso = new Date().toISOString();
        const status = input.status ?? 'todo';
        return db
            .insert(schema_1.tasks)
            .values({
            projectId: input.projectId ?? null,
            title: input.title,
            status,
            priority: input.priority ?? 'normal',
            tag: input.tag ?? 'General',
            dueLabel: input.dueLabel ?? 'Today',
            dueTime: input.dueTime ?? null,
            inDailyFocus: input.inDailyFocus ?? false,
            completedAt: status === 'done' ? nowIso : null,
            createdAt: nowIso,
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('tasks:update', (_e, raw) => {
        const input = validators_1.updateTaskSchema.parse(raw);
        const existing = db.select().from(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, input.id)).get();
        if (!existing)
            throw new Error('Task not found');
        const nextStatus = input.status ?? existing.status;
        const completedAt = nextStatus === 'done'
            ? existing.completedAt ?? new Date().toISOString()
            : null;
        return db
            .update(schema_1.tasks)
            .set({
            projectId: input.projectId !== undefined ? input.projectId : existing.projectId,
            title: input.title ?? existing.title,
            status: nextStatus,
            priority: input.priority ?? existing.priority,
            tag: input.tag ?? existing.tag,
            dueLabel: input.dueLabel ?? existing.dueLabel,
            dueTime: input.dueTime !== undefined ? input.dueTime : existing.dueTime,
            inDailyFocus: input.inDailyFocus ?? existing.inDailyFocus,
            completedAt,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.tasks.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('tasks:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, id)).run();
    });
    // Goals
    electron_1.ipcMain.handle('goals:create', (_e, raw) => {
        const input = validators_1.createGoalSchema.parse(raw);
        return db
            .insert(schema_1.goals)
            .values({
            title: input.title,
            quarter: input.quarter ?? 'Q4',
            progress: input.progress ?? 0,
            targetValue: input.targetValue ?? 100,
            currentValue: input.currentValue ?? 0,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('goals:update', (_e, raw) => {
        const input = validators_1.updateGoalSchema.parse(raw);
        const existing = db.select().from(schema_1.goals).where((0, drizzle_orm_1.eq)(schema_1.goals.id, input.id)).get();
        if (!existing)
            throw new Error('Goal not found');
        return db
            .update(schema_1.goals)
            .set({
            title: input.title ?? existing.title,
            quarter: input.quarter ?? existing.quarter,
            progress: input.progress ?? existing.progress,
            targetValue: input.targetValue ?? existing.targetValue,
            currentValue: input.currentValue ?? existing.currentValue,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.goals.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('goals:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.goals).where((0, drizzle_orm_1.eq)(schema_1.goals.id, id)).run();
    });
    // Habits
    electron_1.ipcMain.handle('habits:create', (_e, raw) => {
        const input = validators_1.createHabitSchema.parse(raw);
        return db
            .insert(schema_1.habits)
            .values({
            title: input.title,
            streakDays: input.streakDays ?? 0,
            weeklyTarget: input.weeklyTarget ?? 5,
            weeklyCompleted: input.weeklyCompleted ?? 0,
            lastCompletedDate: null,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('habits:update', (_e, raw) => {
        const input = validators_1.updateHabitSchema.parse(raw);
        const existing = db.select().from(schema_1.habits).where((0, drizzle_orm_1.eq)(schema_1.habits.id, input.id)).get();
        if (!existing)
            throw new Error('Habit not found');
        return db
            .update(schema_1.habits)
            .set({
            title: input.title ?? existing.title,
            streakDays: input.streakDays ?? existing.streakDays,
            weeklyTarget: input.weeklyTarget ?? existing.weeklyTarget,
            weeklyCompleted: input.weeklyCompleted ?? existing.weeklyCompleted,
            lastCompletedDate: input.lastCompletedDate !== undefined ? input.lastCompletedDate : existing.lastCompletedDate,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.habits.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('habits:logToday', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        const existing = db.select().from(schema_1.habits).where((0, drizzle_orm_1.eq)(schema_1.habits.id, id)).get();
        if (!existing)
            throw new Error('Habit not found');
        const todayIso = new Date().toISOString().slice(0, 10);
        if (existing.lastCompletedDate === todayIso) {
            return existing;
        }
        return db
            .update(schema_1.habits)
            .set({
            streakDays: existing.streakDays + 1,
            weeklyCompleted: Math.min(existing.weeklyTarget, existing.weeklyCompleted + 1),
            lastCompletedDate: todayIso,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.habits.id, id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('habits:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.habits).where((0, drizzle_orm_1.eq)(schema_1.habits.id, id)).run();
    });
    // Events
    electron_1.ipcMain.handle('events:create', (_e, raw) => {
        const input = validators_1.createEventSchema.parse(raw);
        const row = db
            .insert(schema_1.events)
            .values({
            category: input.category,
            title: input.title,
            description: input.description ?? '',
            agendaJson: JSON.stringify(input.agenda ?? []),
            dateIso: input.dateIso,
            startTime: input.startTime,
            endTime: input.endTime,
            meetingUrl: input.meetingUrl ? input.meetingUrl : null,
            isHighlighted: input.isHighlighted ?? false,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
        return mapEventRow(row);
    });
    electron_1.ipcMain.handle('events:update', (_e, raw) => {
        const input = validators_1.updateEventSchema.parse(raw);
        const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, input.id)).get();
        if (!existing)
            throw new Error('Event not found');
        const row = db
            .update(schema_1.events)
            .set({
            category: input.category ?? existing.category,
            title: input.title ?? existing.title,
            description: input.description ?? existing.description,
            agendaJson: input.agenda ? JSON.stringify(input.agenda) : existing.agendaJson,
            dateIso: input.dateIso ?? existing.dateIso,
            startTime: input.startTime ?? existing.startTime,
            endTime: input.endTime ?? existing.endTime,
            meetingUrl: input.meetingUrl !== undefined ? input.meetingUrl || null : existing.meetingUrl,
            isHighlighted: input.isHighlighted ?? existing.isHighlighted,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.events.id, input.id))
            .returning()
            .get();
        return mapEventRow(row);
    });
    electron_1.ipcMain.handle('events:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, id)).run();
    });
    electron_1.ipcMain.handle('events:autoSchedule', async (_e, rawDateIso) => {
        try {
            const dateIso = validators_1.dateIsoSchema.parse(rawDateIso);
            const suggestions = await (0, geminiService_1.autoScheduleDayWithGemini)(dateIso);
            const nowIso = new Date().toISOString();
            const created = [];
            for (const s of suggestions) {
                const row = db
                    .insert(schema_1.events)
                    .values({
                    category: s.category || 'Deep Work',
                    title: s.title,
                    description: s.description || '',
                    agendaJson: JSON.stringify([]),
                    dateIso,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    meetingUrl: null,
                    isHighlighted: false,
                    createdAt: nowIso,
                })
                    .returning()
                    .get();
                created.push(mapEventRow(row));
            }
            return { ok: true, data: created };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Auto-schedule failed' };
        }
    });
    // Student Center
    electron_1.ipcMain.handle('subjects:create', (_e, raw) => {
        const input = validators_1.createSubjectSchema.parse(raw);
        return db
            .insert(schema_1.subjects)
            .values({
            code: input.code,
            name: input.name,
            semester: input.semester ?? 'Fall Semester 2026',
            gradePercent: input.gradePercent ?? 90,
            credits: input.credits ?? 3,
            isFeatured: input.isFeatured ?? false,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('subjects:update', (_e, raw) => {
        const input = validators_1.updateSubjectSchema.parse(raw);
        const existing = db.select().from(schema_1.subjects).where((0, drizzle_orm_1.eq)(schema_1.subjects.id, input.id)).get();
        if (!existing)
            throw new Error('Subject not found');
        return db
            .update(schema_1.subjects)
            .set({
            code: input.code ?? existing.code,
            name: input.name ?? existing.name,
            semester: input.semester ?? existing.semester,
            gradePercent: input.gradePercent ?? existing.gradePercent,
            credits: input.credits ?? existing.credits,
            isFeatured: input.isFeatured ?? existing.isFeatured,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.subjects.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('subjects:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.subjects).where((0, drizzle_orm_1.eq)(schema_1.subjects.id, id)).run();
    });
    electron_1.ipcMain.handle('attendance:create', (_e, raw) => {
        const input = validators_1.createAttendanceSchema.parse(raw);
        return db
            .insert(schema_1.attendance)
            .values({
            subjectId: input.subjectId,
            dateIso: input.dateIso,
            status: input.status,
            notes: input.notes ?? null,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('attendance:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.attendance).where((0, drizzle_orm_1.eq)(schema_1.attendance.id, id)).run();
    });
    electron_1.ipcMain.handle('assignments:create', (_e, raw) => {
        const input = validators_1.createAssignmentSchema.parse(raw);
        return db
            .insert(schema_1.assignments)
            .values({
            subjectId: input.subjectId,
            title: input.title,
            submissionType: input.submissionType ?? 'Submission portal',
            dueLabel: input.dueLabel,
            dueAt: input.dueAt,
            status: input.status ?? 'pending',
            score: input.score ?? null,
            createdAt: new Date().toISOString(),
        })
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('assignments:update', (_e, raw) => {
        const input = validators_1.updateAssignmentSchema.parse(raw);
        const existing = db.select().from(schema_1.assignments).where((0, drizzle_orm_1.eq)(schema_1.assignments.id, input.id)).get();
        if (!existing)
            throw new Error('Assignment not found');
        return db
            .update(schema_1.assignments)
            .set({
            title: input.title ?? existing.title,
            submissionType: input.submissionType ?? existing.submissionType,
            dueLabel: input.dueLabel ?? existing.dueLabel,
            dueAt: input.dueAt ?? existing.dueAt,
            status: input.status ?? existing.status,
            score: input.score !== undefined ? input.score : existing.score,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.assignments.id, input.id))
            .returning()
            .get();
    });
    electron_1.ipcMain.handle('assignments:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.assignments).where((0, drizzle_orm_1.eq)(schema_1.assignments.id, id)).run();
    });
    // Notes & Notion Blocks / Attachments / Workspace Databases
    electron_1.ipcMain.handle('notes:create', (_e, raw) => {
        const input = validators_1.createNoteSchema.parse(raw);
        const nowIso = new Date().toISOString();
        const row = db
            .insert(schema_1.notes)
            .values({
            parentId: input.parentId ?? null,
            title: input.title,
            icon: input.icon ?? '📄',
            category: input.category ?? 'General',
            tagsJson: JSON.stringify(input.tags ?? ['Note']),
            isFavorite: input.isFavorite ?? false,
            content: input.content ?? '',
            createdAt: nowIso,
            updatedAt: nowIso,
        })
            .returning()
            .get();
        return (0, notionWorkspaceService_1.mapNoteToDto)(row);
    });
    electron_1.ipcMain.handle('notes:update', (_e, raw) => {
        const input = validators_1.updateNoteSchema.parse(raw);
        const existing = db.select().from(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, input.id)).get();
        if (!existing)
            throw new Error('Note not found');
        const row = db
            .update(schema_1.notes)
            .set({
            parentId: input.parentId !== undefined ? input.parentId : existing.parentId,
            title: input.title ?? existing.title,
            icon: input.icon ?? existing.icon,
            category: input.category ?? existing.category,
            tagsJson: input.tags ? JSON.stringify(input.tags) : existing.tagsJson,
            isFavorite: input.isFavorite !== undefined ? input.isFavorite : existing.isFavorite,
            content: input.content ?? existing.content,
            updatedAt: new Date().toISOString(),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.notes.id, input.id))
            .returning()
            .get();
        return (0, notionWorkspaceService_1.mapNoteToDto)(row);
    });
    electron_1.ipcMain.handle('notes:saveBlocks', (_e, raw) => {
        const input = validators_1.saveNoteBlocksSchema.parse(raw);
        return (0, notionWorkspaceService_1.saveNoteBlocks)(input.noteId, input.blocks);
    });
    electron_1.ipcMain.handle('notes:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.update(schema_1.notes).set({ parentId: null }).where((0, drizzle_orm_1.eq)(schema_1.notes.parentId, id)).run();
        db.delete(schema_1.notes).where((0, drizzle_orm_1.eq)(schema_1.notes.id, id)).run();
    });
    electron_1.ipcMain.handle('attachments:pick', async (_e, raw) => {
        const input = validators_1.pickAttachmentSchema.parse(raw ?? {});
        return (0, notionWorkspaceService_1.pickAndSaveAttachment)(input.noteId ?? null, input.filterMode);
    });
    electron_1.ipcMain.handle('attachments:readDataUrl', (_e, rawId) => {
        try {
            const id = validators_1.positiveIdSchema.parse(rawId);
            const data = (0, notionWorkspaceService_1.readAttachmentDataUrl)(id);
            return { ok: true, data };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Failed to load media.' };
        }
    });
    electron_1.ipcMain.handle('attachments:openOs', async (_e, rawId) => {
        try {
            const id = validators_1.positiveIdSchema.parse(rawId);
            await (0, notionWorkspaceService_1.openAttachmentInOs)(id);
            return { ok: true };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Could not open file.' };
        }
    });
    electron_1.ipcMain.handle('workspaceDb:create', (_e, raw) => {
        const input = validators_1.createWorkspaceDbSchema.parse(raw);
        return (0, notionWorkspaceService_1.createWorkspaceDatabase)(input);
    });
    electron_1.ipcMain.handle('workspaceDb:update', (_e, raw) => {
        const input = validators_1.updateWorkspaceDbSchema.parse(raw);
        return (0, notionWorkspaceService_1.updateWorkspaceDatabase)(input);
    });
    electron_1.ipcMain.handle('workspaceDb:delete', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        (0, notionWorkspaceService_1.deleteWorkspaceDatabase)(id);
    });
    electron_1.ipcMain.handle('workspaceDb:addProperty', (_e, raw) => {
        const input = validators_1.addWorkspaceDbPropSchema.parse(raw);
        return (0, notionWorkspaceService_1.addWorkspaceDbProperty)(input);
    });
    electron_1.ipcMain.handle('workspaceDb:deleteProperty', (_e, raw) => {
        const input = validators_1.deleteWorkspaceDbPropSchema.parse(raw);
        return (0, notionWorkspaceService_1.deleteWorkspaceDbProperty)(input.databaseId, input.propertyId);
    });
    electron_1.ipcMain.handle('workspaceDb:createRow', (_e, raw) => {
        const input = validators_1.createWorkspaceDbRowSchema.parse(raw);
        return (0, notionWorkspaceService_1.createWorkspaceDbRow)(input);
    });
    electron_1.ipcMain.handle('workspaceDb:updateRow', (_e, raw) => {
        const input = validators_1.updateWorkspaceDbRowSchema.parse(raw);
        return (0, notionWorkspaceService_1.updateWorkspaceDbRow)(input);
    });
    electron_1.ipcMain.handle('workspaceDb:deleteRow', (_e, raw) => {
        const input = validators_1.deleteWorkspaceDbRowSchema.parse(raw);
        return (0, notionWorkspaceService_1.deleteWorkspaceDbRow)(input.databaseId, input.rowId);
    });
    // AI Assistant
    electron_1.ipcMain.handle('ai:createConversation', (_e, rawTitle) => {
        const title = validators_1.optionalTitleSchema.parse(rawTitle) ?? 'New Planning Thread';
        const nowIso = new Date().toISOString();
        const row = db
            .insert(schema_1.aiConversations)
            .values({
            title,
            contextModulesJson: JSON.stringify(['planner', 'projects', 'student-center']),
            createdAt: nowIso,
            updatedAt: nowIso,
        })
            .returning()
            .get();
        return getConversationDto(row.id);
    });
    electron_1.ipcMain.handle('ai:updateConversationContext', (_e, rawId, rawModules) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        const modules = validators_1.contextModulesListSchema.parse(rawModules);
        db.update(schema_1.aiConversations)
            .set({
            contextModulesJson: JSON.stringify(modules),
            updatedAt: new Date().toISOString(),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.aiConversations.id, id))
            .run();
        return getConversationDto(id);
    });
    electron_1.ipcMain.handle('ai:deleteConversation', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.aiConversations).where((0, drizzle_orm_1.eq)(schema_1.aiConversations.id, id)).run();
    });
    const aiActionSchema = zod_1.z.discriminatedUnion('type', [
        zod_1.z.object({
            type: zod_1.z.literal('create_event'),
            category: zod_1.z.string().trim().min(1).max(60).default('Deep Work'),
            title: zod_1.z.string().trim().min(1).max(160),
            description: zod_1.z.string().trim().max(1000).optional(),
            dateIso: validators_1.dateIsoSchema,
            startTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/),
            endTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('update_event'),
            eventId: zod_1.z.coerce.number().int().positive(),
            title: zod_1.z.string().trim().min(1).max(160).optional(),
            dateIso: validators_1.dateIsoSchema.optional(),
            startTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/).optional(),
            endTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/).optional(),
            description: zod_1.z.string().trim().max(1000).optional(),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('delete_event'),
            eventId: zod_1.z.coerce.number().int().positive(),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('create_task'),
            title: zod_1.z.string().trim().min(1).max(180),
            tag: zod_1.z.string().trim().min(1).max(60).optional(),
            priority: zod_1.z.enum(['high_impact', 'normal', 'low']).optional(),
            dueLabel: zod_1.z.string().trim().min(1).max(60).optional(),
            dueTime: zod_1.z.string().trim().max(20).nullable().optional(),
            inDailyFocus: zod_1.z.boolean().optional(),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('complete_task'),
            taskId: zod_1.z.coerce.number().int().positive(),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('create_note'),
            title: zod_1.z.string().trim().min(1).max(180),
            category: zod_1.z.string().trim().min(1).max(60).optional(),
            content: zod_1.z.string().trim().max(8000),
        }),
        zod_1.z.object({
            type: zod_1.z.literal('log_habit'),
            habitId: zod_1.z.coerce.number().int().positive(),
        }),
    ]);
    function executeAiActions(db, rawActions) {
        const executed = [];
        const nowIso = new Date().toISOString();
        const todayIso = nowIso.slice(0, 10);
        for (const raw of rawActions) {
            const parsed = aiActionSchema.safeParse(raw);
            if (!parsed.success)
                continue;
            const action = parsed.data;
            if (action.type === 'create_event') {
                db.insert(schema_1.events)
                    .values({
                    category: action.category,
                    title: action.title,
                    description: action.description ?? '',
                    agendaJson: '[]',
                    dateIso: action.dateIso,
                    startTime: action.startTime,
                    endTime: action.endTime,
                    meetingUrl: null,
                    isHighlighted: false,
                    createdAt: nowIso,
                })
                    .run();
                executed.push(`Scheduled "${action.title}" on ${action.dateIso} (${action.startTime}–${action.endTime})`);
            }
            else if (action.type === 'update_event') {
                const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, action.eventId)).get();
                if (!existing)
                    continue;
                db.update(schema_1.events)
                    .set({
                    title: action.title ?? existing.title,
                    dateIso: action.dateIso ?? existing.dateIso,
                    startTime: action.startTime ?? existing.startTime,
                    endTime: action.endTime ?? existing.endTime,
                    description: action.description ?? existing.description,
                })
                    .where((0, drizzle_orm_1.eq)(schema_1.events.id, action.eventId))
                    .run();
                executed.push(`Updated "${action.title ?? existing.title}" (${action.dateIso ?? existing.dateIso} ${action.startTime ?? existing.startTime}–${action.endTime ?? existing.endTime})`);
            }
            else if (action.type === 'delete_event') {
                const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, action.eventId)).get();
                if (!existing)
                    continue;
                db.delete(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, action.eventId)).run();
                executed.push(`Removed event "${existing.title}"`);
            }
            else if (action.type === 'create_task') {
                db.insert(schema_1.tasks)
                    .values({
                    projectId: null,
                    title: action.title,
                    status: 'todo',
                    priority: action.priority ?? 'normal',
                    tag: action.tag ?? 'General',
                    dueLabel: action.dueLabel ?? 'Today',
                    dueTime: action.dueTime ?? null,
                    inDailyFocus: action.inDailyFocus ?? true,
                    completedAt: null,
                    createdAt: nowIso,
                })
                    .run();
                executed.push(`Added task "${action.title}" (${action.dueLabel ?? 'Today'})`);
            }
            else if (action.type === 'complete_task') {
                const existing = db.select().from(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, action.taskId)).get();
                if (!existing)
                    continue;
                db.update(schema_1.tasks)
                    .set({ status: 'done', completedAt: nowIso })
                    .where((0, drizzle_orm_1.eq)(schema_1.tasks.id, action.taskId))
                    .run();
                executed.push(`Completed task "${existing.title}"`);
            }
            else if (action.type === 'create_note') {
                db.insert(schema_1.notes)
                    .values({
                    title: action.title,
                    category: action.category ?? 'General',
                    tagsJson: JSON.stringify(['AI Assistant']),
                    content: action.content,
                    createdAt: nowIso,
                    updatedAt: nowIso,
                })
                    .run();
                executed.push(`Created note "${action.title}"`);
            }
            else if (action.type === 'log_habit') {
                const existing = db.select().from(schema_1.habits).where((0, drizzle_orm_1.eq)(schema_1.habits.id, action.habitId)).get();
                if (!existing)
                    continue;
                const alreadyToday = existing.lastCompletedDate === todayIso;
                const nextStreak = alreadyToday ? existing.streakDays : existing.streakDays + 1;
                const nextWeekly = alreadyToday
                    ? existing.weeklyCompleted
                    : Math.min(existing.weeklyTarget, existing.weeklyCompleted + 1);
                db.update(schema_1.habits)
                    .set({
                    streakDays: nextStreak,
                    weeklyCompleted: nextWeekly,
                    lastCompletedDate: todayIso,
                })
                    .where((0, drizzle_orm_1.eq)(schema_1.habits.id, action.habitId))
                    .run();
                executed.push(`Logged habit "${existing.title}" (${nextStreak}d streak)`);
            }
        }
        return executed;
    }
    function buildExecutedProposalJson(executedSummary, learnedMemories = []) {
        if (executedSummary.length === 0 && learnedMemories.length === 0)
            return null;
        const payload = {
            label: executedSummary.length > 0 ? 'Executed Actions' : 'LifeOS Memory Update',
            summary: [...executedSummary, ...learnedMemories.map((m) => `Remembered: ${m}`)].join(' · '),
            events: [],
            executedSummary,
            learnedMemories: learnedMemories.length > 0 ? learnedMemories : undefined,
        };
        return JSON.stringify(payload);
    }
    electron_1.ipcMain.handle('ai:sendMessage', async (_e, raw) => {
        try {
            const input = validators_1.sendAiMessageSchema.parse(raw);
            const conv = getConversationDto(input.conversationId);
            const nowIso = new Date().toISOString();
            db.insert(schema_1.aiMessages)
                .values({
                conversationId: input.conversationId,
                role: 'user',
                content: input.prompt,
                proposalJson: null,
                proposalStatus: null,
                createdAt: nowIso,
            })
                .run();
            const history = conv.messages.map((m) => ({ role: m.role, content: m.content }));
            const aiResult = await (0, geminiService_1.generateAssistantReply)(input.prompt, history, input.contextModules, input.conversationId);
            const executedSummary = executeAiActions(db, aiResult.actions);
            const learned = (0, geminiService_1.saveLearnedMemories)(aiResult.learnedMemories, 'chat').map((m) => m.fact);
            const proposalJson = buildExecutedProposalJson(executedSummary, learned);
            db.insert(schema_1.aiMessages)
                .values({
                conversationId: input.conversationId,
                role: 'assistant',
                content: aiResult.content,
                proposalJson,
                proposalStatus: proposalJson ? 'applied' : null,
                createdAt: new Date().toISOString(),
            })
                .run();
            const nextTitle = conv.messages.length === 0 ? input.prompt.slice(0, 48) : conv.title;
            db.update(schema_1.aiConversations)
                .set({
                title: nextTitle,
                contextModulesJson: JSON.stringify(input.contextModules),
                updatedAt: new Date().toISOString(),
            })
                .where((0, drizzle_orm_1.eq)(schema_1.aiConversations.id, input.conversationId))
                .run();
            return { ok: true, data: getConversationDto(input.conversationId) };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'AI request failed' };
        }
    });
    electron_1.ipcMain.handle('ai:sendVoiceMessage', async (_e, raw) => {
        try {
            const input = validators_1.sendVoiceMessageSchema.parse(raw);
            const conv = getConversationDto(input.conversationId);
            const history = conv.messages.map((m) => ({ role: m.role, content: m.content }));
            const aiResult = await (0, geminiService_1.generateAssistantVoiceReply)(input.audioBase64, input.mimeType, history, input.contextModules, input.conversationId);
            const nowIso = new Date().toISOString();
            db.insert(schema_1.aiMessages)
                .values({
                conversationId: input.conversationId,
                role: 'user',
                content: aiResult.transcript,
                proposalJson: null,
                proposalStatus: null,
                createdAt: nowIso,
            })
                .run();
            const executedSummary = executeAiActions(db, aiResult.actions);
            const learned = (0, geminiService_1.saveLearnedMemories)(aiResult.learnedMemories, 'voice').map((m) => m.fact);
            const proposalJson = buildExecutedProposalJson(executedSummary, learned);
            db.insert(schema_1.aiMessages)
                .values({
                conversationId: input.conversationId,
                role: 'assistant',
                content: aiResult.content,
                proposalJson,
                proposalStatus: proposalJson ? 'applied' : null,
                createdAt: new Date().toISOString(),
            })
                .run();
            const nextTitle = conv.messages.length === 0 ? aiResult.transcript.slice(0, 48) : conv.title;
            db.update(schema_1.aiConversations)
                .set({
                title: nextTitle,
                contextModulesJson: JSON.stringify(input.contextModules),
                updatedAt: new Date().toISOString(),
            })
                .where((0, drizzle_orm_1.eq)(schema_1.aiConversations.id, input.conversationId))
                .run();
            return { ok: true, data: getConversationDto(input.conversationId) };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Voice AI request failed' };
        }
    });
    electron_1.ipcMain.handle('voice:synthesize', async (_e, raw) => {
        try {
            const input = validators_1.synthesizeSpeechSchema.parse(raw);
            const audio = await (0, elevenLabsService_1.synthesizeSpeechWithElevenLabs)(input.text, input.voiceIdOverride);
            return { ok: true, data: audio };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Speech synthesis failed' };
        }
    });
    electron_1.ipcMain.handle('voice:listVoices', async () => {
        try {
            const voices = await (0, elevenLabsService_1.listElevenLabsVoices)();
            return { ok: true, data: voices };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Failed to list voices' };
        }
    });
    electron_1.ipcMain.handle('ai:applyProposal', (_e, rawMessageId) => {
        try {
            const messageId = validators_1.positiveIdSchema.parse(rawMessageId);
            const msg = db.select().from(schema_1.aiMessages).where((0, drizzle_orm_1.eq)(schema_1.aiMessages.id, messageId)).get();
            if (!msg || !msg.proposalJson) {
                return { ok: false, error: 'Proposal not found' };
            }
            const proposal = safeJsonParse(msg.proposalJson, null);
            if (!proposal || !Array.isArray(proposal.events)) {
                return { ok: false, error: 'Invalid proposal format' };
            }
            const nowIso = new Date().toISOString();
            const createdEvents = [];
            for (const ev of proposal.events) {
                const row = db
                    .insert(schema_1.events)
                    .values({
                    category: ev.category || 'Deep Work',
                    title: ev.title,
                    description: ev.description || '',
                    agendaJson: JSON.stringify([]),
                    dateIso: ev.dateIso,
                    startTime: ev.startTime,
                    endTime: ev.endTime,
                    meetingUrl: null,
                    isHighlighted: false,
                    createdAt: nowIso,
                })
                    .returning()
                    .get();
                createdEvents.push(mapEventRow(row));
            }
            db.update(schema_1.aiMessages)
                .set({ proposalStatus: 'applied' })
                .where((0, drizzle_orm_1.eq)(schema_1.aiMessages.id, messageId))
                .run();
            return {
                ok: true,
                data: {
                    events: createdEvents,
                    conversation: getConversationDto(msg.conversationId),
                },
            };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Failed to apply proposal' };
        }
    });
    electron_1.ipcMain.handle('ai:discardProposal', (_e, rawMessageId) => {
        const messageId = validators_1.positiveIdSchema.parse(rawMessageId);
        const msg = db.select().from(schema_1.aiMessages).where((0, drizzle_orm_1.eq)(schema_1.aiMessages.id, messageId)).get();
        if (!msg)
            throw new Error('Message not found');
        db.update(schema_1.aiMessages)
            .set({ proposalStatus: 'discarded' })
            .where((0, drizzle_orm_1.eq)(schema_1.aiMessages.id, messageId))
            .run();
        return getConversationDto(msg.conversationId);
    });
    electron_1.ipcMain.handle('ai:summarizeNote', async (_e, rawNoteId) => {
        try {
            const noteId = validators_1.positiveIdSchema.parse(rawNoteId);
            const summary = await (0, geminiService_1.summarizeNoteWithGemini)(noteId);
            return { ok: true, data: summary };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Summarization failed' };
        }
    });
    electron_1.ipcMain.handle('ai:breakdownTask', async (_e, rawTaskId) => {
        try {
            const taskId = validators_1.positiveIdSchema.parse(rawTaskId);
            const parent = db.select().from(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, taskId)).get();
            if (!parent)
                return { ok: false, error: 'Task not found' };
            const subtasks = await (0, geminiService_1.breakdownTaskWithGemini)(taskId);
            const nowIso = new Date().toISOString();
            const created = [];
            for (const sub of subtasks) {
                const row = db
                    .insert(schema_1.tasks)
                    .values({
                    projectId: parent.projectId,
                    title: sub.title,
                    status: 'todo',
                    priority: parent.priority,
                    tag: parent.tag,
                    dueLabel: parent.dueLabel,
                    dueTime: sub.dueTime,
                    inDailyFocus: false,
                    completedAt: null,
                    createdAt: nowIso,
                })
                    .returning()
                    .get();
                created.push(row);
            }
            return { ok: true, data: created };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Task breakdown failed' };
        }
    });
    electron_1.ipcMain.handle('ai:dailyBrief', async () => {
        try {
            const brief = await (0, geminiService_1.generateDailyBriefWithGemini)();
            return { ok: true, data: brief };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Failed to generate brief' };
        }
    });
    electron_1.ipcMain.handle('ai:testKey', async (_e, raw) => {
        try {
            const input = validators_1.testGeminiKeySchema.parse(raw ?? {});
            const result = await (0, geminiService_1.testGeminiConnection)(input.apiKey, input.model);
            return { ok: true, data: result };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Gemini test failed' };
        }
    });
    electron_1.ipcMain.handle('voice:testKey', async (_e, raw) => {
        try {
            const input = validators_1.testElevenLabsKeySchema.parse(raw ?? {});
            const result = await (0, elevenLabsService_1.testElevenLabsConnection)(input.apiKey);
            return { ok: true, data: result };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'ElevenLabs test failed' };
        }
    });
    electron_1.ipcMain.handle('ai:addMemory', (_e, raw) => {
        const input = validators_1.createAiMemorySchema.parse(raw);
        const saved = (0, geminiService_1.saveLearnedMemories)([{ category: input.category, fact: input.fact }], 'manual');
        if (saved.length > 0)
            return saved[0];
        throw new Error('Could not store AI memory.');
    });
    electron_1.ipcMain.handle('ai:deleteMemory', (_e, rawId) => {
        const id = validators_1.positiveIdSchema.parse(rawId);
        db.delete(schema_1.aiMemories).where((0, drizzle_orm_1.eq)(schema_1.aiMemories.id, id)).run();
    });
    electron_1.ipcMain.handle('ai:clearMemories', () => {
        db.delete(schema_1.aiMemories).run();
    });
    electron_1.ipcMain.handle('ai:learnFromPastChats', async () => {
        try {
            const result = await (0, geminiService_1.extractMemoriesFromPastChats)();
            return { ok: true, data: result };
        }
        catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'Learning pass failed' };
        }
    });
    // Live Voice Real-Time Pipeline
    const buildLiveVoiceEmitter = (sender) => ({
        sendTextDelta: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:textDelta', ev);
        },
        sendAudioChunk: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:audioChunk', ev);
        },
        sendSpeakWindows: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:speakWindows', ev);
        },
        sendStatus: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:status', ev);
        },
        sendPendingAction: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:pendingAction', ev);
        },
        sendComplete: (ev) => {
            if (!sender.isDestroyed())
                sender.send('liveVoice:complete', ev);
        },
    });
    electron_1.ipcMain.handle('liveVoice:startSession', (_e, rawTitle) => {
        const title = validators_1.optionalTitleSchema.parse(rawTitle);
        return (0, liveVoiceService_1.startLiveVoiceSession)(title);
    });
    electron_1.ipcMain.handle('liveVoice:pauseSession', (_e, rawId) => {
        const sessionId = validators_1.positiveIdSchema.parse(rawId);
        return (0, liveVoiceService_1.pauseLiveVoiceSession)(sessionId);
    });
    electron_1.ipcMain.handle('liveVoice:resumeSession', (_e, rawId) => {
        const sessionId = validators_1.positiveIdSchema.parse(rawId);
        return (0, liveVoiceService_1.resumeLiveVoiceSession)(sessionId);
    });
    electron_1.ipcMain.handle('liveVoice:endSession', async (_e, rawId) => {
        const sessionId = validators_1.positiveIdSchema.parse(rawId);
        return (0, liveVoiceService_1.endLiveVoiceSession)(sessionId);
    });
    electron_1.ipcMain.handle('liveVoice:deleteSession', (_e, rawId) => {
        const sessionId = validators_1.positiveIdSchema.parse(rawId);
        (0, liveVoiceService_1.deleteLiveVoiceSession)(sessionId);
    });
    electron_1.ipcMain.handle('liveVoice:cancelTurn', (_e, rawTurnId) => {
        const turnId = rawTurnId === undefined || rawTurnId === null
            ? undefined
            : validators_1.positiveIdSchema.parse(rawTurnId);
        (0, liveVoiceService_1.cancelLiveVoiceTurn)(turnId);
    });
    electron_1.ipcMain.handle('liveVoice:sendAudioTurn', async (e, raw) => {
        try {
            const input = validators_1.liveVoiceAudioTurnSchema.parse(raw);
            await (0, liveVoiceService_1.runLiveVoiceTurn)({
                sessionId: input.sessionId,
                turnId: input.turnId,
                emitter: buildLiveVoiceEmitter(e.sender),
                audioInput: { base64: input.audioBase64, mimeType: input.mimeType },
            });
            return { ok: true };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : 'Live Voice audio turn failed.',
            };
        }
    });
    electron_1.ipcMain.handle('liveVoice:sendTextTurn', async (e, raw) => {
        try {
            const input = validators_1.liveVoiceTextTurnSchema.parse(raw);
            await (0, liveVoiceService_1.runLiveVoiceTurn)({
                sessionId: input.sessionId,
                turnId: input.turnId,
                emitter: buildLiveVoiceEmitter(e.sender),
                textInput: input.text,
            });
            return { ok: true };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : 'Live Voice text turn failed.',
            };
        }
    });
    electron_1.ipcMain.handle('liveVoice:confirmAction', (_e, raw) => {
        try {
            const input = validators_1.liveVoiceConfirmActionSchema.parse(raw);
            const updated = (0, liveVoiceService_1.confirmLiveVoiceAction)(input.sessionId, input.turnId, input.approved);
            return { ok: true, data: updated };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : 'Could not apply action.',
            };
        }
    });
    electron_1.ipcMain.handle('liveVoice:retryElevenLabs', async () => {
        try {
            const res = await (0, elevenLabsService_1.testElevenLabsConnection)();
            return { ok: true, data: { voiceCount: res.voiceCount } };
        }
        catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : 'ElevenLabs still unreachable.',
            };
        }
    });
    // Settings & Desktop OS
    electron_1.ipcMain.handle('settings:update', (_e, raw) => {
        const input = validators_1.updateSettingsSchema.parse(raw);
        return (0, settingsService_1.updateSettings)(input, onShortcutChanged);
    });
    electron_1.ipcMain.handle('settings:systemStatus', () => {
        const sc = options.getShortcutStatus?.() ?? {
            shortcutRegistered: false,
            shortcutAccelerator: '',
        };
        const login = electron_1.app.getLoginItemSettings();
        return {
            shortcutRegistered: sc.shortcutRegistered,
            shortcutAccelerator: sc.shortcutAccelerator,
            shortcutError: sc.shortcutError,
            isPackaged: electron_1.app.isPackaged,
            openAtLogin: login.openAtLogin,
        };
    });
    electron_1.ipcMain.handle('desktop:triggerQuickAdd', () => {
        if (options.triggerQuickAdd) {
            options.triggerQuickAdd();
            return;
        }
        const target = electron_1.BrowserWindow.getFocusedWindow() ?? electron_1.BrowserWindow.getAllWindows()[0];
        target?.webContents.send('desktop:quickAdd');
    });
    electron_1.ipcMain.handle('desktop:notify', (_e, raw) => {
        const input = validators_1.notificationSchema.parse(raw);
        (0, notificationService_1.showDesktopNotification)(input.title, input.body);
    });
    electron_1.ipcMain.handle('desktop:openExternal', async (_e, rawUrl) => {
        const url = validators_1.externalUrlSchema.parse(rawUrl);
        await electron_1.shell.openExternal(url);
    });
}
