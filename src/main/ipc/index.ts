import { app, BrowserWindow, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../database/client';
import {
  aiConversations,
  aiMemories,
  aiMessages,
  assignments,
  attendance,
  events,
  goals,
  habits,
  notes,
  projects,
  subjects,
  tasks,
} from '../database/schema';
import {
  addWorkspaceDbPropSchema,
  createAssignmentSchema,
  createAttendanceSchema,
  createAiMemorySchema,
  createEventSchema,
  createGoalSchema,
  createHabitSchema,
  createNoteSchema,
  createProjectSchema,
  createSubjectSchema,
  createTaskSchema,
  createWorkspaceDbRowSchema,
  createWorkspaceDbSchema,
  contextModulesListSchema,
  dateIsoSchema,
  deleteWorkspaceDbPropSchema,
  deleteWorkspaceDbRowSchema,
  externalUrlSchema,
  liveVoiceAudioTurnSchema,
  liveVoiceConfirmActionSchema,
  liveVoiceTextTurnSchema,
  notificationSchema,
  optionalTitleSchema,
  pickAttachmentSchema,
  positiveIdSchema,
  saveNoteBlocksSchema,
  sendAiMessageSchema,
  sendVoiceMessageSchema,
  synthesizeSpeechSchema,
  testElevenLabsKeySchema,
  testGeminiKeySchema,
  updateAssignmentSchema,
  updateEventSchema,
  updateGoalSchema,
  updateHabitSchema,
  updateNoteSchema,
  updateProjectSchema,
  updateSettingsSchema,
  updateSubjectSchema,
  updateTaskSchema,
  updateWorkspaceDbRowSchema,
  updateWorkspaceDbSchema,
  isTrustedIpcSenderUrl,
  navRouteSchema,
  widgetSectionSchema,
} from '../security/validators';
import {
  type AiDirectAction,
  autoScheduleDayWithGemini,
  breakdownTaskWithGemini,
  extractMemoriesFromPastChats,
  generateAssistantReply,
  generateAssistantVoiceReply,
  generateDailyBriefWithGemini,
  saveLearnedMemories,
  summarizeNoteWithGemini,
  testGeminiConnection,
} from '../services/geminiService';
import {
  listElevenLabsVoices,
  synthesizeSpeechWithElevenLabs,
  testElevenLabsConnection,
} from '../services/elevenLabsService';
import {
  cancelLiveVoiceTurn,
  confirmLiveVoiceAction,
  deleteLiveVoiceSession,
  endLiveVoiceSession,
  listLiveVoiceSessions,
  pauseLiveVoiceSession,
  resumeLiveVoiceSession,
  runLiveVoiceTurn,
  startLiveVoiceSession,
} from '../services/liveVoiceService';
import { showDesktopNotification } from '../services/notificationService';
import {
  addWorkspaceDbProperty,
  createWorkspaceDatabase,
  createWorkspaceDbRow,
  deleteWorkspaceDatabase,
  deleteWorkspaceDbProperty,
  deleteWorkspaceDbRow,
  listAllNotesDtos,
  listAttachments,
  listWorkspaceDatabases,
  mapNoteToDto,
  type NoteBlockInput,
  openAttachmentInOs,
  pickAndSaveAttachment,
  readAttachmentDataUrl,
  saveNoteBlocks,
  updateWorkspaceDatabase,
  updateWorkspaceDbRow,
} from '../services/notionWorkspaceService';
import { getSettings, updateSettings } from '../services/settingsService';
import type {
  AiConversationDTO,
  AiMessageDTO,
  AiProposal,
  EventDTO,
  LifeOSBootstrapData,
  NavRoute,
  TaskDTO,
  WidgetSection,
} from '../../shared/types';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapEventRow(row: typeof events.$inferSelect): EventDTO {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    agenda: safeJsonParse<string[]>(row.agendaJson, []),
    dateIso: row.dateIso,
    startTime: row.startTime,
    endTime: row.endTime,
    meetingUrl: row.meetingUrl,
    isHighlighted: row.isHighlighted,
    createdAt: row.createdAt,
  };
}

function mapMessageRow(row: typeof aiMessages.$inferSelect): AiMessageDTO {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role,
    content: row.content,
    proposal: safeJsonParse<AiProposal | null>(row.proposalJson, null),
    proposalStatus: row.proposalStatus,
    createdAt: row.createdAt,
  };
}

function getConversationDto(conversationId: number): AiConversationDTO {
  const db = getDb();
  const conv = db.select().from(aiConversations).where(eq(aiConversations.id, conversationId)).get();
  if (!conv) {
    throw new Error('Conversation not found');
  }
  const msgs = db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(asc(aiMessages.id))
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

function listAllConversations(): AiConversationDTO[] {
  const db = getDb();
  const convs = db.select().from(aiConversations).orderBy(desc(aiConversations.updatedAt)).all();
  return convs.map((c) => getConversationDto(c.id));
}

function assertTrustedSender(event: IpcMainInvokeEvent): void {
  if (!isTrustedIpcSenderUrl(event.senderFrame?.url)) {
    throw new Error('Blocked IPC request from untrusted frame.');
  }
}

function broadcastDataChanged(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send('desktop:dataChanged');
    }
  }
}

export interface RegisterIpcOptions {
  onShortcutChanged: (shortcut: string) => void;
  getShortcutStatus?: () => {
    shortcutRegistered: boolean;
    shortcutAccelerator: string;
    shortcutError?: string;
  };
  triggerQuickAdd?: () => void;
  onShowWidget?: () => void;
  onHideWidget?: () => void;
  onMinimizeWidget?: () => void;
  onExpandWidget?: (section?: WidgetSection) => void;
  onCollapseWidget?: () => void;
  onToggleWidgetAlwaysOnTop?: () => boolean;
  onOpenMainApp?: (route?: NavRoute) => void;
  onSettingsUpdated?: () => void;
}

export function registerIpcHandlers(
  onShortcutOrOptions: ((shortcut: string) => void) | RegisterIpcOptions
): void {
  const options: RegisterIpcOptions =
    typeof onShortcutOrOptions === 'function'
      ? { onShortcutChanged: onShortcutOrOptions }
      : onShortcutOrOptions;
  const onShortcutChanged = options.onShortcutChanged;
  const db = getDb();

  ipcMain.handle('lifeos:bootstrap', (): LifeOSBootstrapData => {
    return {
      settings: getSettings(),
      projects: db.select().from(projects).orderBy(desc(projects.isFeatured), asc(projects.id)).all(),
      tasks: db.select().from(tasks).orderBy(asc(tasks.id)).all(),
      goals: db.select().from(goals).orderBy(asc(goals.id)).all(),
      habits: db.select().from(habits).orderBy(asc(habits.id)).all(),
      events: db
        .select()
        .from(events)
        .orderBy(asc(events.dateIso), asc(events.startTime))
        .all()
        .map(mapEventRow),
      subjects: db.select().from(subjects).orderBy(desc(subjects.isFeatured), asc(subjects.id)).all(),
      attendance: db.select().from(attendance).orderBy(desc(attendance.dateIso)).all(),
      assignments: db.select().from(assignments).orderBy(asc(assignments.id)).all(),
      notes: listAllNotesDtos(),
      workspaceDatabases: listWorkspaceDatabases(),
      attachments: listAttachments(),
      conversations: listAllConversations(),
      aiMemories: db
        .select()
        .from(aiMemories)
        .orderBy(desc(aiMemories.mentions), desc(aiMemories.updatedAt))
        .all(),
      liveVoiceSessions: listLiveVoiceSessions(),
    };
  });

  // Projects
  ipcMain.handle('projects:create', (_e, raw) => {
    const input = createProjectSchema.parse(raw);
    const nowIso = new Date().toISOString();
    return db
      .insert(projects)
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

  ipcMain.handle('projects:update', (_e, raw) => {
    const input = updateProjectSchema.parse(raw);
    const existing = db.select().from(projects).where(eq(projects.id, input.id)).get();
    if (!existing) throw new Error('Project not found');
    return db
      .update(projects)
      .set({
        category: input.category ?? existing.category,
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        progress: input.progress ?? existing.progress,
        isFeatured: input.isFeatured ?? existing.isFeatured,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(projects.id, input.id))
      .returning()
      .get();
  });

  ipcMain.handle('projects:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(projects).where(eq(projects.id, id)).run();
  });

  // Tasks
  ipcMain.handle('tasks:create', (_e, raw) => {
    const input = createTaskSchema.parse(raw);
    const nowIso = new Date().toISOString();
    const status = input.status ?? 'todo';
    const created = db
      .insert(tasks)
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
    broadcastDataChanged();
    return created;
  });

  ipcMain.handle('tasks:update', (_e, raw) => {
    const input = updateTaskSchema.parse(raw);
    const existing = db.select().from(tasks).where(eq(tasks.id, input.id)).get();
    if (!existing) throw new Error('Task not found');
    const nextStatus = input.status ?? existing.status;
    const completedAt =
      nextStatus === 'done'
        ? existing.completedAt ?? new Date().toISOString()
        : null;

    const updated = db
      .update(tasks)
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
      .where(eq(tasks.id, input.id))
      .returning()
      .get();
    broadcastDataChanged();
    return updated;
  });

  ipcMain.handle('tasks:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(tasks).where(eq(tasks.id, id)).run();
    broadcastDataChanged();
  });

  // Goals
  ipcMain.handle('goals:create', (_e, raw) => {
    const input = createGoalSchema.parse(raw);
    return db
      .insert(goals)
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

  ipcMain.handle('goals:update', (_e, raw) => {
    const input = updateGoalSchema.parse(raw);
    const existing = db.select().from(goals).where(eq(goals.id, input.id)).get();
    if (!existing) throw new Error('Goal not found');
    return db
      .update(goals)
      .set({
        title: input.title ?? existing.title,
        quarter: input.quarter ?? existing.quarter,
        progress: input.progress ?? existing.progress,
        targetValue: input.targetValue ?? existing.targetValue,
        currentValue: input.currentValue ?? existing.currentValue,
      })
      .where(eq(goals.id, input.id))
      .returning()
      .get();
  });

  ipcMain.handle('goals:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(goals).where(eq(goals.id, id)).run();
  });

  // Habits
  ipcMain.handle('habits:create', (_e, raw) => {
    const input = createHabitSchema.parse(raw);
    return db
      .insert(habits)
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

  ipcMain.handle('habits:update', (_e, raw) => {
    const input = updateHabitSchema.parse(raw);
    const existing = db.select().from(habits).where(eq(habits.id, input.id)).get();
    if (!existing) throw new Error('Habit not found');
    return db
      .update(habits)
      .set({
        title: input.title ?? existing.title,
        streakDays: input.streakDays ?? existing.streakDays,
        weeklyTarget: input.weeklyTarget ?? existing.weeklyTarget,
        weeklyCompleted: input.weeklyCompleted ?? existing.weeklyCompleted,
        lastCompletedDate:
          input.lastCompletedDate !== undefined ? input.lastCompletedDate : existing.lastCompletedDate,
      })
      .where(eq(habits.id, input.id))
      .returning()
      .get();
  });

  ipcMain.handle('habits:logToday', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    const existing = db.select().from(habits).where(eq(habits.id, id)).get();
    if (!existing) throw new Error('Habit not found');
    const todayIso = new Date().toISOString().slice(0, 10);
    if (existing.lastCompletedDate === todayIso) {
      return existing;
    }
    return db
      .update(habits)
      .set({
        streakDays: existing.streakDays + 1,
        weeklyCompleted: Math.min(existing.weeklyTarget, existing.weeklyCompleted + 1),
        lastCompletedDate: todayIso,
      })
      .where(eq(habits.id, id))
      .returning()
      .get();
  });

  ipcMain.handle('habits:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(habits).where(eq(habits.id, id)).run();
  });

  // Events
  ipcMain.handle('events:create', (_e, raw) => {
    const input = createEventSchema.parse(raw);
    const row = db
      .insert(events)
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
    const mapped = mapEventRow(row);
    broadcastDataChanged();
    return mapped;
  });

  ipcMain.handle('events:update', (_e, raw) => {
    const input = updateEventSchema.parse(raw);
    const existing = db.select().from(events).where(eq(events.id, input.id)).get();
    if (!existing) throw new Error('Event not found');
    const row = db
      .update(events)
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
      .where(eq(events.id, input.id))
      .returning()
      .get();
    const mapped = mapEventRow(row);
    broadcastDataChanged();
    return mapped;
  });

  ipcMain.handle('events:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(events).where(eq(events.id, id)).run();
    broadcastDataChanged();
  });

  ipcMain.handle('events:autoSchedule', async (_e, rawDateIso) => {
    try {
      const dateIso = dateIsoSchema.parse(rawDateIso);
      const suggestions = await autoScheduleDayWithGemini(dateIso);
      const nowIso = new Date().toISOString();
      const created: EventDTO[] = [];
      for (const s of suggestions) {
        const row = db
          .insert(events)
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
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Auto-schedule failed' };
    }
  });

  // Student Center
  ipcMain.handle('subjects:create', (_e, raw) => {
    const input = createSubjectSchema.parse(raw);
    return db
      .insert(subjects)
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

  ipcMain.handle('subjects:update', (_e, raw) => {
    const input = updateSubjectSchema.parse(raw);
    const existing = db.select().from(subjects).where(eq(subjects.id, input.id)).get();
    if (!existing) throw new Error('Subject not found');
    return db
      .update(subjects)
      .set({
        code: input.code ?? existing.code,
        name: input.name ?? existing.name,
        semester: input.semester ?? existing.semester,
        gradePercent: input.gradePercent ?? existing.gradePercent,
        credits: input.credits ?? existing.credits,
        isFeatured: input.isFeatured ?? existing.isFeatured,
      })
      .where(eq(subjects.id, input.id))
      .returning()
      .get();
  });

  ipcMain.handle('subjects:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(subjects).where(eq(subjects.id, id)).run();
  });

  ipcMain.handle('attendance:create', (_e, raw) => {
    const input = createAttendanceSchema.parse(raw);
    return db
      .insert(attendance)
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

  ipcMain.handle('attendance:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(attendance).where(eq(attendance.id, id)).run();
  });

  ipcMain.handle('assignments:create', (_e, raw) => {
    const input = createAssignmentSchema.parse(raw);
    return db
      .insert(assignments)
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

  ipcMain.handle('assignments:update', (_e, raw) => {
    const input = updateAssignmentSchema.parse(raw);
    const existing = db.select().from(assignments).where(eq(assignments.id, input.id)).get();
    if (!existing) throw new Error('Assignment not found');
    return db
      .update(assignments)
      .set({
        title: input.title ?? existing.title,
        submissionType: input.submissionType ?? existing.submissionType,
        dueLabel: input.dueLabel ?? existing.dueLabel,
        dueAt: input.dueAt ?? existing.dueAt,
        status: input.status ?? existing.status,
        score: input.score !== undefined ? input.score : existing.score,
      })
      .where(eq(assignments.id, input.id))
      .returning()
      .get();
  });

  ipcMain.handle('assignments:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(assignments).where(eq(assignments.id, id)).run();
  });

  // Notes & Notion Blocks / Attachments / Workspace Databases
  ipcMain.handle('notes:create', (_e, raw) => {
    const input = createNoteSchema.parse(raw);
    const nowIso = new Date().toISOString();
    const row = db
      .insert(notes)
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
    return mapNoteToDto(row);
  });

  ipcMain.handle('notes:update', (_e, raw) => {
    const input = updateNoteSchema.parse(raw);
    const existing = db.select().from(notes).where(eq(notes.id, input.id)).get();
    if (!existing) throw new Error('Note not found');
    const row = db
      .update(notes)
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
      .where(eq(notes.id, input.id))
      .returning()
      .get();
    return mapNoteToDto(row);
  });

  ipcMain.handle('notes:saveBlocks', (_e, raw) => {
    const input = saveNoteBlocksSchema.parse(raw);
    return saveNoteBlocks(input.noteId, input.blocks as NoteBlockInput[]);
  });

  ipcMain.handle('notes:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.update(notes).set({ parentId: null }).where(eq(notes.parentId, id)).run();
    db.delete(notes).where(eq(notes.id, id)).run();
  });

  ipcMain.handle('attachments:pick', async (e, raw) => {
    assertTrustedSender(e);
    const input = pickAttachmentSchema.parse(raw ?? {});
    return pickAndSaveAttachment(input.noteId ?? null, input.filterMode);
  });

  ipcMain.handle('attachments:readDataUrl', (e, rawId) => {
    try {
      assertTrustedSender(e);
      const id = positiveIdSchema.parse(rawId);
      const data = readAttachmentDataUrl(id);
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to load media.' };
    }
  });

  ipcMain.handle('attachments:openOs', async (e, rawId) => {
    try {
      assertTrustedSender(e);
      const id = positiveIdSchema.parse(rawId);
      await openAttachmentInOs(id);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not open file.' };
    }
  });

  ipcMain.handle('workspaceDb:create', (_e, raw) => {
    const input = createWorkspaceDbSchema.parse(raw);
    return createWorkspaceDatabase(input);
  });

  ipcMain.handle('workspaceDb:update', (_e, raw) => {
    const input = updateWorkspaceDbSchema.parse(raw);
    return updateWorkspaceDatabase(input);
  });

  ipcMain.handle('workspaceDb:delete', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    deleteWorkspaceDatabase(id);
  });

  ipcMain.handle('workspaceDb:addProperty', (_e, raw) => {
    const input = addWorkspaceDbPropSchema.parse(raw);
    return addWorkspaceDbProperty(input);
  });

  ipcMain.handle('workspaceDb:deleteProperty', (_e, raw) => {
    const input = deleteWorkspaceDbPropSchema.parse(raw);
    return deleteWorkspaceDbProperty(input.databaseId, input.propertyId);
  });

  ipcMain.handle('workspaceDb:createRow', (_e, raw) => {
    const input = createWorkspaceDbRowSchema.parse(raw);
    return createWorkspaceDbRow(input);
  });

  ipcMain.handle('workspaceDb:updateRow', (_e, raw) => {
    const input = updateWorkspaceDbRowSchema.parse(raw);
    return updateWorkspaceDbRow(input);
  });

  ipcMain.handle('workspaceDb:deleteRow', (_e, raw) => {
    const input = deleteWorkspaceDbRowSchema.parse(raw);
    return deleteWorkspaceDbRow(input.databaseId, input.rowId);
  });

  // AI Assistant
  ipcMain.handle('ai:createConversation', (_e, rawTitle) => {
    const title = optionalTitleSchema.parse(rawTitle) ?? 'New Planning Thread';
    const nowIso = new Date().toISOString();
    const row = db
      .insert(aiConversations)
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

  ipcMain.handle('ai:updateConversationContext', (_e, rawId, rawModules) => {
    const id = positiveIdSchema.parse(rawId);
    const modules = contextModulesListSchema.parse(rawModules);
    db.update(aiConversations)
      .set({
        contextModulesJson: JSON.stringify(modules),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(aiConversations.id, id))
      .run();
    return getConversationDto(id);
  });

  ipcMain.handle('ai:deleteConversation', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(aiConversations).where(eq(aiConversations.id, id)).run();
  });

const aiActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('create_event'),
    category: z.string().trim().min(1).max(60).default('Deep Work'),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).optional(),
    dateIso: dateIsoSchema,
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({
    type: z.literal('update_event'),
    eventId: z.coerce.number().int().positive(),
    title: z.string().trim().min(1).max(160).optional(),
    dateIso: dateIsoSchema.optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    description: z.string().trim().max(1000).optional(),
  }),
  z.object({
    type: z.literal('delete_event'),
    eventId: z.coerce.number().int().positive(),
  }),
  z.object({
    type: z.literal('create_task'),
    title: z.string().trim().min(1).max(180),
    tag: z.string().trim().min(1).max(60).optional(),
    priority: z.enum(['high_impact', 'normal', 'low']).optional(),
    dueLabel: z.string().trim().min(1).max(60).optional(),
    dueTime: z.string().trim().max(20).nullable().optional(),
    inDailyFocus: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('complete_task'),
    taskId: z.coerce.number().int().positive(),
  }),
  z.object({
    type: z.literal('create_note'),
    title: z.string().trim().min(1).max(180),
    category: z.string().trim().min(1).max(60).optional(),
    content: z.string().trim().max(8000),
  }),
  z.object({
    type: z.literal('log_habit'),
    habitId: z.coerce.number().int().positive(),
  }),
]);

function executeAiActions(
  db: ReturnType<typeof getDb>,
  rawActions: AiDirectAction[]
): string[] {
  const executed: string[] = [];
  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);

  for (const raw of rawActions) {
    const parsed = aiActionSchema.safeParse(raw);
    if (!parsed.success) continue;
    const action = parsed.data;

    if (action.type === 'create_event') {
      db.insert(events)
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
      executed.push(
        `Scheduled "${action.title}" on ${action.dateIso} (${action.startTime}–${action.endTime})`
      );
    } else if (action.type === 'update_event') {
      const existing = db.select().from(events).where(eq(events.id, action.eventId)).get();
      if (!existing) continue;
      db.update(events)
        .set({
          title: action.title ?? existing.title,
          dateIso: action.dateIso ?? existing.dateIso,
          startTime: action.startTime ?? existing.startTime,
          endTime: action.endTime ?? existing.endTime,
          description: action.description ?? existing.description,
        })
        .where(eq(events.id, action.eventId))
        .run();
      executed.push(
        `Updated "${action.title ?? existing.title}" (${action.dateIso ?? existing.dateIso} ${action.startTime ?? existing.startTime}–${action.endTime ?? existing.endTime})`
      );
    } else if (action.type === 'delete_event') {
      const existing = db.select().from(events).where(eq(events.id, action.eventId)).get();
      if (!existing) continue;
      db.delete(events).where(eq(events.id, action.eventId)).run();
      executed.push(`Removed event "${existing.title}"`);
    } else if (action.type === 'create_task') {
      db.insert(tasks)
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
    } else if (action.type === 'complete_task') {
      const existing = db.select().from(tasks).where(eq(tasks.id, action.taskId)).get();
      if (!existing) continue;
      db.update(tasks)
        .set({ status: 'done', completedAt: nowIso })
        .where(eq(tasks.id, action.taskId))
        .run();
      executed.push(`Completed task "${existing.title}"`);
    } else if (action.type === 'create_note') {
      db.insert(notes)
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
    } else if (action.type === 'log_habit') {
      const existing = db.select().from(habits).where(eq(habits.id, action.habitId)).get();
      if (!existing) continue;
      const alreadyToday = existing.lastCompletedDate === todayIso;
      const nextStreak = alreadyToday ? existing.streakDays : existing.streakDays + 1;
      const nextWeekly = alreadyToday
        ? existing.weeklyCompleted
        : Math.min(existing.weeklyTarget, existing.weeklyCompleted + 1);
      db.update(habits)
        .set({
          streakDays: nextStreak,
          weeklyCompleted: nextWeekly,
          lastCompletedDate: todayIso,
        })
        .where(eq(habits.id, action.habitId))
        .run();
      executed.push(`Logged habit "${existing.title}" (${nextStreak}d streak)`);
    }
  }

  return executed;
}

function buildExecutedProposalJson(
  executedSummary: string[],
  learnedMemories: string[] = []
): string | null {
  if (executedSummary.length === 0 && learnedMemories.length === 0) return null;
  const payload: AiProposal = {
    label: executedSummary.length > 0 ? 'Executed Actions' : 'LifeOS Memory Update',
    summary: [...executedSummary, ...learnedMemories.map((m) => `Remembered: ${m}`)].join(' · '),
    events: [],
    executedSummary,
    learnedMemories: learnedMemories.length > 0 ? learnedMemories : undefined,
  };
  return JSON.stringify(payload);
}

  ipcMain.handle('ai:sendMessage', async (_e, raw) => {
    try {
      const input = sendAiMessageSchema.parse(raw);
      const conv = getConversationDto(input.conversationId);
      const nowIso = new Date().toISOString();

      db.insert(aiMessages)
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
      const aiResult = await generateAssistantReply(
        input.prompt,
        history,
        input.contextModules,
        input.conversationId
      );
      const executedSummary = executeAiActions(db, aiResult.actions);
      const learned = saveLearnedMemories(aiResult.learnedMemories, 'chat').map((m) => m.fact);
      const proposalJson = buildExecutedProposalJson(executedSummary, learned);

      db.insert(aiMessages)
        .values({
          conversationId: input.conversationId,
          role: 'assistant',
          content: aiResult.content,
          proposalJson,
          proposalStatus: proposalJson ? 'applied' : null,
          createdAt: new Date().toISOString(),
        })
        .run();

      const nextTitle =
        conv.messages.length === 0 ? input.prompt.slice(0, 48) : conv.title;

      db.update(aiConversations)
        .set({
          title: nextTitle,
          contextModulesJson: JSON.stringify(input.contextModules),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(aiConversations.id, input.conversationId))
        .run();

      return { ok: true, data: getConversationDto(input.conversationId) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'AI request failed' };
    }
  });

  ipcMain.handle('ai:sendVoiceMessage', async (_e, raw) => {
    try {
      const input = sendVoiceMessageSchema.parse(raw);
      const conv = getConversationDto(input.conversationId);
      const history = conv.messages.map((m) => ({ role: m.role, content: m.content }));

      const aiResult = await generateAssistantVoiceReply(
        input.audioBase64,
        input.mimeType,
        history,
        input.contextModules,
        input.conversationId
      );

      const nowIso = new Date().toISOString();
      db.insert(aiMessages)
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
      const learned = saveLearnedMemories(aiResult.learnedMemories, 'voice').map((m) => m.fact);
      const proposalJson = buildExecutedProposalJson(executedSummary, learned);

      db.insert(aiMessages)
        .values({
          conversationId: input.conversationId,
          role: 'assistant',
          content: aiResult.content,
          proposalJson,
          proposalStatus: proposalJson ? 'applied' : null,
          createdAt: new Date().toISOString(),
        })
        .run();

      const nextTitle =
        conv.messages.length === 0 ? aiResult.transcript.slice(0, 48) : conv.title;

      db.update(aiConversations)
        .set({
          title: nextTitle,
          contextModulesJson: JSON.stringify(input.contextModules),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(aiConversations.id, input.conversationId))
        .run();

      return { ok: true, data: getConversationDto(input.conversationId) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Voice AI request failed' };
    }
  });

  ipcMain.handle('voice:synthesize', async (_e, raw) => {
    try {
      const input = synthesizeSpeechSchema.parse(raw);
      const audio = await synthesizeSpeechWithElevenLabs(input.text, input.voiceIdOverride);
      return { ok: true, data: audio };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Speech synthesis failed' };
    }
  });

  ipcMain.handle('voice:listVoices', async () => {
    try {
      const voices = await listElevenLabsVoices();
      return { ok: true, data: voices };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to list voices' };
    }
  });

  ipcMain.handle('ai:applyProposal', (_e, rawMessageId) => {
    try {
      const messageId = positiveIdSchema.parse(rawMessageId);
      const msg = db.select().from(aiMessages).where(eq(aiMessages.id, messageId)).get();
      if (!msg || !msg.proposalJson) {
        return { ok: false, error: 'Proposal not found' };
      }
      const proposal = safeJsonParse<AiProposal | null>(msg.proposalJson, null);
      if (!proposal || !Array.isArray(proposal.events)) {
        return { ok: false, error: 'Invalid proposal format' };
      }

      const nowIso = new Date().toISOString();
      const createdEvents: EventDTO[] = [];
      for (const ev of proposal.events) {
        const row = db
          .insert(events)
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

      db.update(aiMessages)
        .set({ proposalStatus: 'applied' })
        .where(eq(aiMessages.id, messageId))
        .run();

      broadcastDataChanged();
      return {
        ok: true,
        data: {
          events: createdEvents,
          conversation: getConversationDto(msg.conversationId),
        },
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to apply proposal' };
    }
  });

  ipcMain.handle('ai:discardProposal', (_e, rawMessageId) => {
    const messageId = positiveIdSchema.parse(rawMessageId);
    const msg = db.select().from(aiMessages).where(eq(aiMessages.id, messageId)).get();
    if (!msg) throw new Error('Message not found');
    db.update(aiMessages)
      .set({ proposalStatus: 'discarded' })
      .where(eq(aiMessages.id, messageId))
      .run();
    return getConversationDto(msg.conversationId);
  });

  ipcMain.handle('ai:summarizeNote', async (_e, rawNoteId) => {
    try {
      const noteId = positiveIdSchema.parse(rawNoteId);
      const summary = await summarizeNoteWithGemini(noteId);
      return { ok: true, data: summary };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Summarization failed' };
    }
  });

  ipcMain.handle('ai:breakdownTask', async (_e, rawTaskId) => {
    try {
      const taskId = positiveIdSchema.parse(rawTaskId);
      const parent = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
      if (!parent) return { ok: false, error: 'Task not found' };
      const subtasks = await breakdownTaskWithGemini(taskId);
      const nowIso = new Date().toISOString();
      const created: TaskDTO[] = [];
      for (const sub of subtasks) {
        const row = db
          .insert(tasks)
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
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Task breakdown failed' };
    }
  });

  ipcMain.handle('ai:dailyBrief', async () => {
    try {
      const brief = await generateDailyBriefWithGemini();
      return { ok: true, data: brief };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to generate brief' };
    }
  });

  ipcMain.handle('ai:testKey', async (_e, raw) => {
    try {
      const input = testGeminiKeySchema.parse(raw ?? {});
      const result = await testGeminiConnection(input.apiKey, input.model);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Gemini test failed' };
    }
  });

  ipcMain.handle('voice:testKey', async (_e, raw) => {
    try {
      const input = testElevenLabsKeySchema.parse(raw ?? {});
      const result = await testElevenLabsConnection(input.apiKey);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'ElevenLabs test failed' };
    }
  });

  ipcMain.handle('ai:addMemory', (_e, raw) => {
    const input = createAiMemorySchema.parse(raw);
    const saved = saveLearnedMemories(
      [{ category: input.category, fact: input.fact }],
      'manual'
    );
    if (saved.length > 0) return saved[0];
    throw new Error('Could not store AI memory.');
  });

  ipcMain.handle('ai:deleteMemory', (_e, rawId) => {
    const id = positiveIdSchema.parse(rawId);
    db.delete(aiMemories).where(eq(aiMemories.id, id)).run();
  });

  ipcMain.handle('ai:clearMemories', () => {
    db.delete(aiMemories).run();
  });

  ipcMain.handle('ai:learnFromPastChats', async () => {
    try {
      const result = await extractMemoriesFromPastChats();
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Learning pass failed' };
    }
  });

  // Live Voice Real-Time Pipeline
  const buildLiveVoiceEmitter = (sender: Electron.WebContents) => ({
    sendTextDelta: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:textDelta', ev);
    },
    sendAudioChunk: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:audioChunk', ev);
    },
    sendSpeakWindows: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:speakWindows', ev);
    },
    sendStatus: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:status', ev);
    },
    sendPendingAction: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:pendingAction', ev);
    },
    sendComplete: (ev: Parameters<Electron.WebContents['send']>[1]) => {
      if (!sender.isDestroyed()) sender.send('liveVoice:complete', ev);
    },
  });

  ipcMain.handle('liveVoice:startSession', (_e, rawTitle) => {
    const title = optionalTitleSchema.parse(rawTitle);
    return startLiveVoiceSession(title);
  });

  ipcMain.handle('liveVoice:pauseSession', (_e, rawId) => {
    const sessionId = positiveIdSchema.parse(rawId);
    return pauseLiveVoiceSession(sessionId);
  });

  ipcMain.handle('liveVoice:resumeSession', (_e, rawId) => {
    const sessionId = positiveIdSchema.parse(rawId);
    return resumeLiveVoiceSession(sessionId);
  });

  ipcMain.handle('liveVoice:endSession', async (_e, rawId) => {
    const sessionId = positiveIdSchema.parse(rawId);
    return endLiveVoiceSession(sessionId);
  });

  ipcMain.handle('liveVoice:deleteSession', (_e, rawId) => {
    const sessionId = positiveIdSchema.parse(rawId);
    deleteLiveVoiceSession(sessionId);
  });

  ipcMain.handle('liveVoice:cancelTurn', (_e, rawTurnId) => {
    const turnId =
      rawTurnId === undefined || rawTurnId === null
        ? undefined
        : positiveIdSchema.parse(rawTurnId);
    cancelLiveVoiceTurn(turnId);
  });

  ipcMain.handle('liveVoice:sendAudioTurn', async (e, raw) => {
    try {
      const input = liveVoiceAudioTurnSchema.parse(raw);
      await runLiveVoiceTurn({
        sessionId: input.sessionId,
        turnId: input.turnId,
        emitter: buildLiveVoiceEmitter(e.sender),
        audioInput: { base64: input.audioBase64, mimeType: input.mimeType },
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Live Voice audio turn failed.',
      };
    }
  });

  ipcMain.handle('liveVoice:sendTextTurn', async (e, raw) => {
    try {
      const input = liveVoiceTextTurnSchema.parse(raw);
      await runLiveVoiceTurn({
        sessionId: input.sessionId,
        turnId: input.turnId,
        emitter: buildLiveVoiceEmitter(e.sender),
        textInput: input.text,
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Live Voice text turn failed.',
      };
    }
  });

  ipcMain.handle('liveVoice:confirmAction', (_e, raw) => {
    try {
      const input = liveVoiceConfirmActionSchema.parse(raw);
      const updated = confirmLiveVoiceAction(input.sessionId, input.turnId, input.approved);
      broadcastDataChanged();
      return { ok: true, data: updated };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not apply action.',
      };
    }
  });

  ipcMain.handle('liveVoice:retryElevenLabs', async () => {
    try {
      const res = await testElevenLabsConnection();
      return { ok: true, data: { voiceCount: res.voiceCount } };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ElevenLabs still unreachable.',
      };
    }
  });

  // Settings & Desktop OS
  ipcMain.handle('settings:update', (e, raw) => {
    assertTrustedSender(e);
    const input = updateSettingsSchema.parse(raw);
    const updated = updateSettings(input, onShortcutChanged);
    options.onSettingsUpdated?.();
    broadcastDataChanged();
    return updated;
  });

  ipcMain.handle('settings:systemStatus', () => {
    const sc = options.getShortcutStatus?.() ?? {
      shortcutRegistered: false,
      shortcutAccelerator: '',
    };
    const login = app.getLoginItemSettings();
    return {
      shortcutRegistered: sc.shortcutRegistered,
      shortcutAccelerator: sc.shortcutAccelerator,
      shortcutError: sc.shortcutError,
      isPackaged: app.isPackaged,
      openAtLogin: login.openAtLogin,
    };
  });

  ipcMain.handle('desktop:triggerQuickAdd', () => {
    if (options.triggerQuickAdd) {
      options.triggerQuickAdd();
      return;
    }
    const target = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    target?.webContents.send('desktop:quickAdd');
  });

  ipcMain.handle('desktop:notify', (_e, raw) => {
    const input = notificationSchema.parse(raw);
    showDesktopNotification(input.title, input.body);
  });

  ipcMain.handle('desktop:openExternal', async (e, rawUrl) => {
    assertTrustedSender(e);
    const url = externalUrlSchema.parse(rawUrl);
    await shell.openExternal(url);
  });

  // Desktop Companion Widget controls
  ipcMain.handle('widget:show', (e) => {
    assertTrustedSender(e);
    options.onShowWidget?.();
  });

  ipcMain.handle('widget:hide', (e) => {
    assertTrustedSender(e);
    options.onHideWidget?.();
  });

  ipcMain.handle('widget:minimize', (e) => {
    assertTrustedSender(e);
    options.onMinimizeWidget?.();
  });

  ipcMain.handle('widget:expand', (e, rawSection) => {
    assertTrustedSender(e);
    const parsedSection = rawSection !== undefined ? widgetSectionSchema.parse(rawSection) : undefined;
    options.onExpandWidget?.(parsedSection);
  });

  ipcMain.handle('widget:collapse', (e) => {
    assertTrustedSender(e);
    options.onCollapseWidget?.();
  });

  ipcMain.handle('widget:toggleAlwaysOnTop', (e) => {
    assertTrustedSender(e);
    const nextPin = options.onToggleWidgetAlwaysOnTop?.() ?? false;
    broadcastDataChanged();
    return nextPin;
  });

  ipcMain.handle('widget:openMainApp', (e, rawRoute) => {
    assertTrustedSender(e);
    const parsedRoute = rawRoute !== undefined ? navRouteSchema.parse(rawRoute) : undefined;
    options.onOpenMainApp?.(parsedRoute);
  });
}
