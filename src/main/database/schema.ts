import { sqliteTable, integer, text, real } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';

export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  progress: integer('progress').notNull().default(0),
  isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const tasks = sqliteTable('tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  status: text('status').$type<'todo' | 'in_progress' | 'done'>().notNull().default('todo'),
  priority: text('priority').$type<'high_impact' | 'normal' | 'low'>().notNull().default('normal'),
  tag: text('tag').notNull().default('General'),
  dueLabel: text('due_label').notNull().default('Today'),
  dueTime: text('due_time'),
  inDailyFocus: integer('in_daily_focus', { mode: 'boolean' }).notNull().default(false),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
});

export const goals = sqliteTable('goals', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  quarter: text('quarter').notNull().default('Q4'),
  progress: integer('progress').notNull().default(0),
  targetValue: real('target_value').notNull().default(100),
  currentValue: real('current_value').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const habits = sqliteTable('habits', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  streakDays: integer('streak_days').notNull().default(0),
  weeklyTarget: integer('weekly_target').notNull().default(5),
  weeklyCompleted: integer('weekly_completed').notNull().default(0),
  lastCompletedDate: text('last_completed_date'),
  createdAt: text('created_at').notNull(),
});

export const events = sqliteTable('events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  agendaJson: text('agenda_json').notNull().default('[]'),
  dateIso: text('date_iso').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  meetingUrl: text('meeting_url'),
  isHighlighted: integer('is_highlighted', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const subjects = sqliteTable('subjects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull(),
  name: text('name').notNull(),
  semester: text('semester').notNull().default('Fall Semester 2026'),
  gradePercent: integer('grade_percent').notNull().default(90),
  credits: integer('credits').notNull().default(3),
  isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const attendance = sqliteTable('attendance', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  dateIso: text('date_iso').notNull(),
  status: text('status').$type<'present' | 'absent' | 'excused'>().notNull().default('present'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
});

export const assignments = sqliteTable('assignments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  submissionType: text('submission_type').notNull().default('Submission portal'),
  dueLabel: text('due_label').notNull(),
  dueAt: text('due_at').notNull(),
  status: text('status').$type<'pending' | 'submitted' | 'graded'>().notNull().default('pending'),
  score: real('score'),
  createdAt: text('created_at').notNull(),
});

export const notes = sqliteTable('notes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  parentId: integer('parent_id'),
  title: text('title').notNull(),
  icon: text('icon').notNull().default('📄'),
  category: text('category').notNull().default('General'),
  tagsJson: text('tags_json').notNull().default('[]'),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  content: text('content').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const noteBlocks = sqliteTable('note_blocks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  noteId: integer('note_id')
    .notNull()
    .references(() => notes.id, { onDelete: 'cascade' }),
  type: text('type').notNull().default('paragraph'),
  sortOrder: integer('sort_order').notNull().default(0),
  indent: integer('indent').notNull().default(0),
  richTextJson: text('rich_text_json').notNull().default('[]'),
  propsJson: text('props_json').notNull().default('{}'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const noteLinks = sqliteTable('note_links', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sourceNoteId: integer('source_note_id')
    .notNull()
    .references(() => notes.id, { onDelete: 'cascade' }),
  targetNoteId: integer('target_note_id')
    .notNull()
    .references(() => notes.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull(),
});

export const attachments = sqliteTable('attachments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  noteId: integer('note_id').references(() => notes.id, { onDelete: 'set null' }),
  fileName: text('file_name').notNull(),
  storedFileName: text('stored_file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  byteSize: integer('byte_size').notNull().default(0),
  kind: text('kind').$type<'image' | 'video' | 'audio' | 'file'>().notNull().default('file'),
  createdAt: text('created_at').notNull(),
});

export const workspaceDatabases = sqliteTable('workspace_databases', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  icon: text('icon').notNull().default('🗃️'),
  defaultView: text('default_view')
    .$type<'table' | 'board' | 'list' | 'calendar' | 'gallery'>()
    .notNull()
    .default('table'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const workspaceDbProperties = sqliteTable('workspace_db_properties', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  databaseId: integer('database_id')
    .notNull()
    .references(() => workspaceDatabases.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  propType: text('prop_type')
    .$type<'text' | 'number' | 'select' | 'status' | 'date' | 'checkbox' | 'url'>()
    .notNull()
    .default('text'),
  optionsJson: text('options_json').notNull().default('[]'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const workspaceDbRows = sqliteTable('workspace_db_rows', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  databaseId: integer('database_id')
    .notNull()
    .references(() => workspaceDatabases.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  valuesJson: text('values_json').notNull().default('{}'),
  linkedNoteId: integer('linked_note_id').references(() => notes.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const aiConversations = sqliteTable('ai_conversations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  contextModulesJson: text('context_modules_json').notNull().default('["planner","projects"]'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const aiMessages = sqliteTable('ai_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  conversationId: integer('conversation_id')
    .notNull()
    .references(() => aiConversations.id, { onDelete: 'cascade' }),
  role: text('role').$type<'user' | 'assistant'>().notNull(),
  content: text('content').notNull(),
  proposalJson: text('proposal_json'),
  proposalStatus: text('proposal_status').$type<'pending' | 'applied' | 'discarded'>(),
  createdAt: text('created_at').notNull(),
});

export const aiMemories = sqliteTable('ai_memories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category')
    .$type<'preference' | 'habit' | 'goal' | 'study' | 'schedule' | 'context'>()
    .notNull()
    .default('preference'),
  fact: text('fact').notNull(),
  confidence: integer('confidence').notNull().default(85),
  source: text('source').$type<'chat' | 'voice' | 'manual'>().notNull().default('chat'),
  mentions: integer('mentions').notNull().default(1),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const liveVoiceSessions = sqliteTable('live_voice_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull().default('Live Voice Conversation'),
  summary: text('summary').notNull().default(''),
  status: text('status').$type<'active' | 'paused' | 'ended'>().notNull().default('active'),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  updatedAt: text('updated_at').notNull(),
});

export const liveVoiceTurns = sqliteTable('live_voice_turns', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id')
    .notNull()
    .references(() => liveVoiceSessions.id, { onDelete: 'cascade' }),
  role: text('role').$type<'user' | 'assistant'>().notNull(),
  content: text('content').notNull(),
  interrupted: integer('interrupted', { mode: 'boolean' }).notNull().default(false),
  voiceEngine: text('voice_engine').$type<'elevenlabs' | 'windows' | 'none'>().notNull().default('none'),
  firstResponseMs: integer('first_response_ms'),
  firstAudioMs: integer('first_audio_ms'),
  pendingActionJson: text('pending_action_json'),
  createdAt: text('created_at').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  valueJson: text('value_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const projectsRelations = relations(projects, ({ many }) => ({
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  attendance: many(attendance),
  assignments: many(assignments),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  subject: one(subjects, {
    fields: [attendance.subjectId],
    references: [subjects.id],
  }),
}));

export const assignmentsRelations = relations(assignments, ({ one }) => ({
  subject: one(subjects, {
    fields: [assignments.subjectId],
    references: [subjects.id],
  }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ many }) => ({
  messages: many(aiMessages),
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversationId],
    references: [aiConversations.id],
  }),
}));
