import { describe, it, expect } from 'vitest';
import {
  createProjectSchema,
  createTaskSchema,
  createEventSchema,
  saveNoteBlocksSchema,
  updateSettingsSchema,
  externalUrlSchema,
  createWorkspaceDbSchema,
  createWorkspaceDbRowSchema,
  sendAiMessageSchema,
  createAiMemorySchema,
} from '../../src/main/security/validators';

describe('IPC Zod Security Validators', () => {
  it('accepts valid project creation payloads and defaults description', () => {
    const parsed = createProjectSchema.parse({
      category: 'Engineering',
      title: '  LifeOS QA Suite  ',
    });
    expect(parsed.title).toBe('LifeOS QA Suite');
    expect(parsed.description).toBe('');
  });

  it('rejects out-of-range progress and empty titles in projects', () => {
    expect(() =>
      createProjectSchema.parse({ category: 'Work', title: '   ' })
    ).toThrow();
    expect(() =>
      createProjectSchema.parse({ category: 'Work', title: 'Valid', progress: 120 })
    ).toThrow();
  });

  it('validates tasks with valid status and priority enums', () => {
    const ok = createTaskSchema.parse({
      title: 'Run smoke tests',
      status: 'in_progress',
      priority: 'high_impact',
      inDailyFocus: true,
    });
    expect(ok.status).toBe('in_progress');
    expect(() =>
      createTaskSchema.parse({ title: 'Bad', status: 'archived' })
    ).toThrow();
  });

  it('validates planner events date/time formats strictly', () => {
    const ok = createEventSchema.parse({
      category: 'Study',
      title: 'Algorithms Review',
      dateIso: '2026-12-08',
      startTime: '09:00',
      endTime: '10:30',
      meetingUrl: '',
    });
    expect(ok.dateIso).toBe('2026-12-08');

    expect(() =>
      createEventSchema.parse({
        category: 'Study',
        title: 'Bad Date',
        dateIso: '12/08/2026',
        startTime: '09:00',
        endTime: '10:30',
      })
    ).toThrow();

    expect(() =>
      createEventSchema.parse({
        category: 'Study',
        title: 'XSS URL',
        dateIso: '2026-12-08',
        startTime: '09:00',
        endTime: '10:30',
        meetingUrl: 'javascript:alert(1)',
      })
    ).toThrow();
  });

  it('enforces indent bounds and supported block types in saveNoteBlocksSchema', () => {
    const parsed = saveNoteBlocksSchema.parse({
      noteId: 1,
      blocks: [
        { type: 'heading_2', indent: 2, richText: [{ text: 'Section' }] },
        { type: 'todo', richText: [{ text: 'Check DB' }], props: { checked: true } },
      ],
    });
    expect(parsed.blocks).toHaveLength(2);

    expect(() =>
      saveNoteBlocksSchema.parse({
        noteId: -1,
        blocks: [],
      })
    ).toThrow();

    expect(() =>
      saveNoteBlocksSchema.parse({
        noteId: 1,
        blocks: [{ type: 'heading_1', indent: 9, richText: [] }],
      })
    ).toThrow();
  });

  it('enforces bounds on voice tuning & email settings', () => {
    const ok = updateSettingsSchema.parse({
      email: 'shibam@example.com',
      voiceStability: 0.5,
      voiceSpeed: 1.05,
      vadSensitivity: 0.6,
    });
    expect(ok.voiceSpeed).toBe(1.05);

    expect(() => updateSettingsSchema.parse({ email: 'not-an-email' })).toThrow();
    expect(() => updateSettingsSchema.parse({ voiceSpeed: 2.5 })).toThrow();
    expect(() => updateSettingsSchema.parse({ vadSensitivity: 0.01 })).toThrow();
  });

  it('only permits http:// and https:// URLs in externalUrlSchema', () => {
    expect(externalUrlSchema.parse('https://github.com/Shibam654/LifeOS')).toBe(
      'https://github.com/Shibam654/LifeOS'
    );
    expect(externalUrlSchema.parse('http://localhost:5173')).toBe('http://localhost:5173');
    expect(() => externalUrlSchema.parse('javascript:alert(1)')).toThrow();
    expect(() => externalUrlSchema.parse('file:///C:/Windows/win.ini')).toThrow();
    expect(() => externalUrlSchema.parse('ftp://example.com/file')).toThrow();
  });

  it('validates workspace database, rows, AI prompts, and memory facts', () => {
    expect(
      createWorkspaceDbSchema.parse({ title: 'Reading List', defaultView: 'board' }).defaultView
    ).toBe('board');

    expect(
      createWorkspaceDbRowSchema.parse({
        databaseId: 2,
        title: 'Clean Architecture',
        values: { prop_1: 'Reading', prop_2: true, prop_3: 5 },
      }).databaseId
    ).toBe(2);

    expect(() =>
      sendAiMessageSchema.parse({ conversationId: 1, prompt: '   ', contextModules: ['notes'] })
    ).toThrow();

    expect(() =>
      createAiMemorySchema.parse({ category: 'preference', fact: 'ok' })
    ).toThrow(); // min 3 chars
  });
});
