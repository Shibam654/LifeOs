import type { NoteBlockInput } from '../../src/main/services/notionWorkspaceService';
import type { RichTextSegment } from '../../src/shared/types';

export function seg(text: string, opts: Partial<Omit<RichTextSegment, 'text'>> = {}): RichTextSegment {
  return { text, ...opts };
}

export function sampleNotionBlocks(linkedNoteId?: number): NoteBlockInput[] {
  return [
    {
      type: 'heading_1',
      richText: [seg('Architecture Overview')],
      props: {},
    },
    {
      type: 'paragraph',
      richText: [
        seg('Core workspace notes connect to '),
        seg('Projects', linkedNoteId ? { bold: true, pageLinkId: linkedNoteId } : { bold: true }),
        seg('.'),
      ],
      props: {},
    },
    {
      type: 'todo',
      richText: [seg('Verify SQLite migrations')],
      props: { checked: true },
    },
    {
      type: 'todo',
      richText: [seg('Add regression tests')],
      props: { checked: false },
    },
    {
      type: 'toggle',
      richText: [seg('Implementation Notes')],
      props: {
        expanded: false,
        details: [seg('Uses WAL mode and foreign_keys=ON')],
      },
    },
    {
      type: 'callout',
      richText: [seg('Always run backups before schema upgrades.')],
      props: { icon: '⚠️' },
    },
    {
      type: 'code',
      richText: [seg('SELECT COUNT(*) FROM notes;')],
      props: { language: 'sql' },
    },
    {
      type: 'divider',
      richText: [],
      props: {},
    },
  ];
}
