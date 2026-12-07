"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiMessagesRelations = exports.aiConversationsRelations = exports.assignmentsRelations = exports.attendanceRelations = exports.subjectsRelations = exports.tasksRelations = exports.projectsRelations = exports.appSettings = exports.liveVoiceTurns = exports.liveVoiceSessions = exports.aiMemories = exports.aiMessages = exports.aiConversations = exports.workspaceDbRows = exports.workspaceDbProperties = exports.workspaceDatabases = exports.attachments = exports.noteLinks = exports.noteBlocks = exports.notes = exports.assignments = exports.attendance = exports.subjects = exports.events = exports.habits = exports.goals = exports.tasks = exports.projects = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const drizzle_orm_1 = require("drizzle-orm");
exports.projects = (0, sqlite_core_1.sqliteTable)('projects', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    category: (0, sqlite_core_1.text)('category').notNull(),
    title: (0, sqlite_core_1.text)('title').notNull(),
    description: (0, sqlite_core_1.text)('description').notNull(),
    progress: (0, sqlite_core_1.integer)('progress').notNull().default(0),
    isFeatured: (0, sqlite_core_1.integer)('is_featured', { mode: 'boolean' }).notNull().default(false),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.tasks = (0, sqlite_core_1.sqliteTable)('tasks', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    projectId: (0, sqlite_core_1.integer)('project_id').references(() => exports.projects.id, { onDelete: 'set null' }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    status: (0, sqlite_core_1.text)('status').$type().notNull().default('todo'),
    priority: (0, sqlite_core_1.text)('priority').$type().notNull().default('normal'),
    tag: (0, sqlite_core_1.text)('tag').notNull().default('General'),
    dueLabel: (0, sqlite_core_1.text)('due_label').notNull().default('Today'),
    dueTime: (0, sqlite_core_1.text)('due_time'),
    inDailyFocus: (0, sqlite_core_1.integer)('in_daily_focus', { mode: 'boolean' }).notNull().default(false),
    completedAt: (0, sqlite_core_1.text)('completed_at'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.goals = (0, sqlite_core_1.sqliteTable)('goals', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    quarter: (0, sqlite_core_1.text)('quarter').notNull().default('Q4'),
    progress: (0, sqlite_core_1.integer)('progress').notNull().default(0),
    targetValue: (0, sqlite_core_1.real)('target_value').notNull().default(100),
    currentValue: (0, sqlite_core_1.real)('current_value').notNull().default(0),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.habits = (0, sqlite_core_1.sqliteTable)('habits', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    streakDays: (0, sqlite_core_1.integer)('streak_days').notNull().default(0),
    weeklyTarget: (0, sqlite_core_1.integer)('weekly_target').notNull().default(5),
    weeklyCompleted: (0, sqlite_core_1.integer)('weekly_completed').notNull().default(0),
    lastCompletedDate: (0, sqlite_core_1.text)('last_completed_date'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.events = (0, sqlite_core_1.sqliteTable)('events', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    category: (0, sqlite_core_1.text)('category').notNull(),
    title: (0, sqlite_core_1.text)('title').notNull(),
    description: (0, sqlite_core_1.text)('description').notNull().default(''),
    agendaJson: (0, sqlite_core_1.text)('agenda_json').notNull().default('[]'),
    dateIso: (0, sqlite_core_1.text)('date_iso').notNull(),
    startTime: (0, sqlite_core_1.text)('start_time').notNull(),
    endTime: (0, sqlite_core_1.text)('end_time').notNull(),
    meetingUrl: (0, sqlite_core_1.text)('meeting_url'),
    isHighlighted: (0, sqlite_core_1.integer)('is_highlighted', { mode: 'boolean' }).notNull().default(false),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.subjects = (0, sqlite_core_1.sqliteTable)('subjects', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    code: (0, sqlite_core_1.text)('code').notNull(),
    name: (0, sqlite_core_1.text)('name').notNull(),
    semester: (0, sqlite_core_1.text)('semester').notNull().default('Fall Semester 2026'),
    gradePercent: (0, sqlite_core_1.integer)('grade_percent').notNull().default(90),
    credits: (0, sqlite_core_1.integer)('credits').notNull().default(3),
    isFeatured: (0, sqlite_core_1.integer)('is_featured', { mode: 'boolean' }).notNull().default(false),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.attendance = (0, sqlite_core_1.sqliteTable)('attendance', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    subjectId: (0, sqlite_core_1.integer)('subject_id')
        .notNull()
        .references(() => exports.subjects.id, { onDelete: 'cascade' }),
    dateIso: (0, sqlite_core_1.text)('date_iso').notNull(),
    status: (0, sqlite_core_1.text)('status').$type().notNull().default('present'),
    notes: (0, sqlite_core_1.text)('notes'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.assignments = (0, sqlite_core_1.sqliteTable)('assignments', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    subjectId: (0, sqlite_core_1.integer)('subject_id')
        .notNull()
        .references(() => exports.subjects.id, { onDelete: 'cascade' }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    submissionType: (0, sqlite_core_1.text)('submission_type').notNull().default('Submission portal'),
    dueLabel: (0, sqlite_core_1.text)('due_label').notNull(),
    dueAt: (0, sqlite_core_1.text)('due_at').notNull(),
    status: (0, sqlite_core_1.text)('status').$type().notNull().default('pending'),
    score: (0, sqlite_core_1.real)('score'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.notes = (0, sqlite_core_1.sqliteTable)('notes', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    parentId: (0, sqlite_core_1.integer)('parent_id'),
    title: (0, sqlite_core_1.text)('title').notNull(),
    icon: (0, sqlite_core_1.text)('icon').notNull().default('📄'),
    category: (0, sqlite_core_1.text)('category').notNull().default('General'),
    tagsJson: (0, sqlite_core_1.text)('tags_json').notNull().default('[]'),
    isFavorite: (0, sqlite_core_1.integer)('is_favorite', { mode: 'boolean' }).notNull().default(false),
    sortOrder: (0, sqlite_core_1.integer)('sort_order').notNull().default(0),
    content: (0, sqlite_core_1.text)('content').notNull().default(''),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.noteBlocks = (0, sqlite_core_1.sqliteTable)('note_blocks', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    noteId: (0, sqlite_core_1.integer)('note_id')
        .notNull()
        .references(() => exports.notes.id, { onDelete: 'cascade' }),
    type: (0, sqlite_core_1.text)('type').notNull().default('paragraph'),
    sortOrder: (0, sqlite_core_1.integer)('sort_order').notNull().default(0),
    indent: (0, sqlite_core_1.integer)('indent').notNull().default(0),
    richTextJson: (0, sqlite_core_1.text)('rich_text_json').notNull().default('[]'),
    propsJson: (0, sqlite_core_1.text)('props_json').notNull().default('{}'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.noteLinks = (0, sqlite_core_1.sqliteTable)('note_links', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    sourceNoteId: (0, sqlite_core_1.integer)('source_note_id')
        .notNull()
        .references(() => exports.notes.id, { onDelete: 'cascade' }),
    targetNoteId: (0, sqlite_core_1.integer)('target_note_id')
        .notNull()
        .references(() => exports.notes.id, { onDelete: 'cascade' }),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.attachments = (0, sqlite_core_1.sqliteTable)('attachments', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    noteId: (0, sqlite_core_1.integer)('note_id').references(() => exports.notes.id, { onDelete: 'set null' }),
    fileName: (0, sqlite_core_1.text)('file_name').notNull(),
    storedFileName: (0, sqlite_core_1.text)('stored_file_name').notNull(),
    mimeType: (0, sqlite_core_1.text)('mime_type').notNull(),
    byteSize: (0, sqlite_core_1.integer)('byte_size').notNull().default(0),
    kind: (0, sqlite_core_1.text)('kind').$type().notNull().default('file'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.workspaceDatabases = (0, sqlite_core_1.sqliteTable)('workspace_databases', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    description: (0, sqlite_core_1.text)('description').notNull().default(''),
    icon: (0, sqlite_core_1.text)('icon').notNull().default('🗃️'),
    defaultView: (0, sqlite_core_1.text)('default_view')
        .$type()
        .notNull()
        .default('table'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.workspaceDbProperties = (0, sqlite_core_1.sqliteTable)('workspace_db_properties', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    databaseId: (0, sqlite_core_1.integer)('database_id')
        .notNull()
        .references(() => exports.workspaceDatabases.id, { onDelete: 'cascade' }),
    name: (0, sqlite_core_1.text)('name').notNull(),
    propType: (0, sqlite_core_1.text)('prop_type')
        .$type()
        .notNull()
        .default('text'),
    optionsJson: (0, sqlite_core_1.text)('options_json').notNull().default('[]'),
    sortOrder: (0, sqlite_core_1.integer)('sort_order').notNull().default(0),
});
exports.workspaceDbRows = (0, sqlite_core_1.sqliteTable)('workspace_db_rows', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    databaseId: (0, sqlite_core_1.integer)('database_id')
        .notNull()
        .references(() => exports.workspaceDatabases.id, { onDelete: 'cascade' }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    valuesJson: (0, sqlite_core_1.text)('values_json').notNull().default('{}'),
    linkedNoteId: (0, sqlite_core_1.integer)('linked_note_id').references(() => exports.notes.id, { onDelete: 'set null' }),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.aiConversations = (0, sqlite_core_1.sqliteTable)('ai_conversations', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    title: (0, sqlite_core_1.text)('title').notNull(),
    contextModulesJson: (0, sqlite_core_1.text)('context_modules_json').notNull().default('["planner","projects"]'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.aiMessages = (0, sqlite_core_1.sqliteTable)('ai_messages', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    conversationId: (0, sqlite_core_1.integer)('conversation_id')
        .notNull()
        .references(() => exports.aiConversations.id, { onDelete: 'cascade' }),
    role: (0, sqlite_core_1.text)('role').$type().notNull(),
    content: (0, sqlite_core_1.text)('content').notNull(),
    proposalJson: (0, sqlite_core_1.text)('proposal_json'),
    proposalStatus: (0, sqlite_core_1.text)('proposal_status').$type(),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.aiMemories = (0, sqlite_core_1.sqliteTable)('ai_memories', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    category: (0, sqlite_core_1.text)('category')
        .$type()
        .notNull()
        .default('preference'),
    fact: (0, sqlite_core_1.text)('fact').notNull(),
    confidence: (0, sqlite_core_1.integer)('confidence').notNull().default(85),
    source: (0, sqlite_core_1.text)('source').$type().notNull().default('chat'),
    mentions: (0, sqlite_core_1.integer)('mentions').notNull().default(1),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.liveVoiceSessions = (0, sqlite_core_1.sqliteTable)('live_voice_sessions', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    title: (0, sqlite_core_1.text)('title').notNull().default('Live Voice Conversation'),
    summary: (0, sqlite_core_1.text)('summary').notNull().default(''),
    status: (0, sqlite_core_1.text)('status').$type().notNull().default('active'),
    startedAt: (0, sqlite_core_1.text)('started_at').notNull(),
    endedAt: (0, sqlite_core_1.text)('ended_at'),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.liveVoiceTurns = (0, sqlite_core_1.sqliteTable)('live_voice_turns', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    sessionId: (0, sqlite_core_1.integer)('session_id')
        .notNull()
        .references(() => exports.liveVoiceSessions.id, { onDelete: 'cascade' }),
    role: (0, sqlite_core_1.text)('role').$type().notNull(),
    content: (0, sqlite_core_1.text)('content').notNull(),
    interrupted: (0, sqlite_core_1.integer)('interrupted', { mode: 'boolean' }).notNull().default(false),
    voiceEngine: (0, sqlite_core_1.text)('voice_engine').$type().notNull().default('none'),
    firstResponseMs: (0, sqlite_core_1.integer)('first_response_ms'),
    firstAudioMs: (0, sqlite_core_1.integer)('first_audio_ms'),
    pendingActionJson: (0, sqlite_core_1.text)('pending_action_json'),
    createdAt: (0, sqlite_core_1.text)('created_at').notNull(),
});
exports.appSettings = (0, sqlite_core_1.sqliteTable)('app_settings', {
    id: (0, sqlite_core_1.integer)('id').primaryKey({ autoIncrement: true }),
    key: (0, sqlite_core_1.text)('key').notNull().unique(),
    valueJson: (0, sqlite_core_1.text)('value_json').notNull(),
    updatedAt: (0, sqlite_core_1.text)('updated_at').notNull(),
});
exports.projectsRelations = (0, drizzle_orm_1.relations)(exports.projects, ({ many }) => ({
    tasks: many(exports.tasks),
}));
exports.tasksRelations = (0, drizzle_orm_1.relations)(exports.tasks, ({ one }) => ({
    project: one(exports.projects, {
        fields: [exports.tasks.projectId],
        references: [exports.projects.id],
    }),
}));
exports.subjectsRelations = (0, drizzle_orm_1.relations)(exports.subjects, ({ many }) => ({
    attendance: many(exports.attendance),
    assignments: many(exports.assignments),
}));
exports.attendanceRelations = (0, drizzle_orm_1.relations)(exports.attendance, ({ one }) => ({
    subject: one(exports.subjects, {
        fields: [exports.attendance.subjectId],
        references: [exports.subjects.id],
    }),
}));
exports.assignmentsRelations = (0, drizzle_orm_1.relations)(exports.assignments, ({ one }) => ({
    subject: one(exports.subjects, {
        fields: [exports.assignments.subjectId],
        references: [exports.subjects.id],
    }),
}));
exports.aiConversationsRelations = (0, drizzle_orm_1.relations)(exports.aiConversations, ({ many }) => ({
    messages: many(exports.aiMessages),
}));
exports.aiMessagesRelations = (0, drizzle_orm_1.relations)(exports.aiMessages, ({ one }) => ({
    conversation: one(exports.aiConversations, {
        fields: [exports.aiMessages.conversationId],
        references: [exports.aiConversations.id],
    }),
}));
