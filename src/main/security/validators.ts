import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const idSchema = z.number().int().positive();
const timeRegex = /^\d{2}:\d{2}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const contextModuleSchema = z.enum(['planner', 'projects', 'student-center', 'notes']);

export const createProjectSchema = z.object({
  category: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(''),
  progress: z.number().int().min(0).max(100).optional(),
  isFeatured: z.boolean().optional(),
});

export const updateProjectSchema = z.object({
  id: idSchema,
  category: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  isFeatured: z.boolean().optional(),
});

export const createTaskSchema = z.object({
  projectId: idSchema.nullable().optional(),
  title: z.string().trim().min(1).max(200),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['high_impact', 'normal', 'low']).optional(),
  tag: z.string().trim().min(1).max(40).optional(),
  dueLabel: z.string().trim().min(1).max(40).optional(),
  dueTime: z.string().trim().max(16).nullable().optional(),
  inDailyFocus: z.boolean().optional(),
});

export const updateTaskSchema = z.object({
  id: idSchema,
  projectId: idSchema.nullable().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['high_impact', 'normal', 'low']).optional(),
  tag: z.string().trim().min(1).max(40).optional(),
  dueLabel: z.string().trim().min(1).max(40).optional(),
  dueTime: z.string().trim().max(16).nullable().optional(),
  inDailyFocus: z.boolean().optional(),
});

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(160),
  quarter: z.string().trim().min(1).max(20).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  targetValue: z.number().positive().optional(),
  currentValue: z.number().min(0).optional(),
});

export const updateGoalSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(160).optional(),
  quarter: z.string().trim().min(1).max(20).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  targetValue: z.number().positive().optional(),
  currentValue: z.number().min(0).optional(),
});

export const createHabitSchema = z.object({
  title: z.string().trim().min(1).max(140),
  streakDays: z.number().int().min(0).optional(),
  weeklyTarget: z.number().int().min(1).max(14).optional(),
  weeklyCompleted: z.number().int().min(0).max(14).optional(),
});

export const updateHabitSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(140).optional(),
  streakDays: z.number().int().min(0).optional(),
  weeklyTarget: z.number().int().min(1).max(14).optional(),
  weeklyCompleted: z.number().int().min(0).max(14).optional(),
  lastCompletedDate: z.string().regex(dateRegex).nullable().optional(),
});

const httpOrHttpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'Only HTTP/HTTPS URLs are permitted',
  });

export const createEventSchema = z.object({
  category: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional(),
  agenda: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  dateIso: z.string().regex(dateRegex),
  startTime: z.string().regex(timeRegex),
  endTime: z.string().regex(timeRegex),
  meetingUrl: httpOrHttpsUrlSchema.nullable().optional().or(z.literal('')),
  isHighlighted: z.boolean().optional(),
});

export const updateEventSchema = z.object({
  id: idSchema,
  category: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  agenda: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  dateIso: z.string().regex(dateRegex).optional(),
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
  meetingUrl: httpOrHttpsUrlSchema.nullable().optional().or(z.literal('')),
  isHighlighted: z.boolean().optional(),
});

export const createSubjectSchema = z.object({
  code: z.string().trim().min(1).max(24),
  name: z.string().trim().min(1).max(140),
  semester: z.string().trim().min(1).max(60).optional(),
  gradePercent: z.number().int().min(0).max(100).optional(),
  credits: z.number().int().min(1).max(12).optional(),
  isFeatured: z.boolean().optional(),
});

export const updateSubjectSchema = z.object({
  id: idSchema,
  code: z.string().trim().min(1).max(24).optional(),
  name: z.string().trim().min(1).max(140).optional(),
  semester: z.string().trim().min(1).max(60).optional(),
  gradePercent: z.number().int().min(0).max(100).optional(),
  credits: z.number().int().min(1).max(12).optional(),
  isFeatured: z.boolean().optional(),
});

export const createAttendanceSchema = z.object({
  subjectId: idSchema,
  dateIso: z.string().regex(dateRegex),
  status: z.enum(['present', 'absent', 'excused']),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const createAssignmentSchema = z.object({
  subjectId: idSchema,
  title: z.string().trim().min(1).max(160),
  submissionType: z.string().trim().min(1).max(80).optional(),
  dueLabel: z.string().trim().min(1).max(40),
  dueAt: z.string().trim().min(1).max(40),
  status: z.enum(['pending', 'submitted', 'graded']).optional(),
  score: z.number().min(0).max(100).nullable().optional(),
});

export const updateAssignmentSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(160).optional(),
  submissionType: z.string().trim().min(1).max(80).optional(),
  dueLabel: z.string().trim().min(1).max(40).optional(),
  dueAt: z.string().trim().min(1).max(40).optional(),
  status: z.enum(['pending', 'submitted', 'graded']).optional(),
  score: z.number().min(0).max(100).nullable().optional(),
});

export const createNoteSchema = z.object({
  parentId: idSchema.nullable().optional(),
  title: z.string().trim().min(1).max(200),
  icon: z.string().trim().min(1).max(16).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  isFavorite: z.boolean().optional(),
  content: z.string().max(100000).optional(),
});

export const updateNoteSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  icon: z.string().trim().min(1).max(16).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  isFavorite: z.boolean().optional(),
  content: z.string().max(100000).optional(),
});

export const blockTypeSchema = z.enum([
  'paragraph',
  'heading_1',
  'heading_2',
  'heading_3',
  'bulleted_list',
  'numbered_list',
  'todo',
  'toggle',
  'quote',
  'callout',
  'code',
  'divider',
  'table',
  'media',
  'file',
  'database_view',
]);

export const richTextSegmentSchema = z.object({
  text: z.string().max(40000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  strike: z.boolean().optional(),
  code: z.boolean().optional(),
  highlight: z.boolean().optional(),
  href: z.string().trim().max(1000).optional(),
  pageLinkId: idSchema.optional(),
});

export const saveNoteBlocksSchema = z.object({
  noteId: idSchema,
  blocks: z
    .array(
      z.object({
        type: blockTypeSchema,
        indent: z.number().int().min(0).max(4).optional(),
        richText: z.array(richTextSegmentSchema).max(200),
        props: z.record(z.string().max(80), z.unknown()).optional(),
      })
    )
    .max(500),
});

export const pickAttachmentSchema = z.object({
  noteId: idSchema.nullable().optional(),
  filterMode: z.enum(['media', 'any']).default('any'),
});

export const workspaceViewSchema = z.enum(['table', 'board', 'list', 'calendar', 'gallery']);
export const workspacePropTypeSchema = z.enum([
  'text',
  'number',
  'select',
  'status',
  'date',
  'checkbox',
  'url',
]);

export const createWorkspaceDbSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(400).optional(),
  icon: z.string().trim().min(1).max(16).optional(),
  defaultView: workspaceViewSchema.optional(),
});

export const updateWorkspaceDbSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  icon: z.string().trim().min(1).max(16).optional(),
  defaultView: workspaceViewSchema.optional(),
});

export const addWorkspaceDbPropSchema = z.object({
  databaseId: idSchema,
  name: z.string().trim().min(1).max(60),
  propType: workspacePropTypeSchema,
  options: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
});

export const deleteWorkspaceDbPropSchema = z.object({
  databaseId: idSchema,
  propertyId: idSchema,
});

export const createWorkspaceDbRowSchema = z.object({
  databaseId: idSchema,
  title: z.string().trim().min(1).max(180),
  values: z.record(z.string().max(80), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()])).optional(),
  createLinkedNote: z.boolean().optional(),
});

export const updateWorkspaceDbRowSchema = z.object({
  databaseId: idSchema,
  rowId: idSchema,
  title: z.string().trim().min(1).max(180).optional(),
  values: z.record(z.string().max(80), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()])).optional(),
  linkedNoteId: idSchema.nullable().optional(),
});

export const deleteWorkspaceDbRowSchema = z.object({
  databaseId: idSchema,
  rowId: idSchema,
});

export const updateSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email().max(120).optional(),
  planLabel: z.string().trim().min(1).max(40).optional(),
  quickAddShortcut: z.string().trim().min(3).max(60).optional(),
  aiDailyFocusBrief: z.boolean().optional(),
  launchAtStartup: z.boolean().optional(),
  obsidianDarkModeLock: z.boolean().optional(),
  onboardingCompleted: z.boolean().optional(),
  geminiModel: z.string().trim().min(3).max(60).optional(),
  geminiApiKey: z.string().trim().max(256).nullable().optional(),
  elevenLabsApiKey: z.string().trim().max(256).nullable().optional(),
  elevenLabsEnabled: z.boolean().optional(),
  preferredVoiceEngine: z.enum(['elevenlabs', 'windows']).optional(),
  voiceFallbackEnabled: z.boolean().optional(),
  elevenLabsVoiceId: z.string().trim().min(2).max(120).optional(),
  elevenLabsModel: z.string().trim().min(3).max(80).optional(),
  voiceStability: z.number().min(0).max(1).optional(),
  voiceSimilarityBoost: z.number().min(0).max(1).optional(),
  voiceStyle: z.number().min(0).max(1).optional(),
  voiceSpeed: z.number().min(0.7).max(1.2).optional(),
  vadSensitivity: z.number().min(0.1).max(0.9).optional(),
  preferredMicDeviceId: z.string().max(240).optional(),
  liveVoiceRetentionDays: z.number().int().min(0).max(365).optional(),
  windowsVoiceName: z.string().trim().max(200).optional(),
  voiceAutoSpeak: z.boolean().optional(),
  weeklyStudyMinutes: z.number().int().min(0).max(10080).optional(),
  focusSessionMinutes: z.number().int().min(5).max(240).optional(),
  widgetEnabled: z.boolean().optional(),
  widgetAlwaysOnTop: z.boolean().optional(),
  widgetStartWithApp: z.boolean().optional(),
  widgetRememberPosition: z.boolean().optional(),
  widgetX: z.number().int().min(-10000).max(20000).nullable().optional(),
  widgetY: z.number().int().min(-10000).max(20000).nullable().optional(),
});

export const navRouteSchema = z.enum([
  'onboarding',
  'dashboard',
  'planner',
  'projects',
  'ai-assistant',
  'live-voice',
  'student-center',
  'notes',
  'profile',
]);

export const widgetSectionSchema = z.enum(['overview', 'tasks', 'add', 'event']);

export const sendAiMessageSchema = z.object({
  conversationId: idSchema,
  prompt: z.string().trim().min(1).max(4000),
  contextModules: z.array(contextModuleSchema).max(4),
});

export const sendVoiceMessageSchema = z.object({
  conversationId: idSchema,
  audioBase64: z.string().min(16).max(15_000_000),
  mimeType: z.enum(['audio/webm', 'audio/webm;codecs=opus', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg']),
  contextModules: z.array(contextModuleSchema).max(4),
});

export const synthesizeSpeechSchema = z.object({
  text: z.string().trim().min(1).max(2500),
  voiceIdOverride: z.string().trim().min(2).max(120).optional(),
});

export const testGeminiKeySchema = z.object({
  apiKey: z.string().trim().max(256).optional(),
  model: z.string().trim().min(3).max(60).optional(),
});

export const testElevenLabsKeySchema = z.object({
  apiKey: z.string().trim().max(256).optional(),
});

export const aiMemoryCategorySchema = z.enum([
  'preference',
  'habit',
  'goal',
  'study',
  'schedule',
  'context',
]);

export const createAiMemorySchema = z.object({
  category: aiMemoryCategorySchema.default('preference'),
  fact: z.string().trim().min(3).max(280),
});

export const liveVoiceAudioTurnSchema = z.object({
  sessionId: idSchema,
  turnId: z.number().int().positive(),
  audioBase64: z.string().min(16).max(15_000_000),
  mimeType: z.enum([
    'audio/webm',
    'audio/webm;codecs=opus',
    'audio/ogg',
    'audio/mp4',
    'audio/wav',
    'audio/mpeg',
  ]),
  isInterrupt: z.boolean().optional(),
});

export const liveVoiceTextTurnSchema = z.object({
  sessionId: idSchema,
  turnId: z.number().int().positive(),
  text: z.string().trim().min(1).max(2000),
});

export const liveVoiceConfirmActionSchema = z.object({
  sessionId: idSchema,
  turnId: z.number().int().positive(),
  approved: z.boolean(),
});

export const contextModulesListSchema = z.array(contextModuleSchema).max(4);
export const positiveIdSchema = idSchema;
export const dateIsoSchema = z.string().regex(dateRegex);
export const optionalTitleSchema = z.string().trim().min(1).max(120).optional();
export const notificationSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(500),
});
export const externalUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((u) => {
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, {
    message: 'Only HTTP/HTTPS URLs are permitted',
  });

const DANGEROUS_ATTACHMENT_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.wsf',
  '.wsh',
  '.scr',
  '.com',
  '.pif',
  '.lnk',
  '.reg',
  '.hta',
]);

/** Rejects Windows executables/script launchers from OS shell execution. */
export function isBlockedExecutableAttachment(fileName: string): boolean {
  return DANGEROUS_ATTACHMENT_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

/** Verifies in-window navigation targets strictly match the dev server or packaged index.html. */
export function isAllowedNavigationTarget(
  targetUrl: string,
  isDev: boolean,
  indexHtmlPath: string
): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (isDev) {
      return parsed.origin === 'http://localhost:5173';
    }
    if (parsed.protocol !== 'file:' || parsed.hostname) {
      return false;
    }
    const baseHref = parsed.href.split('?')[0].split('#')[0];
    const targetPath = path.resolve(fileURLToPath(baseHref)).toLowerCase();
    return targetPath === path.resolve(indexHtmlPath).toLowerCase();
  } catch {
    return false;
  }
}

/** Ensures sensitive IPC calls originate only from the trusted app renderer frame. */
export function isTrustedIpcSenderUrl(senderUrl: string | undefined): boolean {
  if (!senderUrl) return false;
  try {
    const parsed = new URL(senderUrl);
    if (parsed.origin === 'http://localhost:5173') {
      return true;
    }
    return parsed.protocol === 'file:' && !parsed.hostname && parsed.pathname.toLowerCase().endsWith('/dist/index.html');
  } catch {
    return false;
  }
}
