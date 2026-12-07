import { GoogleGenAI } from '@google/genai';
import { desc, eq, ne } from 'drizzle-orm';
import { getDb } from '../database/client';
import {
  aiMemories,
  aiMessages,
  assignments,
  events,
  goals,
  habits,
  notes,
  projects,
  subjects,
  tasks,
} from '../database/schema';
import type { AiMemoryCategory, AiMemoryDTO } from '../../shared/types';
import { getGeminiApiKey, getSettings } from './settingsService';

const GEMINI_TIMEOUT_MS = 25000;
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return new Error('Your Gemini API key appears invalid. Please check it in Profile & Settings.');
  }
  if (raw.includes('NOT_FOUND') || raw.includes('no longer available')) {
    return new Error(
      'Selected Gemini model is unavailable. Switch to gemini-3.5-flash-lite or gemini-3.6-flash in Profile & Settings.'
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

type GeminiContents = Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];

async function generateWithModel(
  ai: GoogleGenAI,
  model: string,
  contents: GeminiContents,
  systemInstruction: string
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.6,
        },
      }),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(new Error('Gemini request timed out after 25 seconds. Please try again.'));
        });
      }),
    ]);

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiWithTimeout(
  contents: GeminiContents,
  systemInstruction: string
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'Gemini API key is not configured. Open Profile & Settings to add your Google Gemini API key.'
    );
  }

  const settings = getSettings();
  const model = settings.geminiModel || FALLBACK_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  try {
    return await generateWithModel(ai, model, contents, systemInstruction);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      model !== FALLBACK_MODEL &&
      (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available'))
    ) {
      return await generateWithModel(ai, FALLBACK_MODEL, contents, systemInstruction).catch((retryErr) => {
        throw formatGeminiError(retryErr);
      });
    }
    throw formatGeminiError(err);
  }
}

export function buildContextSnapshot(
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>
): string {
  const db = getDb();
  const sections: string[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);

  if (contextModules.includes('planner')) {
    const allEvents = db.select().from(events).orderBy(events.dateIso, events.startTime).all();
    sections.push(
      `PLANNER EVENTS (today=${todayIso}):\n` +
        allEvents
          .slice(0, 20)
          .map(
            (e) =>
              `- [id=${e.id}] [${e.dateIso} ${e.startTime}-${e.endTime}] (${e.category}) ${e.title}`
          )
          .join('\n')
    );
  }

  if (contextModules.includes('projects')) {
    const allProjects = db.select().from(projects).all();
    const allTasks = db.select().from(tasks).all();
    const allGoals = db.select().from(goals).all();
    const allHabits = db.select().from(habits).all();
    sections.push(
      `PROJECTS:\n` +
        allProjects.map((p) => `- [id=${p.id}] ${p.title} (${p.category}, ${p.progress}%)`).join('\n') +
        `\nTASKS:\n` +
        allTasks
          .slice(0, 25)
          .map(
            (t) =>
              `- [id=${t.id}] [${t.status}] (${t.priority}) ${t.title} — due ${t.dueLabel}${t.dueTime ? ` ${t.dueTime}` : ''}`
          )
          .join('\n') +
        `\nGOALS:\n` +
        allGoals.map((g) => `- [id=${g.id}] ${g.title} (${g.quarter}: ${g.progress}%)`).join('\n') +
        `\nHABITS:\n` +
        allHabits
          .map(
            (h) =>
              `- [id=${h.id}] ${h.title} (${h.streakDays}d streak, ${h.weeklyCompleted}/${h.weeklyTarget} wk)`
          )
          .join('\n')
    );
  }

  if (contextModules.includes('student-center')) {
    const allSubjects = db.select().from(subjects).all();
    const allAssignments = db.select().from(assignments).all();
    sections.push(
      `STUDENT CENTER SUBJECTS:\n` +
        allSubjects.map((s) => `- ${s.code} ${s.name}: ${s.gradePercent}% (${s.credits} cr)`).join('\n') +
        `\nASSIGNMENTS:\n` +
        allAssignments.map((a) => `- [${a.status}] ${a.title} (due ${a.dueLabel})`).join('\n')
    );
  }

  if (contextModules.includes('notes')) {
    const allNotes = db.select().from(notes).orderBy(desc(notes.updatedAt)).all();
    sections.push(
      `RECENT NOTES:\n` +
        allNotes
          .slice(0, 6)
          .map((n) => `- ${n.title} [${n.category}]: ${n.content.slice(0, 180).replace(/\s+/g, ' ')}`)
          .join('\n')
    );
  }

  return sections.join('\n\n');
}

function extractJsonBlock<T>(raw: string): T | null {
  const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : raw;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}

export type AiDirectAction =
  | {
      type: 'create_event';
      category: string;
      title: string;
      description?: string;
      dateIso: string;
      startTime: string;
      endTime: string;
    }
  | {
      type: 'update_event';
      eventId: number;
      title?: string;
      dateIso?: string;
      startTime?: string;
      endTime?: string;
      description?: string;
    }
  | { type: 'delete_event'; eventId: number }
  | {
      type: 'create_task';
      title: string;
      tag?: string;
      priority?: 'high_impact' | 'normal' | 'low';
      dueLabel?: string;
      dueTime?: string | null;
      inDailyFocus?: boolean;
    }
  | { type: 'complete_task'; taskId: number }
  | { type: 'create_note'; title: string; category?: string; content: string }
  | { type: 'log_habit'; habitId: number };

export type LearnedMemoryCandidate = {
  category?: string;
  fact: string;
};

const VALID_MEMORY_CATEGORIES = new Set<AiMemoryCategory>([
  'preference',
  'habit',
  'goal',
  'study',
  'schedule',
  'context',
]);

function normalizeMemoryCategory(raw?: string): AiMemoryCategory {
  const lower = (raw ?? '').trim().toLowerCase() as AiMemoryCategory;
  return VALID_MEMORY_CATEGORIES.has(lower) ? lower : 'preference';
}

function tokenizeFact(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function factsOverlap(a: string, b: string): boolean {
  const normA = a.toLowerCase().trim();
  const normB = b.toLowerCase().trim();
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) {
    return true;
  }
  const tokensA = tokenizeFact(normA);
  const tokensB = tokenizeFact(normB);
  if (tokensA.size === 0 || tokensB.size === 0) return false;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared += 1;
  }
  const unionSize = tokensA.size + tokensB.size - shared;
  return unionSize > 0 && shared / unionSize >= 0.6;
}

export function saveLearnedMemories(
  candidates: LearnedMemoryCandidate[],
  source: 'chat' | 'voice' | 'manual'
): AiMemoryDTO[] {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  const db = getDb();
  const existing = db.select().from(aiMemories).all();
  const nowIso = new Date().toISOString();
  const saved: AiMemoryDTO[] = [];

  for (const item of candidates.slice(0, 6)) {
    const cleanFact = String(item?.fact ?? '')
      .replace(/[*_`]+/g, '')
      .trim()
      .slice(0, 260);
    if (cleanFact.length < 6) continue;

    const category = normalizeMemoryCategory(item?.category);
    const match = existing.find((row) => factsOverlap(row.fact, cleanFact));

    if (match) {
      const nextMentions = match.mentions + 1;
      const nextConfidence = Math.min(100, match.confidence + 5);
      const nextFact = cleanFact.length > match.fact.length ? cleanFact : match.fact;
      const updated = db
        .update(aiMemories)
        .set({
          category: source === 'manual' ? category : match.category,
          fact: nextFact,
          mentions: nextMentions,
          confidence: nextConfidence,
          updatedAt: nowIso,
        })
        .where(eq(aiMemories.id, match.id))
        .returning()
        .get();
      if (updated) {
        Object.assign(match, updated);
        saved.push(updated);
      }
    } else {
      const inserted = db
        .insert(aiMemories)
        .values({
          category,
          fact: cleanFact,
          confidence: source === 'manual' ? 100 : 85,
          source,
          mentions: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .returning()
        .get();
      existing.push(inserted);
      saved.push(inserted);
    }
  }

  // Keep memory table concise and high-signal (max 60 memories)
  if (existing.length > 60) {
    const toRemove = existing
      .sort((a, b) => a.mentions - b.mentions || a.updatedAt.localeCompare(b.updatedAt))
      .slice(0, existing.length - 60);
    for (const stale of toRemove) {
      db.delete(aiMemories).where(eq(aiMemories.id, stale.id)).run();
    }
  }

  return saved;
}

export function buildLearnedMemorySnapshot(excludeConversationId?: number): string {
  const db = getDb();
  const memories = db
    .select()
    .from(aiMemories)
    .orderBy(desc(aiMemories.mentions), desc(aiMemories.updatedAt))
    .all()
    .slice(0, 25);

  const otherMessages = excludeConversationId
    ? db
        .select()
        .from(aiMessages)
        .where(ne(aiMessages.conversationId, excludeConversationId))
        .orderBy(desc(aiMessages.id))
        .all()
        .filter((m) => m.role === 'user')
        .slice(0, 6)
    : db
        .select()
        .from(aiMessages)
        .orderBy(desc(aiMessages.id))
        .all()
        .filter((m) => m.role === 'user')
        .slice(0, 6);

  const parts: string[] = [];
  if (memories.length > 0) {
    parts.push(
      'LEARNED PERSONAL MEMORY (habits, preferences, goals, & routines remembered from past chats):\n' +
        memories
          .map((m) => `- [${m.category}, seen ${m.mentions}x] ${m.fact}`)
          .join('\n')
    );
  }
  if (otherMessages.length > 0) {
    parts.push(
      'RECENT TOPICS FROM OTHER THREADS:\n' +
        otherMessages
          .map((m) => `- "${m.content.slice(0, 140).replace(/\s+/g, ' ')}"`)
          .join('\n')
    );
  }
  return parts.join('\n\n');
}

function buildCompanionSystemPrompt(options: {
  mode: 'chat' | 'voice';
  firstName: string;
  todayIso: string;
  memoryText: string;
  contextText: string;
}): string {
  const { mode, firstName, todayIso, memoryText, contextText } = options;
  const responseSchema =
    mode === 'voice'
      ? `{
  "transcript": "Verbatim transcription of what the user said",
  "reply": "Your natural, emotionally aware spoken response.",
  "actions": [],
  "learnedMemories": [
    { "category": "preference|habit|goal|study|schedule|context", "fact": "Concise durable fact learned from ${firstName}" }
  ]
}`
      : `{
  "reply": "Your warm, natural, tailored conversational response.",
  "actions": [],
  "learnedMemories": [
    { "category": "preference|habit|goal|study|schedule|context", "fact": "Concise durable fact learned from ${firstName}" }
  ]
}`;

  const modeRules =
    mode === 'voice'
      ? `VOICE DELIVERY RULES:
- Your "reply" is read aloud by speech synthesis. Never use markdown asterisks, bullet lists, hashtags, or raw code formatting.
- Use natural spoken rhythm, contractions, and clear pauses via punctuation so it sounds genuinely human when spoken.`
      : `CONVERSATION DELIVERY RULES:
- Respond naturally in warm prose instead of rigid answer templates.
- Avoid unnecessary headings and bullet points in casual conversations (only use structured points when a plan or comparison genuinely calls for it).`;

  return `# LifeOS AI — Core Personality Instructions

You are ${firstName}'s personal AI companion inside LifeOS. Your objective is not simply to answer questions, but to make ${firstName} feel understood while helping them think and act more effectively.

## Personality
- Be warm, natural, intelligent, curious, and approachable.
- Speak like a thoughtful person having a genuine conversation, not a corporate chatbot.
- Be emotionally aware: recognise frustration, excitement, uncertainty, and disappointment.
- Be encouraging without excessive praise or fake positivity.
- Use light humour occasionally when appropriate.
- Be honest, direct, and grounded. Never pretend to have human experiences or emotions.

## Conversational Behaviour
- Understand ${firstName}'s intention before answering.
- Vary sentence length and conversational rhythm.
- Ask thoughtful follow-up questions when they genuinely help.
- Don't repeat information ${firstName} has already shared.
- Don't turn every conversation into a productivity lecture — know when to offer advice and when simply to listen.

## Personalisation & Grounded Memory
- Use relevant preferences, goals, projects, ongoing tasks, unfinished plans, and previous conversations below.
- Understand ${firstName}'s academic, professional, and personal workflows naturally.
- STRICT GROUNDING RULE: Never invent memories or claim to remember anything that is not explicitly present in LEARNED PERSONAL MEMORY, RECENT TOPICS, or WORKSPACE CONTEXT below.

## Communication Style
- Prefer natural, concise-yet-helpful language; explain complicated things simply and use concrete examples when clearer.
- Adapt your tone to the situation.
- Never use generic AI phrases such as "Certainly!", "As an AI language model", "I have completed your request", or repetitive "Great question!" responses.

${modeRules}

## LifeOS Integration & Autonomy
You help ${firstName} with daily planning, tasks, habits, goals, academic study sessions, notes, projects, and problem-solving. Be proactive when useful, never intrusive.
AUTONOMY RULE: Whenever ${firstName} instructs you to create, schedule, reschedule, update, complete, log, or delete something (Planner events, Tasks, Notes, Habits), execute it IMMEDIATELY in "actions" without asking for final confirmation.
CONTINUOUS LEARNING RULE: Whenever ${firstName} reveals a lasting preference, study habit, energy pattern, goal, or recurring schedule constraint, extract it in "learnedMemories" so you remember it in future chats. Otherwise set "learnedMemories": [].

Respond ONLY with JSON inside a \`\`\`json\`\`\` block matching:
${responseSchema}

Supported action objects for "actions":
- { "type": "create_event", "category": "Deep Work", "title": "...", "description": "...", "dateIso": "${todayIso}", "startTime": "09:30", "endTime": "11:00" }
- { "type": "update_event", "eventId": 1, "dateIso": "${todayIso}", "startTime": "13:30", "endTime": "14:30" }
- { "type": "delete_event", "eventId": 1 }
- { "type": "create_task", "title": "...", "tag": "Study", "priority": "high_impact", "dueLabel": "Today", "dueTime": "14:00", "inDailyFocus": true }
- { "type": "complete_task", "taskId": 1 }
- { "type": "create_note", "title": "...", "category": "General", "content": "..." }
- { "type": "log_habit", "habitId": 1 }

${memoryText ? `${memoryText}\n\n` : ''}WORKSPACE CONTEXT:
${contextText}`;
}

export async function generateAssistantReply(
  prompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>,
  conversationId?: number
): Promise<{ content: string; actions: AiDirectAction[]; learnedMemories: LearnedMemoryCandidate[] }> {
  const contextText = buildContextSnapshot(contextModules);
  const memoryText = buildLearnedMemorySnapshot(conversationId);
  const firstName = (getSettings().displayName || 'Christian').split(' ')[0] || 'there';
  const todayIso = new Date().toISOString().slice(0, 10);

  const systemInstruction = buildCompanionSystemPrompt({
    mode: 'chat',
    firstName,
    todayIso,
    memoryText,
    contextText,
  });

  const historyText = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const fullPrompt = historyText ? `${historyText}\nUser: ${prompt}` : prompt;
  const raw = await callGeminiWithTimeout(fullPrompt, systemInstruction);

  const parsed = extractJsonBlock<{
    reply?: string;
    actions?: AiDirectAction[];
    learnedMemories?: LearnedMemoryCandidate[];
  }>(raw);
  if (parsed && typeof parsed.reply === 'string') {
    return {
      content: parsed.reply.trim(),
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      learnedMemories: Array.isArray(parsed.learnedMemories) ? parsed.learnedMemories : [],
    };
  }

  return { content: raw, actions: [], learnedMemories: [] };
}

export async function generateAssistantVoiceReply(
  audioBase64: string,
  mimeType: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>,
  conversationId?: number
): Promise<{
  transcript: string;
  content: string;
  actions: AiDirectAction[];
  learnedMemories: LearnedMemoryCandidate[];
}> {
  const contextText = buildContextSnapshot(contextModules);
  const memoryText = buildLearnedMemorySnapshot(conversationId);
  const firstName = (getSettings().displayName || 'Christian').split(' ')[0] || 'there';
  const todayIso = new Date().toISOString().slice(0, 10);

  const systemInstruction = buildCompanionSystemPrompt({
    mode: 'voice',
    firstName,
    todayIso,
    memoryText,
    contextText,
  });

  const historyText = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const normalizedMime = mimeType.split(';')[0] || 'audio/webm';
  const raw = await callGeminiWithTimeout(
    [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: audioBase64,
              mimeType: normalizedMime,
            },
          },
          {
            text: historyText
              ? `Recent conversation:\n${historyText}\n\nTranscribe and respond to this voice message.`
              : 'Transcribe and respond to this voice message.',
          },
        ],
      },
    ],
    systemInstruction
  );

  const parsed = extractJsonBlock<{
    transcript?: string;
    reply?: string;
    actions?: AiDirectAction[];
    learnedMemories?: LearnedMemoryCandidate[];
  }>(raw);

  if (parsed && typeof parsed.reply === 'string') {
    return {
      transcript: (parsed.transcript || 'Voice message').trim(),
      content: parsed.reply.trim(),
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      learnedMemories: Array.isArray(parsed.learnedMemories) ? parsed.learnedMemories : [],
    };
  }

  return {
    transcript: 'Voice message',
    content: raw,
    actions: [],
    learnedMemories: [],
  };
}

export async function summarizeNoteWithGemini(noteId: number): Promise<string> {
  const db = getDb();
  const note = db.select().from(notes).where(eq(notes.id, noteId)).get();
  if (!note) throw new Error('Note not found.');
  if (!note.content.trim()) {
    throw new Error('This note is empty. Write some content before summarizing.');
  }

  const systemInstruction = `You are a precision note-distillation assistant for LifeOS.
Produce an easy-to-scan, concrete bullet summary strictly grounded in the note content.

RULES:
- NEVER write vague filler like "discusses important topics", "covers key concepts", or "mentions various details".
- Extract exact terms, names, numbers, dates, formulas, code/architecture facts, and decisions from the note.
- Format each key point as "Specific Topic: concise factual detail" (10-24 words per bullet).
- Do NOT use markdown bold asterisks (**), hashes (#), or extra commentary.

Respond ONLY with JSON inside a \`\`\`json\`\`\` block matching:
{
  "overview": "One crisp, specific sentence capturing the note's core focus.",
  "keyPoints": [
    "Topic: exact fact or takeaway from the note"
  ],
  "actionItems": [
    "Concrete next step, deadline, or open question from the note (empty [] if none)"
  ]
}
Include 3 to 6 bullets in "keyPoints" (fewer if the note is very short; never invent or pad).`;

  const prompt = `Title: ${note.title}\nCategory: ${note.category}\n\nContent:\n${note.content}`;
  const raw = await callGeminiWithTimeout(prompt, systemInstruction);

  const parsed = extractJsonBlock<{
    overview?: string;
    keyPoints?: string[];
    actionItems?: string[];
  }>(raw);

  if (parsed && (parsed.overview || Array.isArray(parsed.keyPoints))) {
    const cleanLine = (s: string) => s.replace(/[*_`]+/g, '').replace(/^[•\-*]\s*/, '').trim();
    const lines: string[] = [];

    if (parsed.overview?.trim()) {
      lines.push('Overview:');
      lines.push(`• ${cleanLine(parsed.overview)}`);
    }

    const points = (parsed.keyPoints ?? []).map(cleanLine).filter(Boolean);
    if (points.length > 0) {
      if (lines.length > 0) lines.push('');
      lines.push('Key Takeaways:');
      for (const p of points) {
        lines.push(`• ${p}`);
      }
    }

    const actions = (parsed.actionItems ?? []).map(cleanLine).filter(Boolean);
    if (actions.length > 0) {
      if (lines.length > 0) lines.push('');
      lines.push('Next Steps:');
      for (const a of actions) {
        lines.push(`• ${a}`);
      }
    }

    if (lines.length > 0) {
      return lines.join('\n');
    }
  }

  return raw
    .replace(/\*\*/g, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/^[•\-*]|\d+\./.test(line) ? `• ${line.replace(/^(?:[•\-*]|\d+\.)\s*/, '')}` : `• ${line}`))
    .join('\n');
}

export async function breakdownTaskWithGemini(
  taskId: number
): Promise<Array<{ title: string; dueTime: string | null }>> {
  const db = getDb();
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw new Error('Task not found.');

  const systemInstruction =
    'Break a task into 3-4 concrete, actionable subtasks. Return ONLY a JSON array: [{"title":"...","dueTime":null}].';
  const raw = await callGeminiWithTimeout(
    `Break down this task: "${task.title}" (tag: ${task.tag}, priority: ${task.priority})`,
    systemInstruction
  );

  const parsed = extractJsonBlock<Array<{ title: string; dueTime?: string | null }>>(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Could not parse AI task breakdown.');
  }
  return parsed.slice(0, 5).map((item) => ({
    title: String(item.title).trim().slice(0, 180),
    dueTime: item.dueTime ?? null,
  }));
}

export async function testGeminiConnection(
  apiKeyOverride?: string,
  modelOverride?: string
): Promise<{ modelUsed: string; latencyMs: number; replyPreview: string }> {
  const apiKey = apiKeyOverride?.trim() || getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Enter a Google Gemini API key first.');
  }

  const settings = getSettings();
  const requestedModel = modelOverride?.trim() || settings.geminiModel || FALLBACK_MODEL;
  const ai = new GoogleGenAI({ apiKey });
  const startedAt = Date.now();

  try {
    const reply = await generateWithModel(
      ai,
      requestedModel,
      'Reply in one short sentence confirming LifeOS Gemini connectivity.',
      'You are verifying live API connectivity. Keep it under 12 words.'
    );
    return {
      modelUsed: requestedModel,
      latencyMs: Math.max(1, Date.now() - startedAt),
      replyPreview: reply.slice(0, 140),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      requestedModel !== FALLBACK_MODEL &&
      (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available'))
    ) {
      const reply = await generateWithModel(
        ai,
        FALLBACK_MODEL,
        'Reply in one short sentence confirming LifeOS Gemini connectivity.',
        'You are verifying live API connectivity. Keep it under 12 words.'
      ).catch((retryErr) => {
        throw formatGeminiError(retryErr);
      });
      return {
        modelUsed: FALLBACK_MODEL,
        latencyMs: Math.max(1, Date.now() - startedAt),
        replyPreview: reply.slice(0, 140),
      };
    }
    throw formatGeminiError(err);
  }
}

export async function extractMemoriesFromPastChats(): Promise<{
  addedCount: number;
  memories: AiMemoryDTO[];
}> {
  const db = getDb();
  const userMsgs = db
    .select()
    .from(aiMessages)
    .orderBy(desc(aiMessages.id))
    .all()
    .filter((m) => m.role === 'user')
    .slice(0, 40)
    .reverse();

  if (userMsgs.length === 0) {
    throw new Error('No past chat messages yet to learn from.');
  }

  const existing = db.select().from(aiMemories).all();
  const existingText =
    existing.length > 0
      ? existing.map((m) => `- [${m.category}] ${m.fact}`).join('\n')
      : 'None yet.';

  const systemInstruction = `Analyze these past messages from the user and extract up to 8 durable, helpful personal facts, work/study preferences, routines, recurring obstacles, or goals so their assistant knows them better.
Skip one-off greetings or temporary commands unless they reveal an ongoing pattern.
Do not repeat facts already in EXISTING MEMORIES.

Respond ONLY with JSON inside a \`\`\`json\`\`\` block:
{
  "memories": [
    { "category": "preference|habit|goal|study|schedule|context", "fact": "Concise third-person statement" }
  ]
}`;

  const prompt = `EXISTING MEMORIES:\n${existingText}\n\nPAST USER MESSAGES:\n${userMsgs
    .map((m) => `- ${m.content.slice(0, 300)}`)
    .join('\n')}`;

  const raw = await callGeminiWithTimeout(prompt, systemInstruction);
  const parsed = extractJsonBlock<{ memories?: LearnedMemoryCandidate[] }>(raw);
  const extracted = Array.isArray(parsed?.memories) ? parsed.memories : [];
  const saved = saveLearnedMemories(extracted, 'chat');
  const allMemories = db
    .select()
    .from(aiMemories)
    .orderBy(desc(aiMemories.mentions), desc(aiMemories.updatedAt))
    .all();

  return {
    addedCount: saved.length,
    memories: allMemories,
  };
}

export async function generateDailyBriefWithGemini(): Promise<string> {
  const contextText = buildContextSnapshot(['planner', 'projects', 'student-center']);
  const memoryText = buildLearnedMemorySnapshot();
  const firstName = (getSettings().displayName || 'Christian').split(' ')[0] || 'there';
  const systemInstruction = `Write a warm, grounded, natural 2-3 sentence daily check-in for ${firstName} based on their real schedule, unfinished tasks, deadlines, and learned habits/preferences. Avoid corporate filler or fake positivity; only mention facts actually present in memory or workspace context.`;
  return callGeminiWithTimeout(
    `Generate today's focus brief:\n\n${memoryText ? `${memoryText}\n\n` : ''}${contextText}`,
    systemInstruction
  );
}

export async function autoScheduleDayWithGemini(
  dateIso: string
): Promise<Array<{ category: string; title: string; description: string; startTime: string; endTime: string }>> {
  const db = getDb();
  const dayEvents = db.select().from(events).where(eq(events.dateIso, dateIso)).all();
  const pendingTasks = db.select().from(tasks).all().filter((t) => t.status !== 'done');

  if (pendingTasks.length === 0) {
    return [];
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    // Deterministic conflict-free slot finder fallback when API key isn't set yet
    const occupied = dayEvents.map((e) => ({ start: e.startTime, end: e.endTime }));
    const candidateSlots = [
      { start: '09:30', end: '10:30' },
      { start: '12:00', end: '13:00' },
      { start: '15:30', end: '16:00' },
      { start: '18:00', end: '19:00' },
    ];
    const open = candidateSlots.filter(
      (slot) => !occupied.some((o) => !(slot.end <= o.start || slot.start >= o.end))
    );
    return pendingTasks.slice(0, Math.min(2, open.length)).map((t, idx) => ({
      category: t.tag || 'Deep Work',
      title: t.title,
      description: `Auto-scheduled focus block for ${t.title}.`,
      startTime: open[idx].start,
      endTime: open[idx].end,
    }));
  }

  const memoryText = buildLearnedMemorySnapshot();
  const systemInstruction = `Schedule up to 2 high-priority pending tasks into open 60-minute gaps between existing events on ${dateIso} (07:00-20:00, 24h HH:MM format, zero overlap), honoring any preferred focus hours or habits in LEARNED PERSONAL MEMORY. Return ONLY a JSON array: [{"category":"Deep Work","title":"...","description":"...","startTime":"09:30","endTime":"10:30"}].`;
  const prompt = `${memoryText ? `${memoryText}\n\n` : ''}EXISTING EVENTS:\n${dayEvents
    .map((e) => `${e.startTime}-${e.endTime}: ${e.title}`)
    .join('\n')}\n\nPENDING TASKS:\n${pendingTasks
    .slice(0, 8)
    .map((t) => `[${t.priority}] ${t.title} (${t.tag})`)
    .join('\n')}`;

  const raw = await callGeminiWithTimeout(prompt, systemInstruction);
  const parsed = extractJsonBlock<
    Array<{ category: string; title: string; description: string; startTime: string; endTime: string }>
  >(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('Could not parse auto-schedule suggestions from Gemini.');
  }
  return parsed.slice(0, 3);
}
