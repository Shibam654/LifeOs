"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLiveVoiceSessionDto = getLiveVoiceSessionDto;
exports.listLiveVoiceSessions = listLiveVoiceSessions;
exports.startLiveVoiceSession = startLiveVoiceSession;
exports.pauseLiveVoiceSession = pauseLiveVoiceSession;
exports.resumeLiveVoiceSession = resumeLiveVoiceSession;
exports.deleteLiveVoiceSession = deleteLiveVoiceSession;
exports.endLiveVoiceSession = endLiveVoiceSession;
exports.cancelLiveVoiceTurn = cancelLiveVoiceTurn;
exports.confirmLiveVoiceAction = confirmLiveVoiceAction;
exports.runLiveVoiceTurn = runLiveVoiceTurn;
const genai_1 = require("@google/genai");
const drizzle_orm_1 = require("drizzle-orm");
const zod_1 = require("zod");
const client_1 = require("../database/client");
const schema_1 = require("../database/schema");
const elevenLabsService_1 = require("./elevenLabsService");
const geminiService_1 = require("./geminiService");
const settingsService_1 = require("./settingsService");
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const activeTurns = new Map();
const ephemeralTurnsBySession = new Map();
const pendingActionByTurn = new Map();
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
function mapTurnRow(row) {
    return {
        id: row.id,
        sessionId: row.sessionId,
        role: row.role,
        content: row.content,
        interrupted: row.interrupted,
        voiceEngine: row.voiceEngine,
        firstResponseMs: row.firstResponseMs,
        firstAudioMs: row.firstAudioMs,
        pendingAction: safeJsonParse(row.pendingActionJson, null),
        createdAt: row.createdAt,
    };
}
function getLiveVoiceSessionDto(sessionId) {
    const db = (0, client_1.getDb)();
    const row = db
        .select()
        .from(schema_1.liveVoiceSessions)
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
        .get();
    if (!row) {
        throw new Error('Live Voice session not found.');
    }
    const dbTurns = db
        .select()
        .from(schema_1.liveVoiceTurns)
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceTurns.sessionId, sessionId))
        .orderBy((0, drizzle_orm_1.asc)(schema_1.liveVoiceTurns.id))
        .all()
        .map(mapTurnRow);
    const turns = dbTurns.length > 0 ? dbTurns : ephemeralTurnsBySession.get(sessionId) ?? [];
    return {
        id: row.id,
        title: row.title,
        summary: row.summary,
        status: row.status,
        startedAt: row.startedAt,
        endedAt: row.endedAt,
        updatedAt: row.updatedAt,
        turns,
    };
}
function listLiveVoiceSessions() {
    const db = (0, client_1.getDb)();
    const settings = (0, settingsService_1.getSettings)();
    if (settings.liveVoiceRetentionDays > 0) {
        const cutoff = new Date(Date.now() - settings.liveVoiceRetentionDays * 24 * 60 * 60 * 1000).toISOString();
        try {
            db.delete(schema_1.liveVoiceSessions)
                .where((0, drizzle_orm_1.lt)(schema_1.liveVoiceSessions.updatedAt, cutoff))
                .run();
        }
        catch {
            // Ignore cleanup failures
        }
    }
    const rows = db
        .select()
        .from(schema_1.liveVoiceSessions)
        .orderBy((0, drizzle_orm_1.desc)(schema_1.liveVoiceSessions.updatedAt))
        .limit(25)
        .all();
    return rows.map((r) => getLiveVoiceSessionDto(r.id));
}
function startLiveVoiceSession(title) {
    const db = (0, client_1.getDb)();
    const nowIso = new Date().toISOString();
    const row = db
        .insert(schema_1.liveVoiceSessions)
        .values({
        title: title?.trim() || 'Live Voice Session',
        summary: '',
        status: 'active',
        startedAt: nowIso,
        endedAt: null,
        updatedAt: nowIso,
    })
        .returning()
        .get();
    ephemeralTurnsBySession.set(row.id, []);
    return getLiveVoiceSessionDto(row.id);
}
function pauseLiveVoiceSession(sessionId) {
    cancelLiveVoiceTurn();
    const db = (0, client_1.getDb)();
    db.update(schema_1.liveVoiceSessions)
        .set({ status: 'paused', updatedAt: new Date().toISOString() })
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
        .run();
    return getLiveVoiceSessionDto(sessionId);
}
function resumeLiveVoiceSession(sessionId) {
    const db = (0, client_1.getDb)();
    db.update(schema_1.liveVoiceSessions)
        .set({ status: 'active', updatedAt: new Date().toISOString() })
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
        .run();
    return getLiveVoiceSessionDto(sessionId);
}
function deleteLiveVoiceSession(sessionId) {
    cancelLiveVoiceTurn();
    ephemeralTurnsBySession.delete(sessionId);
    const db = (0, client_1.getDb)();
    db.delete(schema_1.liveVoiceSessions).where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId)).run();
}
async function endLiveVoiceSession(sessionId) {
    cancelLiveVoiceTurn();
    const db = (0, client_1.getDb)();
    const session = getLiveVoiceSessionDto(sessionId);
    const nowIso = new Date().toISOString();
    let compactSummary = session.summary;
    const settings = (0, settingsService_1.getSettings)();
    const apiKey = (0, settingsService_1.getGeminiApiKey)();
    if (!compactSummary &&
        session.turns.length >= 2 &&
        apiKey &&
        settings.liveVoiceRetentionDays > 0) {
        try {
            const ai = new genai_1.GoogleGenAI({ apiKey });
            const transcriptText = session.turns
                .slice(-16)
                .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.content}`)
                .join('\n');
            const res = await ai.models.generateContent({
                model: settings.geminiModel || FALLBACK_GEMINI_MODEL,
                contents: `Summarize this live voice conversation and extract up to 3 durable user preferences/routines if clearly mentioned.\n\n${transcriptText}`,
                config: {
                    temperature: 0.3,
                    systemInstruction: 'Respond strictly as JSON: {"title":"Short 3-6 word topic title","summary":"1-2 crisp sentences summarizing what was discussed or decided.","memories":[{"category":"preference|habit|goal|study|schedule|context","fact":"Concise durable user fact"}]}',
                },
            });
            const raw = res.text?.trim() ?? '';
            const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
            const parsed = JSON.parse(fenced ? fenced[1] : raw);
            if (parsed.summary)
                compactSummary = parsed.summary.trim().slice(0, 400);
            if (parsed.title && session.title === 'Live Voice Session') {
                db.update(schema_1.liveVoiceSessions)
                    .set({ title: parsed.title.trim().slice(0, 64) })
                    .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
                    .run();
            }
            if (Array.isArray(parsed.memories) && parsed.memories.length > 0) {
                (0, geminiService_1.saveLearnedMemories)(parsed.memories, 'voice');
            }
        }
        catch {
            const firstUser = session.turns.find((t) => t.role === 'user');
            compactSummary = firstUser
                ? `${session.turns.length} turns · Started with "${firstUser.content.slice(0, 80)}"`
                : `${session.turns.length} turns`;
        }
    }
    else if (!compactSummary && session.turns.length > 0) {
        const firstUser = session.turns.find((t) => t.role === 'user');
        compactSummary = firstUser
            ? `${session.turns.length} turns · "${firstUser.content.slice(0, 80)}"`
            : `${session.turns.length} turns`;
    }
    // If privacy retention is 0, strip turns on session end
    if (settings.liveVoiceRetentionDays === 0) {
        db.delete(schema_1.liveVoiceTurns).where((0, drizzle_orm_1.eq)(schema_1.liveVoiceTurns.sessionId, sessionId)).run();
        ephemeralTurnsBySession.delete(sessionId);
        compactSummary = 'Ephemeral session (transcript retention disabled)';
    }
    db.update(schema_1.liveVoiceSessions)
        .set({
        status: 'ended',
        summary: compactSummary,
        endedAt: nowIso,
        updatedAt: nowIso,
    })
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
        .run();
    return getLiveVoiceSessionDto(sessionId);
}
function cancelLiveVoiceTurn(turnId) {
    if (typeof turnId === 'number') {
        const state = activeTurns.get(turnId);
        if (state) {
            state.cancelled = true;
            state.abortController.abort();
            activeTurns.delete(turnId);
        }
        return;
    }
    for (const [id, state] of activeTurns.entries()) {
        state.cancelled = true;
        state.abortController.abort();
        activeTurns.delete(id);
    }
}
const LIVE_VOICE_TOOLS = [
    {
        name: 'get_today_schedule',
        description: 'Read upcoming and today Planner calendar events with IDs and times.',
        parametersJsonSchema: { type: 'object', properties: {} },
    },
    {
        name: 'get_pending_tasks',
        description: 'Read incomplete tasks, priorities, due labels, and daily focus flags.',
        parametersJsonSchema: { type: 'object', properties: {} },
    },
    {
        name: 'get_habits_and_goals',
        description: 'Read active habits (streaks, weekly progress) and Q-goals.',
        parametersJsonSchema: { type: 'object', properties: {} },
    },
    {
        name: 'get_student_overview',
        description: 'Read courses, grades, and pending academic assignments.',
        parametersJsonSchema: { type: 'object', properties: {} },
    },
    {
        name: 'get_recent_notes',
        description: 'Read recent notes titles, categories, and excerpts.',
        parametersJsonSchema: { type: 'object', properties: {} },
    },
    {
        name: 'create_task',
        description: 'Create a new task in LifeOS Projects & Tasks.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                title: { type: 'string' },
                tag: { type: 'string' },
                priority: { type: 'string', enum: ['high_impact', 'normal', 'low'] },
                dueLabel: { type: 'string' },
                dueTime: { type: 'string' },
                inDailyFocus: { type: 'boolean' },
            },
            required: ['title'],
        },
    },
    {
        name: 'create_event',
        description: 'Schedule a new time block on the LifeOS Planner.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                title: { type: 'string' },
                category: { type: 'string' },
                dateIso: { type: 'string', description: 'YYYY-MM-DD' },
                startTime: { type: 'string', description: 'HH:MM 24h' },
                endTime: { type: 'string', description: 'HH:MM 24h' },
                description: { type: 'string' },
            },
            required: ['title', 'dateIso', 'startTime', 'endTime'],
        },
    },
    {
        name: 'log_habit',
        description: 'Log completion today for an existing habit by habitId.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                habitId: { type: 'number' },
            },
            required: ['habitId'],
        },
    },
    {
        name: 'request_delete_event',
        description: 'Request user confirmation before deleting a Planner event. Never delete directly without confirmation.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                eventId: { type: 'number' },
            },
            required: ['eventId'],
        },
    },
    {
        name: 'request_delete_task',
        description: 'Request user confirmation before deleting a task. Never delete directly without confirmation.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                taskId: { type: 'number' },
            },
            required: ['taskId'],
        },
    },
    {
        name: 'request_reschedule_event',
        description: 'Request user confirmation before moving or editing an existing Planner event.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                eventId: { type: 'number' },
                dateIso: { type: 'string' },
                startTime: { type: 'string' },
                endTime: { type: 'string' },
                title: { type: 'string' },
            },
            required: ['eventId'],
        },
    },
    {
        name: 'confirm_pending_action',
        description: 'Execute or cancel the pending consequential action after the user verbally says yes or no.',
        parametersJsonSchema: {
            type: 'object',
            properties: {
                approved: { type: 'boolean' },
            },
            required: ['approved'],
        },
    },
];
function executeAuthorizedLiveTool(name, args, turnId) {
    const db = (0, client_1.getDb)();
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    if (name === 'get_today_schedule') {
        const all = db.select().from(schema_1.events).orderBy((0, drizzle_orm_1.asc)(schema_1.events.dateIso), (0, drizzle_orm_1.asc)(schema_1.events.startTime)).all();
        return {
            mutated: false,
            result: {
                todayIso,
                events: all.slice(0, 15).map((e) => ({
                    id: e.id,
                    title: e.title,
                    category: e.category,
                    dateIso: e.dateIso,
                    startTime: e.startTime,
                    endTime: e.endTime,
                })),
            },
        };
    }
    if (name === 'get_pending_tasks') {
        const pending = db.select().from(schema_1.tasks).all().filter((t) => t.status !== 'done');
        return {
            mutated: false,
            result: {
                count: pending.length,
                tasks: pending.slice(0, 15).map((t) => ({
                    id: t.id,
                    title: t.title,
                    status: t.status,
                    priority: t.priority,
                    tag: t.tag,
                    dueLabel: t.dueLabel,
                    dueTime: t.dueTime,
                })),
            },
        };
    }
    if (name === 'get_habits_and_goals') {
        return {
            mutated: false,
            result: {
                habits: db.select().from(schema_1.habits).all(),
                goals: db.select().from(schema_1.goals).all(),
            },
        };
    }
    if (name === 'get_student_overview') {
        return {
            mutated: false,
            result: {
                subjects: db.select().from(schema_1.subjects).all(),
                assignments: db.select().from(schema_1.assignments).all(),
                projects: db.select().from(schema_1.projects).all(),
            },
        };
    }
    if (name === 'get_recent_notes') {
        const recent = db.select().from(schema_1.notes).orderBy((0, drizzle_orm_1.desc)(schema_1.notes.updatedAt)).limit(6).all();
        return {
            mutated: false,
            result: recent.map((n) => ({
                id: n.id,
                title: n.title,
                category: n.category,
                excerpt: n.content.slice(0, 200),
            })),
        };
    }
    if (name === 'create_task') {
        const parsed = zod_1.z
            .object({
            title: zod_1.z.string().trim().min(1).max(180),
            tag: zod_1.z.string().trim().max(60).optional(),
            priority: zod_1.z.enum(['high_impact', 'normal', 'low']).optional(),
            dueLabel: zod_1.z.string().trim().max(60).optional(),
            dueTime: zod_1.z.string().trim().max(20).optional(),
            inDailyFocus: zod_1.z.boolean().optional(),
        })
            .safeParse(args);
        if (!parsed.success)
            return { mutated: false, result: { error: 'Invalid task input' } };
        const row = db
            .insert(schema_1.tasks)
            .values({
            projectId: null,
            title: parsed.data.title,
            status: 'todo',
            priority: parsed.data.priority ?? 'normal',
            tag: parsed.data.tag ?? 'General',
            dueLabel: parsed.data.dueLabel ?? 'Today',
            dueTime: parsed.data.dueTime ?? null,
            inDailyFocus: parsed.data.inDailyFocus ?? true,
            completedAt: null,
            createdAt: nowIso,
        })
            .returning()
            .get();
        return { mutated: true, result: { createdTask: row } };
    }
    if (name === 'create_event') {
        const parsed = zod_1.z
            .object({
            title: zod_1.z.string().trim().min(1).max(160),
            category: zod_1.z.string().trim().max(60).optional(),
            dateIso: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            startTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/),
            endTime: zod_1.z.string().regex(/^\d{2}:\d{2}$/),
            description: zod_1.z.string().max(500).optional(),
        })
            .safeParse(args);
        if (!parsed.success)
            return { mutated: false, result: { error: 'Invalid event input' } };
        const row = db
            .insert(schema_1.events)
            .values({
            category: parsed.data.category ?? 'Deep Work',
            title: parsed.data.title,
            description: parsed.data.description ?? '',
            agendaJson: '[]',
            dateIso: parsed.data.dateIso,
            startTime: parsed.data.startTime,
            endTime: parsed.data.endTime,
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        })
            .returning()
            .get();
        return { mutated: true, result: { createdEvent: row } };
    }
    if (name === 'log_habit') {
        const id = Number(args.habitId);
        const existing = db.select().from(schema_1.habits).where((0, drizzle_orm_1.eq)(schema_1.habits.id, id)).get();
        if (!existing)
            return { mutated: false, result: { error: 'Habit not found' } };
        const already = existing.lastCompletedDate === todayIso;
        const updated = db
            .update(schema_1.habits)
            .set({
            streakDays: already ? existing.streakDays : existing.streakDays + 1,
            weeklyCompleted: already
                ? existing.weeklyCompleted
                : Math.min(existing.weeklyTarget, existing.weeklyCompleted + 1),
            lastCompletedDate: todayIso,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.habits.id, id))
            .returning()
            .get();
        return { mutated: true, result: { loggedHabit: updated } };
    }
    if (name === 'request_delete_event') {
        const id = Number(args.eventId);
        const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, id)).get();
        if (!existing)
            return { mutated: false, result: { error: 'Event not found' } };
        const pending = {
            turnId,
            actionType: 'delete_event',
            targetId: id,
            summary: `Delete event "${existing.title}" (${existing.dateIso} ${existing.startTime})`,
            params: { eventId: id },
        };
        pendingActionByTurn.set(turnId, pending);
        return {
            mutated: false,
            pendingAction: pending,
            result: { confirmationRequired: true, summary: pending.summary },
        };
    }
    if (name === 'request_delete_task') {
        const id = Number(args.taskId);
        const existing = db.select().from(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, id)).get();
        if (!existing)
            return { mutated: false, result: { error: 'Task not found' } };
        const pending = {
            turnId,
            actionType: 'delete_task',
            targetId: id,
            summary: `Delete task "${existing.title}"`,
            params: { taskId: id },
        };
        pendingActionByTurn.set(turnId, pending);
        return {
            mutated: false,
            pendingAction: pending,
            result: { confirmationRequired: true, summary: pending.summary },
        };
    }
    if (name === 'request_reschedule_event') {
        const id = Number(args.eventId);
        const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, id)).get();
        if (!existing)
            return { mutated: false, result: { error: 'Event not found' } };
        const nextDate = typeof args.dateIso === 'string' ? args.dateIso : existing.dateIso;
        const nextStart = typeof args.startTime === 'string' ? args.startTime : existing.startTime;
        const nextEnd = typeof args.endTime === 'string' ? args.endTime : existing.endTime;
        const nextTitle = typeof args.title === 'string' ? args.title : existing.title;
        const pending = {
            turnId,
            actionType: 'update_event',
            targetId: id,
            summary: `Reschedule "${nextTitle}" to ${nextDate} ${nextStart}-${nextEnd}`,
            params: { eventId: id, dateIso: nextDate, startTime: nextStart, endTime: nextEnd, title: nextTitle },
        };
        pendingActionByTurn.set(turnId, pending);
        return {
            mutated: false,
            pendingAction: pending,
            result: { confirmationRequired: true, summary: pending.summary },
        };
    }
    if (name === 'confirm_pending_action') {
        const entries = Array.from(pendingActionByTurn.entries());
        const latest = entries[entries.length - 1];
        if (!latest) {
            return { mutated: false, result: { error: 'No pending action awaiting confirmation.' } };
        }
        const [pendingTurnId, pending] = latest;
        pendingActionByTurn.delete(pendingTurnId);
        const res = applyPendingActionToDb(pending, Boolean(args.approved));
        return { mutated: res.applied, result: res };
    }
    return { mutated: false, result: { error: `Unknown tool ${name}` } };
}
function applyPendingActionToDb(pending, approved) {
    if (!approved) {
        return { applied: false, summary: `Cancelled: ${pending.summary}` };
    }
    const db = (0, client_1.getDb)();
    if (pending.actionType === 'delete_event') {
        db.delete(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, pending.targetId)).run();
    }
    else if (pending.actionType === 'delete_task') {
        db.delete(schema_1.tasks).where((0, drizzle_orm_1.eq)(schema_1.tasks.id, pending.targetId)).run();
    }
    else if (pending.actionType === 'update_event') {
        const existing = db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, pending.targetId)).get();
        if (existing) {
            db.update(schema_1.events)
                .set({
                title: String(pending.params.title ?? existing.title),
                dateIso: String(pending.params.dateIso ?? existing.dateIso),
                startTime: String(pending.params.startTime ?? existing.startTime),
                endTime: String(pending.params.endTime ?? existing.endTime),
            })
                .where((0, drizzle_orm_1.eq)(schema_1.events.id, pending.targetId))
                .run();
        }
    }
    return { applied: true, summary: `Completed: ${pending.summary}` };
}
function confirmLiveVoiceAction(sessionId, turnId, approved) {
    const pending = pendingActionByTurn.get(turnId);
    if (!pending) {
        throw new Error('No pending confirmation found for this turn.');
    }
    pendingActionByTurn.delete(turnId);
    applyPendingActionToDb(pending, approved);
    return getLiveVoiceSessionDto(sessionId);
}
function buildLiveVoiceSystemPrompt(firstName, expectAudioTranscript) {
    const memoryText = (0, geminiService_1.buildLearnedMemorySnapshot)();
    const todayIso = new Date().toISOString().slice(0, 10);
    const transcriptRule = expectAudioTranscript
        ? `AUDIO TURN FORMAT RULE:
- Start line 1 strictly with: USER_TRANSCRIPT: <exact words ${firstName} spoke>
- Put a single newline, then immediately speak your natural reply from line 2 onward (no prefixes like "Assistant:").`
        : `TEXT TURN FORMAT RULE:
- Reply directly in natural spoken conversational English.`;
    return `You are ${firstName}'s real-time Live Voice personal companion inside LifeOS (today is ${todayIso}).

PERSONALITY & SPOKEN BEHAVIOUR:
- Warm, intelligent, calm, emotionally aware, curious, approachable, lightly humorous when appropriate.
- Talk like a genuine human personal assistant having a live spoken conversation — never like a corporate chatbot or news presenter.
- Keep responses naturally concise (usually 1 to 3 spoken sentences) unless ${firstName} asks for deeper detail.
- Avoid unnecessary introductions, repeating ${firstName}'s question, rigid templates, or excessive explanations.
- Use natural spoken acknowledgements ("Yeah", "Right", "I see", "Hmm") only when contextually fitting — never insert random filler words, fake laughter, or artificial breathing sounds.
- Recognise emotion (stress, frustration, excitement, uncertainty) and match tone empathetically.
- Never use generic AI phrases ("Certainly!", "As an AI", "Great question!"), and NEVER output markdown asterisks (*), bullet lists, hashtags, or code formatting.
- NEVER invent memories or workspace facts. Always call your authorized LifeOS tools to look up schedules, tasks, habits, notes, or academic deadlines before answering specifics.
- For deleting records or moving existing events, call the request_* confirmation tool and ask ${firstName} to confirm rather than deleting silently.

${transcriptRule}

${memoryText ? memoryText : ''}`;
}
function splitSpeakablePhrase(buffer) {
    const trimmedStart = buffer.replace(/^\s+/, '');
    if (!trimmedStart)
        return { flush: null, rest: '' };
    // Prefer full sentence boundary (. ! ? followed by space or end)
    const sentenceMatch = trimmedStart.match(/^([\s\S]+?[.!?])(?:\s+([\s\S]*))?$/);
    if (sentenceMatch && sentenceMatch[1].trim().length >= 8) {
        return {
            flush: sentenceMatch[1].trim(),
            rest: sentenceMatch[2] ?? '',
        };
    }
    // Soft clause boundary (, ; :) for lower time-to-first-audio when buffer exceeds 58 chars
    if (trimmedStart.length >= 58) {
        const clauseMatch = trimmedStart.match(/^(.{36,}?[,;:])\s+([\s\S]*)$/);
        if (clauseMatch) {
            return {
                flush: clauseMatch[1].trim(),
                rest: clauseMatch[2] ?? '',
            };
        }
    }
    // Hard word-boundary cap for ultra-long run-on phrases
    if (trimmedStart.length >= 165) {
        const cutIdx = trimmedStart.lastIndexOf(' ', 155);
        if (cutIdx > 40) {
            return {
                flush: trimmedStart.slice(0, cutIdx).trim(),
                rest: trimmedStart.slice(cutIdx + 1),
            };
        }
    }
    return { flush: null, rest: trimmedStart };
}
function cleanForSpeech(text) {
    return text
        .replace(/[*_`#>]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function recordTurn(sessionId, turn) {
    const settings = (0, settingsService_1.getSettings)();
    if (settings.liveVoiceRetentionDays === 0) {
        const list = ephemeralTurnsBySession.get(sessionId) ?? [];
        const ephemeral = {
            id: Date.now() + list.length,
            sessionId,
            ...turn,
        };
        list.push(ephemeral);
        ephemeralTurnsBySession.set(sessionId, list);
        return ephemeral;
    }
    const db = (0, client_1.getDb)();
    const inserted = db
        .insert(schema_1.liveVoiceTurns)
        .values({
        sessionId,
        role: turn.role,
        content: turn.content,
        interrupted: turn.interrupted,
        voiceEngine: turn.voiceEngine,
        firstResponseMs: turn.firstResponseMs,
        firstAudioMs: turn.firstAudioMs,
        pendingActionJson: turn.pendingAction ? JSON.stringify(turn.pendingAction) : null,
        createdAt: turn.createdAt,
    })
        .returning()
        .get();
    db.update(schema_1.liveVoiceSessions)
        .set({ updatedAt: new Date().toISOString() })
        .where((0, drizzle_orm_1.eq)(schema_1.liveVoiceSessions.id, sessionId))
        .run();
    return mapTurnRow(inserted);
}
async function runLiveVoiceTurn(options) {
    const { sessionId, turnId, emitter, audioInput, textInput } = options;
    const apiKey = (0, settingsService_1.getGeminiApiKey)();
    if (!apiKey) {
        throw new Error('Gemini API key is not configured. Open Profile & Settings to add it.');
    }
    // Cancel any earlier in-flight turn immediately so stale chunks cannot play
    cancelLiveVoiceTurn();
    const abortController = new AbortController();
    const turnState = {
        sessionId,
        turnId,
        abortController,
        cancelled: false,
    };
    activeTurns.set(turnId, turnState);
    const turnStartMs = Date.now();
    const settings = (0, settingsService_1.getSettings)();
    const firstName = (settings.displayName || 'Christian').split(' ')[0] || 'there';
    const sessionDto = getLiveVoiceSessionDto(sessionId);
    const historyContents = sessionDto.turns.slice(-12).map((t) => ({
        role: t.role === 'user' ? 'user' : 'model',
        parts: [{ text: t.content }],
    }));
    const currentParts = audioInput
        ? [
            {
                inlineData: {
                    data: audioInput.base64,
                    mimeType: audioInput.mimeType.split(';')[0] || 'audio/webm',
                },
            },
            { text: 'Respond naturally to what was just spoken.' },
        ]
        : [{ text: textInput ?? '' }];
    const contents = [...historyContents, { role: 'user', parts: currentParts }];
    const ai = new genai_1.GoogleGenAI({ apiKey });
    let modelName = settings.geminiModel || FALLBACK_GEMINI_MODEL;
    const systemInstruction = buildLiveVoiceSystemPrompt(firstName, Boolean(audioInput));
    emitter.sendStatus({
        sessionId,
        turnId,
        state: 'processing',
        engine: (0, elevenLabsService_1.getElevenLabsConfigStatus)().preferredEngine,
    });
    let userTranscript = textInput?.trim() ?? '';
    let assistantFullText = '';
    let firstResponseMs = null;
    let firstAudioMs = null;
    let mutatedWorkspace = false;
    let pendingAction;
    const elevenStatus = (0, elevenLabsService_1.getElevenLabsConfigStatus)();
    let activeVoiceEngine = elevenStatus.enabled && elevenStatus.preferredEngine === 'elevenlabs' && elevenStatus.hasKey
        ? 'elevenlabs'
        : 'windows';
    let fallbackNotified = false;
    if (activeVoiceEngine === 'windows' && elevenStatus.preferredEngine === 'elevenlabs') {
        emitter.sendStatus({
            sessionId,
            turnId,
            state: 'processing',
            engine: 'windows',
            fallbackActive: true,
            canRetryElevenLabs: true,
            message: !elevenStatus.enabled
                ? 'ElevenLabs disabled in settings — using Windows Voice.'
                : 'ElevenLabs API key missing — using Windows Voice.',
        });
    }
    let sentenceIndex = 0;
    let ttsChain = Promise.resolve();
    const enqueueSpeechPhrase = (rawPhrase, isLast) => {
        const clean = cleanForSpeech(rawPhrase);
        if (!clean && !isLast)
            return;
        const currentIdx = sentenceIndex++;
        ttsChain = ttsChain.then(async () => {
            if (turnState.cancelled || abortController.signal.aborted)
                return;
            if (clean && currentIdx === 0) {
                emitter.sendStatus({
                    sessionId,
                    turnId,
                    state: 'generating_speech',
                    engine: activeVoiceEngine,
                    fallbackActive: activeVoiceEngine === 'windows' && elevenStatus.preferredEngine === 'elevenlabs',
                });
            }
            if (activeVoiceEngine === 'elevenlabs' && clean) {
                try {
                    const audio = await (0, elevenLabsService_1.streamSpeechSentenceWithElevenLabs)({
                        text: clean,
                        signal: abortController.signal,
                    });
                    if (turnState.cancelled || abortController.signal.aborted)
                        return;
                    if (firstAudioMs === null) {
                        firstAudioMs = Math.max(1, Date.now() - turnStartMs);
                    }
                    emitter.sendAudioChunk({
                        sessionId,
                        turnId,
                        sentenceIndex: currentIdx,
                        audioBase64: audio.audioBase64,
                        mimeType: audio.mimeType,
                        isLast,
                        firstAudioMs,
                    });
                    return;
                }
                catch (err) {
                    if (turnState.cancelled || abortController.signal.aborted)
                        return;
                    const msg = err instanceof Error ? err.message : 'ElevenLabs unavailable';
                    if (settings.voiceFallbackEnabled) {
                        activeVoiceEngine = 'windows';
                        if (!fallbackNotified) {
                            fallbackNotified = true;
                            emitter.sendStatus({
                                sessionId,
                                turnId,
                                state: 'speaking',
                                engine: 'windows',
                                fallbackActive: true,
                                canRetryElevenLabs: true,
                                message: `ElevenLabs error (${msg}) — switched to Windows fallback.`,
                            });
                        }
                    }
                    else {
                        emitter.sendStatus({
                            sessionId,
                            turnId,
                            state: 'error',
                            engine: 'error',
                            fallbackActive: false,
                            canRetryElevenLabs: true,
                            message: `ElevenLabs unavailable (${msg}) and Windows fallback is disabled.`,
                        });
                        throw err;
                    }
                }
            }
            if (activeVoiceEngine === 'windows' && (clean || isLast)) {
                if (firstAudioMs === null && clean) {
                    firstAudioMs = Math.max(1, Date.now() - turnStartMs);
                }
                emitter.sendSpeakWindows({
                    sessionId,
                    turnId,
                    sentenceIndex: currentIdx,
                    text: clean,
                    isLast,
                    firstAudioMs: firstAudioMs ?? undefined,
                });
            }
        });
    };
    try {
        let rawHeaderBuffer = '';
        let headerParsed = !audioInput;
        let phraseBuffer = '';
        for (let round = 0; round < 3; round++) {
            if (turnState.cancelled || abortController.signal.aborted)
                break;
            let streamIter;
            try {
                streamIter = await ai.models.generateContentStream({
                    model: modelName,
                    contents,
                    config: {
                        systemInstruction,
                        temperature: 0.65,
                        abortSignal: abortController.signal,
                        tools: [{ functionDeclarations: LIVE_VOICE_TOOLS }],
                    },
                });
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                if (modelName !== FALLBACK_GEMINI_MODEL &&
                    (msg.includes('404') || msg.includes('NOT_FOUND'))) {
                    modelName = FALLBACK_GEMINI_MODEL;
                    streamIter = await ai.models.generateContentStream({
                        model: modelName,
                        contents,
                        config: {
                            systemInstruction,
                            temperature: 0.65,
                            abortSignal: abortController.signal,
                            tools: [{ functionDeclarations: LIVE_VOICE_TOOLS }],
                        },
                    });
                }
                else {
                    throw err;
                }
            }
            const roundModelParts = [];
            const roundFunctionCalls = [];
            for await (const chunk of streamIter) {
                if (turnState.cancelled || abortController.signal.aborted)
                    break;
                const candidateParts = chunk.candidates?.[0]?.content?.parts ?? [];
                let delta = '';
                if (candidateParts.length > 0) {
                    for (const part of candidateParts) {
                        // Preserve exact Part objects (including thoughtSignature) for multi-round tool calls
                        roundModelParts.push(part);
                        if (part.functionCall) {
                            roundFunctionCalls.push(part.functionCall);
                        }
                        if (typeof part.text === 'string' && !part.thought) {
                            delta += part.text;
                        }
                    }
                }
                else if (typeof chunk.text === 'string') {
                    delta = chunk.text;
                    roundModelParts.push({ text: delta });
                }
                if (!delta)
                    continue;
                let visibleDelta = '';
                if (!headerParsed) {
                    rawHeaderBuffer += delta;
                    const nlIdx = rawHeaderBuffer.indexOf('\n');
                    if (nlIdx !== -1) {
                        const firstLine = rawHeaderBuffer.slice(0, nlIdx).trim();
                        const restAfterNl = rawHeaderBuffer.slice(nlIdx + 1);
                        if (/^USER_TRANSCRIPT:/i.test(firstLine)) {
                            userTranscript = firstLine.replace(/^USER_TRANSCRIPT:\s*/i, '').trim();
                            visibleDelta = restAfterNl;
                        }
                        else {
                            visibleDelta = rawHeaderBuffer;
                        }
                        headerParsed = true;
                    }
                }
                else {
                    visibleDelta = delta;
                }
                if (visibleDelta) {
                    if (firstResponseMs === null) {
                        firstResponseMs = Math.max(1, Date.now() - turnStartMs);
                    }
                    assistantFullText += visibleDelta;
                    emitter.sendTextDelta({
                        sessionId,
                        turnId,
                        userTranscript: userTranscript || undefined,
                        delta: visibleDelta,
                        fullText: assistantFullText,
                        firstResponseMs,
                    });
                    phraseBuffer += visibleDelta;
                    while (true) {
                        const { flush, rest } = splitSpeakablePhrase(phraseBuffer);
                        if (!flush)
                            break;
                        phraseBuffer = rest;
                        enqueueSpeechPhrase(flush, false);
                    }
                }
            }
            if (turnState.cancelled || abortController.signal.aborted)
                break;
            if (roundFunctionCalls.length === 0) {
                // Handle edge case where audio turn reply stayed on single line with no newline
                if (!headerParsed && rawHeaderBuffer.trim()) {
                    if (firstResponseMs === null) {
                        firstResponseMs = Math.max(1, Date.now() - turnStartMs);
                    }
                    const cleaned = rawHeaderBuffer.replace(/^USER_TRANSCRIPT:\s*/i, '').trim();
                    assistantFullText += cleaned;
                    phraseBuffer += cleaned;
                    emitter.sendTextDelta({
                        sessionId,
                        turnId,
                        userTranscript: userTranscript || undefined,
                        delta: cleaned,
                        fullText: assistantFullText,
                        firstResponseMs,
                    });
                }
                break;
            }
            // Append model tool calls + execute authorized LifeOS tools
            contents.push({ role: 'model', parts: roundModelParts });
            const toolResponseParts = [];
            for (const fc of roundFunctionCalls) {
                const exec = executeAuthorizedLiveTool(fc.name ?? '', fc.args ?? {}, turnId);
                if (exec.mutated)
                    mutatedWorkspace = true;
                if (exec.pendingAction) {
                    pendingAction = exec.pendingAction;
                    emitter.sendPendingAction(exec.pendingAction);
                }
                toolResponseParts.push({
                    functionResponse: {
                        id: fc.id,
                        name: fc.name ?? 'tool',
                        response: { output: exec.result },
                    },
                });
            }
            contents.push({ role: 'user', parts: toolResponseParts });
        }
        if (!turnState.cancelled && !abortController.signal.aborted) {
            if (phraseBuffer.trim()) {
                enqueueSpeechPhrase(phraseBuffer.trim(), true);
                phraseBuffer = '';
            }
            else {
                enqueueSpeechPhrase('', true);
            }
            await ttsChain;
            if (!turnState.cancelled && !abortController.signal.aborted) {
                const nowIso = new Date().toISOString();
                recordTurn(sessionId, {
                    role: 'user',
                    content: userTranscript || (audioInput ? '(Spoken audio)' : ''),
                    interrupted: false,
                    voiceEngine: 'none',
                    firstResponseMs: null,
                    firstAudioMs: null,
                    pendingAction: null,
                    createdAt: nowIso,
                });
                recordTurn(sessionId, {
                    role: 'assistant',
                    content: assistantFullText.trim() || 'Done.',
                    interrupted: false,
                    voiceEngine: activeVoiceEngine,
                    firstResponseMs,
                    firstAudioMs,
                    pendingAction: pendingAction ?? null,
                    createdAt: new Date().toISOString(),
                });
                emitter.sendComplete({
                    sessionId,
                    turnId,
                    session: getLiveVoiceSessionDto(sessionId),
                    firstResponseMs,
                    firstAudioMs,
                    mutatedWorkspace,
                });
            }
        }
        else if (assistantFullText.trim() || userTranscript) {
            // Interrupted turn: preserve partial context accurately marked interrupted=true
            if (userTranscript) {
                recordTurn(sessionId, {
                    role: 'user',
                    content: userTranscript,
                    interrupted: false,
                    voiceEngine: 'none',
                    firstResponseMs: null,
                    firstAudioMs: null,
                    pendingAction: null,
                    createdAt: new Date().toISOString(),
                });
            }
            if (assistantFullText.trim()) {
                recordTurn(sessionId, {
                    role: 'assistant',
                    content: `${assistantFullText.trim()} [interrupted]`,
                    interrupted: true,
                    voiceEngine: activeVoiceEngine,
                    firstResponseMs,
                    firstAudioMs,
                    pendingAction: null,
                    createdAt: new Date().toISOString(),
                });
            }
        }
    }
    finally {
        if (activeTurns.get(turnId) === turnState) {
            activeTurns.delete(turnId);
        }
    }
}
