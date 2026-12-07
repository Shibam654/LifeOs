import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  app: { getPath: () => 'C:\\temp\\lifeos-unit' },
  dialog: { showOpenDialog: vi.fn() },
  shell: { openPath: vi.fn() },
}));

import {
  plainTextFromSegments,
  blocksToPlainText,
  plainTextToInitialBlocks,
} from '../../src/main/services/notionWorkspaceService';

describe('Notion Block <-> Plaintext / Markdown Conversion', () => {
  it('concatenates rich text segments faithfully', () => {
    expect(
      plainTextFromSegments([
        { text: 'Hello ', bold: true },
        { text: 'LifeOS', code: true },
        { text: '!' },
      ])
    ).toBe('Hello LifeOS!');
  });

  it('serializes all supported Notion block types to readable Markdown text', () => {
    const out = blocksToPlainText([
      { type: 'heading_1', richText: [{ text: 'H1 Title' }], props: {} },
      { type: 'heading_2', richText: [{ text: 'H2 Title' }], props: {} },
      { type: 'heading_3', richText: [{ text: 'H3 Title' }], props: {} },
      { type: 'bulleted_list', richText: [{ text: 'Bullet item' }], props: {} },
      { type: 'numbered_list', richText: [{ text: 'Ordered item' }], props: {} },
      { type: 'todo', richText: [{ text: 'Done item' }], props: { checked: true } },
      { type: 'todo', richText: [{ text: 'Open item' }], props: { checked: false } },
      {
        type: 'toggle',
        richText: [{ text: 'Details' }],
        props: { details: [{ text: 'Hidden info' }] },
      },
      { type: 'quote', richText: [{ text: 'Stay focused' }], props: {} },
      { type: 'callout', richText: [{ text: 'Watch deadlines' }], props: { icon: '🔥' } },
      { type: 'code', richText: [{ text: 'const x = 1;' }], props: { language: 'ts' } },
      { type: 'divider', richText: [], props: {} },
      {
        type: 'table',
        richText: [],
        props: {
          rows: [
            ['Key', 'Value'],
            ['Mode', 'WAL'],
          ],
        },
      },
      { type: 'media', richText: [], props: { caption: 'Architecture Diagram' } },
      { type: 'file', richText: [], props: { fileName: 'spec.pdf' } },
      { type: 'database_view', richText: [], props: { sourceType: 'tasks' } },
      { type: 'paragraph', richText: [{ text: 'Closing note.' }], props: {} },
    ]);

    expect(out).toContain('# H1 Title');
    expect(out).toContain('## H2 Title');
    expect(out).toContain('### H3 Title');
    expect(out).toContain('- Bullet item');
    expect(out).toContain('1. Ordered item');
    expect(out).toContain('- [x] Done item');
    expect(out).toContain('- [ ] Open item');
    expect(out).toContain('▸ Details: Hidden info');
    expect(out).toContain('> Stay focused');
    expect(out).toContain('🔥 Watch deadlines');
    expect(out).toContain('```ts\nconst x = 1;\n```');
    expect(out).toContain('---');
    expect(out).toContain('| Key | Value |');
    expect(out).toContain('[Media: Architecture Diagram]');
    expect(out).toContain('[File Attachment: spec.pdf]');
    expect(out).toContain('[Linked Database View: tasks]');
    expect(out).toContain('Closing note.');
  });

  it('parses Markdown strings into structured Notion blocks cleanly', () => {
    const md = [
      '# Roadmap',
      '## Phase 1',
      '- Write unit tests',
      '1. Verify SQLite',
      '- [x] Completed check',
      '- [ ] Pending check',
      '> Grounded engineering',
      '```sql',
      'SELECT 1;',
      '```',
      '---',
      'Plain summary line',
    ].join('\n');

    const blocks = plainTextToInitialBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading_1',
      'heading_2',
      'bulleted_list',
      'numbered_list',
      'todo',
      'todo',
      'quote',
      'code',
      'divider',
      'paragraph',
    ]);

    const codeBlock = blocks.find((b) => b.type === 'code');
    expect(codeBlock?.props?.language).toBe('sql');
    expect(codeBlock?.richText[0]?.text).toBe('SELECT 1;');

    const checkedTodo = blocks.find((b) => b.type === 'todo' && b.props?.checked === true);
    expect(checkedTodo?.richText[0]?.text).toBe('Completed check');
  });
});
