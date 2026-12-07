"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.externalUrlSchema = exports.notificationSchema = exports.optionalTitleSchema = exports.dateIsoSchema = exports.positiveIdSchema = exports.contextModulesListSchema = exports.liveVoiceConfirmActionSchema = exports.liveVoiceTextTurnSchema = exports.liveVoiceAudioTurnSchema = exports.createAiMemorySchema = exports.aiMemoryCategorySchema = exports.testElevenLabsKeySchema = exports.testGeminiKeySchema = exports.synthesizeSpeechSchema = exports.sendVoiceMessageSchema = exports.sendAiMessageSchema = exports.updateSettingsSchema = exports.deleteWorkspaceDbRowSchema = exports.updateWorkspaceDbRowSchema = exports.createWorkspaceDbRowSchema = exports.deleteWorkspaceDbPropSchema = exports.addWorkspaceDbPropSchema = exports.updateWorkspaceDbSchema = exports.createWorkspaceDbSchema = exports.workspacePropTypeSchema = exports.workspaceViewSchema = exports.pickAttachmentSchema = exports.saveNoteBlocksSchema = exports.richTextSegmentSchema = exports.blockTypeSchema = exports.updateNoteSchema = exports.createNoteSchema = exports.updateAssignmentSchema = exports.createAssignmentSchema = exports.createAttendanceSchema = exports.updateSubjectSchema = exports.createSubjectSchema = exports.updateEventSchema = exports.createEventSchema = exports.updateHabitSchema = exports.createHabitSchema = exports.updateGoalSchema = exports.createGoalSchema = exports.updateTaskSchema = exports.createTaskSchema = exports.updateProjectSchema = exports.createProjectSchema = void 0;
const zod_1 = require("zod");
const idSchema = zod_1.z.number().int().positive();
const timeRegex = /^\d{2}:\d{2}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const contextModuleSchema = zod_1.z.enum(['planner', 'projects', 'student-center', 'notes']);
exports.createProjectSchema = zod_1.z.object({
    category: zod_1.z.string().trim().min(1).max(60),
    title: zod_1.z.string().trim().min(1).max(120),
    description: zod_1.z.string().trim().max(500).default(''),
    progress: zod_1.z.number().int().min(0).max(100).optional(),
    isFeatured: zod_1.z.boolean().optional(),
});
exports.updateProjectSchema = zod_1.z.object({
    id: idSchema,
    category: zod_1.z.string().trim().min(1).max(60).optional(),
    title: zod_1.z.string().trim().min(1).max(120).optional(),
    description: zod_1.z.string().trim().max(500).optional(),
    progress: zod_1.z.number().int().min(0).max(100).optional(),
    isFeatured: zod_1.z.boolean().optional(),
});
exports.createTaskSchema = zod_1.z.object({
    projectId: idSchema.nullable().optional(),
    title: zod_1.z.string().trim().min(1).max(200),
    status: zod_1.z.enum(['todo', 'in_progress', 'done']).optional(),
    priority: zod_1.z.enum(['high_impact', 'normal', 'low']).optional(),
    tag: zod_1.z.string().trim().min(1).max(40).optional(),
    dueLabel: zod_1.z.string().trim().min(1).max(40).optional(),
    dueTime: zod_1.z.string().trim().max(16).nullable().optional(),
    inDailyFocus: zod_1.z.boolean().optional(),
});
exports.updateTaskSchema = zod_1.z.object({
    id: idSchema,
    projectId: idSchema.nullable().optional(),
    title: zod_1.z.string().trim().min(1).max(200).optional(),
    status: zod_1.z.enum(['todo', 'in_progress', 'done']).optional(),
    priority: zod_1.z.enum(['high_impact', 'normal', 'low']).optional(),
    tag: zod_1.z.string().trim().min(1).max(40).optional(),
    dueLabel: zod_1.z.string().trim().min(1).max(40).optional(),
    dueTime: zod_1.z.string().trim().max(16).nullable().optional(),
    inDailyFocus: zod_1.z.boolean().optional(),
});
exports.createGoalSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(1).max(160),
    quarter: zod_1.z.string().trim().min(1).max(20).optional(),
    progress: zod_1.z.number().int().min(0).max(100).optional(),
    targetValue: zod_1.z.number().positive().optional(),
    currentValue: zod_1.z.number().min(0).optional(),
});
exports.updateGoalSchema = zod_1.z.object({
    id: idSchema,
    title: zod_1.z.string().trim().min(1).max(160).optional(),
    quarter: zod_1.z.string().trim().min(1).max(20).optional(),
    progress: zod_1.z.number().int().min(0).max(100).optional(),
    targetValue: zod_1.z.number().positive().optional(),
    currentValue: zod_1.z.number().min(0).optional(),
});
exports.createHabitSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(1).max(140),
    streakDays: zod_1.z.number().int().min(0).optional(),
    weeklyTarget: zod_1.z.number().int().min(1).max(14).optional(),
    weeklyCompleted: zod_1.z.number().int().min(0).max(14).optional(),
});
exports.updateHabitSchema = zod_1.z.object({
    id: idSchema,
    title: zod_1.z.string().trim().min(1).max(140).optional(),
    streakDays: zod_1.z.number().int().min(0).optional(),
    weeklyTarget: zod_1.z.number().int().min(1).max(14).optional(),
    weeklyCompleted: zod_1.z.number().int().min(0).max(14).optional(),
    lastCompletedDate: zod_1.z.string().regex(dateRegex).nullable().optional(),
});
exports.createEventSchema = zod_1.z.object({
    category: zod_1.z.string().trim().min(1).max(60),
    title: zod_1.z.string().trim().min(1).max(160),
    description: zod_1.z.string().trim().max(1000).optional(),
    agenda: zod_1.z.array(zod_1.z.string().trim().min(1).max(200)).max(20).optional(),
    dateIso: zod_1.z.string().regex(dateRegex),
    startTime: zod_1.z.string().regex(timeRegex),
    endTime: zod_1.z.string().regex(timeRegex),
    meetingUrl: zod_1.z.string().trim().url().nullable().optional().or(zod_1.z.literal('')),
    isHighlighted: zod_1.z.boolean().optional(),
});
exports.updateEventSchema = zod_1.z.object({
    id: idSchema,
    category: zod_1.z.string().trim().min(1).max(60).optional(),
    title: zod_1.z.string().trim().min(1).max(160).optional(),
    description: zod_1.z.string().trim().max(1000).optional(),
    agenda: zod_1.z.array(zod_1.z.string().trim().min(1).max(200)).max(20).optional(),
    dateIso: zod_1.z.string().regex(dateRegex).optional(),
    startTime: zod_1.z.string().regex(timeRegex).optional(),
    endTime: zod_1.z.string().regex(timeRegex).optional(),
    meetingUrl: zod_1.z.string().trim().url().nullable().optional().or(zod_1.z.literal('')),
    isHighlighted: zod_1.z.boolean().optional(),
});
exports.createSubjectSchema = zod_1.z.object({
    code: zod_1.z.string().trim().min(1).max(24),
    name: zod_1.z.string().trim().min(1).max(140),
    semester: zod_1.z.string().trim().min(1).max(60).optional(),
    gradePercent: zod_1.z.number().int().min(0).max(100).optional(),
    credits: zod_1.z.number().int().min(1).max(12).optional(),
    isFeatured: zod_1.z.boolean().optional(),
});
exports.updateSubjectSchema = zod_1.z.object({
    id: idSchema,
    code: zod_1.z.string().trim().min(1).max(24).optional(),
    name: zod_1.z.string().trim().min(1).max(140).optional(),
    semester: zod_1.z.string().trim().min(1).max(60).optional(),
    gradePercent: zod_1.z.number().int().min(0).max(100).optional(),
    credits: zod_1.z.number().int().min(1).max(12).optional(),
    isFeatured: zod_1.z.boolean().optional(),
});
exports.createAttendanceSchema = zod_1.z.object({
    subjectId: idSchema,
    dateIso: zod_1.z.string().regex(dateRegex),
    status: zod_1.z.enum(['present', 'absent', 'excused']),
    notes: zod_1.z.string().trim().max(300).nullable().optional(),
});
exports.createAssignmentSchema = zod_1.z.object({
    subjectId: idSchema,
    title: zod_1.z.string().trim().min(1).max(160),
    submissionType: zod_1.z.string().trim().min(1).max(80).optional(),
    dueLabel: zod_1.z.string().trim().min(1).max(40),
    dueAt: zod_1.z.string().trim().min(1).max(40),
    status: zod_1.z.enum(['pending', 'submitted', 'graded']).optional(),
    score: zod_1.z.number().min(0).max(100).nullable().optional(),
});
exports.updateAssignmentSchema = zod_1.z.object({
    id: idSchema,
    title: zod_1.z.string().trim().min(1).max(160).optional(),
    submissionType: zod_1.z.string().trim().min(1).max(80).optional(),
    dueLabel: zod_1.z.string().trim().min(1).max(40).optional(),
    dueAt: zod_1.z.string().trim().min(1).max(40).optional(),
    status: zod_1.z.enum(['pending', 'submitted', 'graded']).optional(),
    score: zod_1.z.number().min(0).max(100).nullable().optional(),
});
exports.createNoteSchema = zod_1.z.object({
    parentId: idSchema.nullable().optional(),
    title: zod_1.z.string().trim().min(1).max(200),
    icon: zod_1.z.string().trim().min(1).max(16).optional(),
    category: zod_1.z.string().trim().min(1).max(60).optional(),
    tags: zod_1.z.array(zod_1.z.string().trim().min(1).max(32)).max(10).optional(),
    isFavorite: zod_1.z.boolean().optional(),
    content: zod_1.z.string().max(100000).optional(),
});
exports.updateNoteSchema = zod_1.z.object({
    id: idSchema,
    parentId: idSchema.nullable().optional(),
    title: zod_1.z.string().trim().min(1).max(200).optional(),
    icon: zod_1.z.string().trim().min(1).max(16).optional(),
    category: zod_1.z.string().trim().min(1).max(60).optional(),
    tags: zod_1.z.array(zod_1.z.string().trim().min(1).max(32)).max(10).optional(),
    isFavorite: zod_1.z.boolean().optional(),
    content: zod_1.z.string().max(100000).optional(),
});
exports.blockTypeSchema = zod_1.z.enum([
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
exports.richTextSegmentSchema = zod_1.z.object({
    text: zod_1.z.string().max(40000),
    bold: zod_1.z.boolean().optional(),
    italic: zod_1.z.boolean().optional(),
    underline: zod_1.z.boolean().optional(),
    strike: zod_1.z.boolean().optional(),
    code: zod_1.z.boolean().optional(),
    highlight: zod_1.z.boolean().optional(),
    href: zod_1.z.string().trim().max(1000).optional(),
    pageLinkId: idSchema.optional(),
});
exports.saveNoteBlocksSchema = zod_1.z.object({
    noteId: idSchema,
    blocks: zod_1.z
        .array(zod_1.z.object({
        type: exports.blockTypeSchema,
        indent: zod_1.z.number().int().min(0).max(4).optional(),
        richText: zod_1.z.array(exports.richTextSegmentSchema).max(200),
        props: zod_1.z.record(zod_1.z.unknown()).optional(),
    }))
        .max(500),
});
exports.pickAttachmentSchema = zod_1.z.object({
    noteId: idSchema.nullable().optional(),
    filterMode: zod_1.z.enum(['media', 'any']).default('any'),
});
exports.workspaceViewSchema = zod_1.z.enum(['table', 'board', 'list', 'calendar', 'gallery']);
exports.workspacePropTypeSchema = zod_1.z.enum([
    'text',
    'number',
    'select',
    'status',
    'date',
    'checkbox',
    'url',
]);
exports.createWorkspaceDbSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(1).max(120),
    description: zod_1.z.string().trim().max(400).optional(),
    icon: zod_1.z.string().trim().min(1).max(16).optional(),
    defaultView: exports.workspaceViewSchema.optional(),
});
exports.updateWorkspaceDbSchema = zod_1.z.object({
    id: idSchema,
    title: zod_1.z.string().trim().min(1).max(120).optional(),
    description: zod_1.z.string().trim().max(400).optional(),
    icon: zod_1.z.string().trim().min(1).max(16).optional(),
    defaultView: exports.workspaceViewSchema.optional(),
});
exports.addWorkspaceDbPropSchema = zod_1.z.object({
    databaseId: idSchema,
    name: zod_1.z.string().trim().min(1).max(60),
    propType: exports.workspacePropTypeSchema,
    options: zod_1.z.array(zod_1.z.string().trim().min(1).max(40)).max(25).optional(),
});
exports.deleteWorkspaceDbPropSchema = zod_1.z.object({
    databaseId: idSchema,
    propertyId: idSchema,
});
exports.createWorkspaceDbRowSchema = zod_1.z.object({
    databaseId: idSchema,
    title: zod_1.z.string().trim().min(1).max(180),
    values: zod_1.z.record(zod_1.z.union([zod_1.z.string(), zod_1.z.number(), zod_1.z.boolean(), zod_1.z.null()])).optional(),
    createLinkedNote: zod_1.z.boolean().optional(),
});
exports.updateWorkspaceDbRowSchema = zod_1.z.object({
    databaseId: idSchema,
    rowId: idSchema,
    title: zod_1.z.string().trim().min(1).max(180).optional(),
    values: zod_1.z.record(zod_1.z.union([zod_1.z.string(), zod_1.z.number(), zod_1.z.boolean(), zod_1.z.null()])).optional(),
    linkedNoteId: idSchema.nullable().optional(),
});
exports.deleteWorkspaceDbRowSchema = zod_1.z.object({
    databaseId: idSchema,
    rowId: idSchema,
});
exports.updateSettingsSchema = zod_1.z.object({
    displayName: zod_1.z.string().trim().min(1).max(80).optional(),
    email: zod_1.z.string().trim().email().max(120).optional(),
    planLabel: zod_1.z.string().trim().min(1).max(40).optional(),
    quickAddShortcut: zod_1.z.string().trim().min(3).max(60).optional(),
    aiDailyFocusBrief: zod_1.z.boolean().optional(),
    launchAtStartup: zod_1.z.boolean().optional(),
    obsidianDarkModeLock: zod_1.z.boolean().optional(),
    onboardingCompleted: zod_1.z.boolean().optional(),
    geminiModel: zod_1.z.string().trim().min(3).max(60).optional(),
    geminiApiKey: zod_1.z.string().trim().max(256).nullable().optional(),
    elevenLabsApiKey: zod_1.z.string().trim().max(256).nullable().optional(),
    elevenLabsEnabled: zod_1.z.boolean().optional(),
    preferredVoiceEngine: zod_1.z.enum(['elevenlabs', 'windows']).optional(),
    voiceFallbackEnabled: zod_1.z.boolean().optional(),
    elevenLabsVoiceId: zod_1.z.string().trim().min(2).max(120).optional(),
    elevenLabsModel: zod_1.z.string().trim().min(3).max(80).optional(),
    voiceStability: zod_1.z.number().min(0).max(1).optional(),
    voiceSimilarityBoost: zod_1.z.number().min(0).max(1).optional(),
    voiceStyle: zod_1.z.number().min(0).max(1).optional(),
    voiceSpeed: zod_1.z.number().min(0.7).max(1.2).optional(),
    vadSensitivity: zod_1.z.number().min(0.1).max(0.9).optional(),
    preferredMicDeviceId: zod_1.z.string().max(240).optional(),
    liveVoiceRetentionDays: zod_1.z.number().int().min(0).max(365).optional(),
    windowsVoiceName: zod_1.z.string().trim().max(200).optional(),
    voiceAutoSpeak: zod_1.z.boolean().optional(),
    weeklyStudyMinutes: zod_1.z.number().int().min(0).max(10080).optional(),
    focusSessionMinutes: zod_1.z.number().int().min(5).max(240).optional(),
});
exports.sendAiMessageSchema = zod_1.z.object({
    conversationId: idSchema,
    prompt: zod_1.z.string().trim().min(1).max(4000),
    contextModules: zod_1.z.array(contextModuleSchema).max(4),
});
exports.sendVoiceMessageSchema = zod_1.z.object({
    conversationId: idSchema,
    audioBase64: zod_1.z.string().min(16).max(15_000_000),
    mimeType: zod_1.z.enum(['audio/webm', 'audio/webm;codecs=opus', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg']),
    contextModules: zod_1.z.array(contextModuleSchema).max(4),
});
exports.synthesizeSpeechSchema = zod_1.z.object({
    text: zod_1.z.string().trim().min(1).max(2500),
    voiceIdOverride: zod_1.z.string().trim().min(2).max(120).optional(),
});
exports.testGeminiKeySchema = zod_1.z.object({
    apiKey: zod_1.z.string().trim().max(256).optional(),
    model: zod_1.z.string().trim().min(3).max(60).optional(),
});
exports.testElevenLabsKeySchema = zod_1.z.object({
    apiKey: zod_1.z.string().trim().max(256).optional(),
});
exports.aiMemoryCategorySchema = zod_1.z.enum([
    'preference',
    'habit',
    'goal',
    'study',
    'schedule',
    'context',
]);
exports.createAiMemorySchema = zod_1.z.object({
    category: exports.aiMemoryCategorySchema.default('preference'),
    fact: zod_1.z.string().trim().min(3).max(280),
});
exports.liveVoiceAudioTurnSchema = zod_1.z.object({
    sessionId: idSchema,
    turnId: zod_1.z.number().int().positive(),
    audioBase64: zod_1.z.string().min(16).max(15_000_000),
    mimeType: zod_1.z.enum([
        'audio/webm',
        'audio/webm;codecs=opus',
        'audio/ogg',
        'audio/mp4',
        'audio/wav',
        'audio/mpeg',
    ]),
    isInterrupt: zod_1.z.boolean().optional(),
});
exports.liveVoiceTextTurnSchema = zod_1.z.object({
    sessionId: idSchema,
    turnId: zod_1.z.number().int().positive(),
    text: zod_1.z.string().trim().min(1).max(2000),
});
exports.liveVoiceConfirmActionSchema = zod_1.z.object({
    sessionId: idSchema,
    turnId: zod_1.z.number().int().positive(),
    approved: zod_1.z.boolean(),
});
exports.contextModulesListSchema = zod_1.z.array(contextModuleSchema).max(4);
exports.positiveIdSchema = idSchema;
exports.dateIsoSchema = zod_1.z.string().regex(dateRegex);
exports.optionalTitleSchema = zod_1.z.string().trim().min(1).max(120).optional();
exports.notificationSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(1).max(120),
    body: zod_1.z.string().trim().min(1).max(500),
});
exports.externalUrlSchema = zod_1.z
    .string()
    .trim()
    .url()
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'Only HTTP/HTTPS URLs are permitted',
});
