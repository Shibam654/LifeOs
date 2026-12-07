import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  BlockType,
  NoteBlockDTO,
  NoteBlockProps,
  NoteDTO,
  RichTextSegment,
  WorkspaceDatabaseViewType,
} from '../../shared/types';
import { lifeosApi } from '../services/api';
import { AppIcon } from './AppIcon';
import { WorkspaceDatabaseView } from './WorkspaceDatabaseView';

export interface EditableBlock {
  clientKey: string;
  type: BlockType;
  indent: number;
  richText: RichTextSegment[];
  props: NoteBlockProps;
}

export function blocksToEditable(blocks: NoteBlockDTO[]): EditableBlock[] {
  if (blocks.length === 0) {
    return [
      {
        clientKey: `blk-${Date.now()}-0`,
        type: 'paragraph',
        indent: 0,
        richText: [{ text: '' }],
        props: {},
      },
    ];
  }
  return blocks.map((b, i) => ({
    clientKey: `blk-${b.id}-${i}`,
    type: b.type,
    indent: b.indent ?? 0,
    richText: b.richText.length > 0 ? b.richText : [{ text: '' }],
    props: b.props ?? {},
  }));
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function segmentsToHtml(segments: RichTextSegment[]): string {
  if (!segments || segments.length === 0) return '';
  return segments
    .map((seg) => {
      let inner = escapeHtml(seg.text).replace(/\n/g, '<br/>');
      if (seg.code) {
        inner = `<code class="px-1.5 py-0.5 rounded bg-surface-subtle font-mono text-[0.88em] text-primary-bright">${inner}</code>`;
      }
      if (seg.highlight) {
        inner = `<mark class="px-1 rounded bg-primary/35 text-on-surface">${inner}</mark>`;
      }
      if (seg.bold) inner = `<strong>${inner}</strong>`;
      if (seg.italic) inner = `<em>${inner}</em>`;
      if (seg.underline) inner = `<u>${inner}</u>`;
      if (seg.strike) inner = `<s>${inner}</s>`;
      if (seg.pageLinkId) {
        inner = `<a href="#note-${seg.pageLinkId}" data-page-id="${seg.pageLinkId}" class="text-primary-bright underline decoration-primary-bright/60 cursor-pointer font-medium">${inner}</a>`;
      } else if (seg.href) {
        inner = `<a href="${escapeHtml(seg.href)}" data-ext-href="${escapeHtml(seg.href)}" class="text-secondary underline cursor-pointer">${inner}</a>`;
      }
      return inner;
    })
    .join('');
}

function domToSegments(root: HTMLElement): RichTextSegment[] {
  const out: RichTextSegment[] = [];

  const walk = (
    node: Node,
    style: Omit<RichTextSegment, 'text'>
  ) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? '';
      if (txt) {
        out.push({ text: txt, ...style });
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') {
      out.push({ text: '\n', ...style });
      return;
    }

    const nextStyle: Omit<RichTextSegment, 'text'> = { ...style };
    if (tag === 'b' || tag === 'strong') nextStyle.bold = true;
    if (tag === 'i' || tag === 'em') nextStyle.italic = true;
    if (tag === 'u') nextStyle.underline = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') nextStyle.strike = true;
    if (tag === 'code') nextStyle.code = true;
    if (tag === 'mark') nextStyle.highlight = true;
    if (tag === 'a') {
      const pageIdAttr = el.getAttribute('data-page-id');
      const extHref = el.getAttribute('data-ext-href') || el.getAttribute('href');
      if (pageIdAttr && Number(pageIdAttr) > 0) {
        nextStyle.pageLinkId = Number(pageIdAttr);
      } else if (extHref && /^https?:\/\//i.test(extHref)) {
        nextStyle.href = extHref;
      }
    }

    el.childNodes.forEach((child) => walk(child, nextStyle));
  };

  root.childNodes.forEach((c) => walk(c, {}));
  if (out.length === 0) return [{ text: '' }];
  return out;
}

interface RichTextInputProps {
  resetKey: string;
  segments: RichTextSegment[];
  placeholder?: string;
  className?: string;
  focusTrigger?: number;
  onChangeSegments: (next: RichTextSegment[]) => void;
  onEnter?: () => void;
  onBackspaceEmpty?: () => void;
  onIndentDelta?: (delta: number) => void;
  onSlashTrigger?: (query: string) => void;
  onMarkdownShortcut?: (type: BlockType) => void;
  onOpenPageLink?: (noteId: number) => void;
  onOpenExternalUrl?: (url: string) => void;
}

const RichTextInput: React.FC<RichTextInputProps> = ({
  resetKey,
  segments,
  placeholder,
  className = '',
  focusTrigger,
  onChangeSegments,
  onEnter,
  onBackspaceEmpty,
  onIndentDelta,
  onSlashTrigger,
  onMarkdownShortcut,
  onOpenPageLink,
  onOpenExternalUrl,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastAppliedKey = useRef<string>('');

  useEffect(() => {
    if (!ref.current) return;
    if (lastAppliedKey.current !== resetKey) {
      ref.current.innerHTML = segmentsToHtml(segments);
      lastAppliedKey.current = resetKey;
    }
  }, [resetKey, segments]);

  useEffect(() => {
    if (focusTrigger && focusTrigger > 0 && ref.current) {
      ref.current.focus();
      const range = document.createRange();
      range.selectNodeContents(ref.current);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [focusTrigger]);

  const emitSync = () => {
    if (!ref.current) return;
    const nextSegs = domToSegments(ref.current);
    onChangeSegments(nextSegs);
  };

  const wrapSelectionWithTag = (tagName: 'code' | 'mark') => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !ref.current?.contains(sel.anchorNode)) return;
    const range = sel.getRangeAt(0);
    if (range.collapsed) return;
    const el = document.createElement(tagName);
    if (tagName === 'code') {
      el.className = 'px-1.5 py-0.5 rounded bg-surface-subtle font-mono text-[0.88em] text-primary-bright';
    } else {
      el.className = 'px-1 rounded bg-primary/35 text-on-surface';
    }
    try {
      range.surroundContents(el);
    } catch {
      const fragment = range.extractContents();
      el.appendChild(fragment);
      range.insertNode(el);
    }
    emitSync();
  };

  const handleInput = () => {
    if (!ref.current) return;
    const plain = ref.current.innerText.replace(/\u00a0/g, ' ');

    // Slash menu detection
    if (plain.startsWith('/')) {
      onSlashTrigger?.(plain.slice(1).trim().toLowerCase());
    } else {
      onSlashTrigger?.('');
    }

    // Markdown prefix shortcuts on space
    if (onMarkdownShortcut) {
      const shortcuts: Array<[RegExp, BlockType]> = [
        [/^###\s$/, 'heading_3'],
        [/^##\s$/, 'heading_2'],
        [/^#\s$/, 'heading_1'],
        [/^[-*]\s$/, 'bulleted_list'],
        [/^1\.\s$/, 'numbered_list'],
        [/^\[\s?\]\s$/, 'todo'],
        [/^>\s$/, 'quote'],
        [/^---\s?$/, 'divider'],
        [/^```\s?$/, 'code'],
      ];
      for (const [pattern, targetType] of shortcuts) {
        if (pattern.test(plain)) {
          ref.current.innerHTML = '';
          onChangeSegments([{ text: '' }]);
          onSlashTrigger?.('');
          onMarkdownShortcut(targetType);
          return;
        }
      }
    }

    emitSync();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        document.execCommand('bold');
        emitSync();
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        document.execCommand('italic');
        emitSync();
        return;
      }
      if (k === 'u') {
        e.preventDefault();
        document.execCommand('underline');
        emitSync();
        return;
      }
      if (k === 'e') {
        e.preventDefault();
        wrapSelectionWithTag('code');
        return;
      }
      if (e.shiftKey && k === 'h') {
        e.preventDefault();
        wrapSelectionWithTag('mark');
        return;
      }
    }

    if (e.key === 'Tab' && onIndentDelta) {
      e.preventDefault();
      onIndentDelta(e.shiftKey ? -1 : 1);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey && onEnter) {
      e.preventDefault();
      onEnter();
      return;
    }

    if (e.key === 'Backspace' && onBackspaceEmpty) {
      const currentText = ref.current?.innerText.trim() ?? '';
      if (!currentText) {
        e.preventDefault();
        onBackspaceEmpty();
      }
    }
  };

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      onInput={handleInput}
      onBlur={emitSync}
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        const link = target.closest('a');
        if (!link) return;
        e.preventDefault();
        const pageId = link.getAttribute('data-page-id');
        const extHref = link.getAttribute('data-ext-href') || link.getAttribute('href');
        if (pageId && Number(pageId) > 0) {
          onOpenPageLink?.(Number(pageId));
        } else if (extHref && /^https?:\/\//i.test(extHref)) {
          onOpenExternalUrl?.(extHref);
        }
      }}
      className={`outline-none focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-on-surface-muted/60 whitespace-pre-wrap break-words ${className}`}
    />
  );
};

// Lightweight deterministic syntax highlighter for Code Blocks
function tokenizeCodeLine(line: string, language: string): React.ReactNode[] {
  if (language === 'plaintext') return [line];
  const pattern =
    /(\/\/.*$|#.*$|--.*$)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`)|\b(const|let|var|function|return|import|from|export|interface|type|async|await|if|else|for|while|switch|case|break|class|extends|new|try|catch|def|elif|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|INTEGER|TEXT|PRIMARY|KEY|NOT|NULL|true|false|null|undefined)\b|\b(\d+(?:\.\d+)?)\b/gm;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let idx = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const [full, comment, str, kw, num] = match;
    let cls = 'text-on-surface';
    if (comment) cls = 'text-on-surface-muted italic';
    else if (str) cls = 'text-success';
    else if (kw) cls = 'text-primary-bright font-medium';
    else if (num) cls = 'text-warning';
    nodes.push(
      <span key={idx++} className={cls}>
        {full}
      </span>
    );
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes.length > 0 ? nodes : [' '];
}

const SLASH_ITEMS: Array<{
  type: BlockType;
  label: string;
  desc: string;
  badge: string;
  keywords: string;
}> = [
  { type: 'paragraph', label: 'Text', desc: 'Plain rich-text paragraph', badge: 'Aa', keywords: 'text paragraph' },
  { type: 'heading_1', label: 'Heading 1', desc: 'Large section heading', badge: 'H1', keywords: 'h1 heading title' },
  { type: 'heading_2', label: 'Heading 2', desc: 'Medium section heading', badge: 'H2', keywords: 'h2 heading' },
  { type: 'heading_3', label: 'Heading 3', desc: 'Small subsection heading', badge: 'H3', keywords: 'h3 heading' },
  { type: 'bulleted_list', label: 'Bulleted List', desc: 'Simple unordered list', badge: '•', keywords: 'bullet list ul' },
  { type: 'numbered_list', label: 'Numbered List', desc: 'Sequential list item', badge: '1.', keywords: 'numbered list ol' },
  { type: 'todo', label: 'To-do List', desc: 'Checkable task block', badge: '☑', keywords: 'todo check task' },
  { type: 'toggle', label: 'Toggle List', desc: 'Collapsible section', badge: '▸', keywords: 'toggle collapse' },
  { type: 'quote', label: 'Quote', desc: 'Styled quote block', badge: '❝', keywords: 'quote blockquote' },
  { type: 'callout', label: 'Callout', desc: 'Highlighted callout card', badge: '💡', keywords: 'callout box tip' },
  { type: 'code', label: 'Code Block', desc: 'Syntax-highlighted snippet', badge: '</>', keywords: 'code snippet sql ts' },
  { type: 'divider', label: 'Divider', desc: 'Horizontal separator line', badge: '—', keywords: 'divider hr line' },
  { type: 'table', label: 'Table', desc: 'Editable multi-column table', badge: '⊞', keywords: 'table grid spreadsheet' },
  { type: 'media', label: 'Image & Media', desc: 'Local image, video, audio or URL', badge: '🖼', keywords: 'image photo video audio media' },
  { type: 'file', label: 'File Attachment', desc: 'Attach PDF, docs, archives', badge: '📎', keywords: 'file pdf attachment upload' },
  { type: 'database_view', label: 'Database View', desc: 'Connected SQLite Table/Board view', badge: '🗃', keywords: 'database board kanban calendar' },
];

const MediaBlockRenderer: React.FC<{
  block: EditableBlock;
  noteId: number;
  onUpdateProps: (patch: Partial<NoteBlockProps>) => void;
  onPickMedia: () => void;
}> = ({ block, onUpdateProps, onPickMedia }) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState(block.props.url ?? '');

  useEffect(() => {
    let active = true;
    if (block.props.attachmentId) {
      void lifeosApi.readAttachmentDataUrl(block.props.attachmentId).then((res) => {
        if (!active) return;
        if (res.ok && res.data) {
          setDataUrl(res.data.dataUrl);
          setLoadErr(null);
        } else {
          setLoadErr(res.error ?? 'Could not load media.');
        }
      });
    } else {
      setDataUrl(null);
    }
    return () => {
      active = false;
    };
  }, [block.props.attachmentId]);

  const resolvedSrc = dataUrl || block.props.url || '';
  const mediaKind = block.props.mediaType ?? 'image';
  const widthPct = Math.max(40, Math.min(100, block.props.widthPercent ?? 100));

  return (
    <div className="rounded-lg bg-surface border border-outline p-4 flex flex-col gap-3">
      {resolvedSrc ? (
        <div className="flex flex-col gap-2">
          <div style={{ width: `${widthPct}%` }} className="max-w-full overflow-hidden rounded">
            {mediaKind === 'video' ? (
              <video src={resolvedSrc} controls className="w-full rounded border border-outline" />
            ) : mediaKind === 'audio' ? (
              <audio src={resolvedSrc} controls className="w-full" />
            ) : (
              <img
                src={resolvedSrc}
                alt={block.props.caption || 'Embedded media'}
                className="w-full rounded border border-outline object-contain max-h-[420px] bg-background"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <input
              type="text"
              value={block.props.caption ?? ''}
              onChange={(e) => onUpdateProps({ caption: e.target.value })}
              placeholder="Write a caption..."
              className="flex-1 min-w-[160px] bg-transparent border-0 p-0 text-body-sm text-on-surface-muted focus:ring-0 focus:outline-none"
            />
            <div className="flex items-center gap-2 text-label-sm text-on-surface-muted">
              <span>Size</span>
              <input
                type="range"
                min={40}
                max={100}
                step={5}
                value={widthPct}
                onChange={(e) => onUpdateProps({ widthPercent: Number(e.target.value) })}
                className="w-24 accent-primary"
              />
              <button
                type="button"
                onClick={onPickMedia}
                className="px-2.5 py-1 rounded bg-surface-elevated border border-outline text-label-sm text-on-surface hover:border-outline-purple"
              >
                Replace
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPickMedia}
              className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm hover:bg-primary-bright transition-colors"
            >
              Choose Image / Video / Audio File
            </button>
            <span className="text-body-sm text-on-surface-muted">or embed URL:</span>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="flex-1 min-w-[180px] rounded bg-surface-card border border-outline px-3 py-1 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (/^https?:\/\//i.test(urlInput.trim())) {
                  onUpdateProps({ url: urlInput.trim(), mediaType: 'image' });
                }
              }}
              className="px-3 py-1 rounded bg-surface-elevated border border-outline text-label-sm text-on-surface hover:border-outline-purple"
            >
              Embed
            </button>
          </div>
          {loadErr && <span className="text-body-sm text-error">{loadErr}</span>}
        </div>
      )}
    </div>
  );
};

interface NotionBlockEditorProps {
  note: NoteDTO;
  allNotes: NoteDTO[];
  blocks: EditableBlock[];
  onChangeBlocks: (next: EditableBlock[]) => void;
  onCreateTaskFromTodo: (title: string) => Promise<number>;
  onPickAttachment: (filterMode: 'media' | 'any') => Promise<{
    id: number;
    fileName: string;
    mimeType: string;
    byteSize: number;
    kind: 'image' | 'video' | 'audio' | 'file';
  } | null>;
  onOpenNote: (noteId: number) => void;
}

export const NotionBlockEditor: React.FC<NotionBlockEditorProps> = ({
  note,
  allNotes,
  blocks,
  onChangeBlocks,
  onCreateTaskFromTodo,
  onPickAttachment,
  onOpenNote,
}) => {
  const [slashTargetIdx, setSlashTargetIdx] = useState<number | null>(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [focusState, setFocusState] = useState<{ idx: number; tick: number } | null>(null);
  const [editingCodeIdx, setEditingCodeIdx] = useState<number | null>(null);
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);
  const [menuBlockIdx, setMenuBlockIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [pageLinkTargetIdx, setPageLinkTargetIdx] = useState<number | null>(null);
  const [urlPromptIdx, setUrlPromptIdx] = useState<number | null>(null);
  const [urlDraft, setUrlDraft] = useState('');

  const updateBlockAt = (idx: number, patch: Partial<EditableBlock>) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChangeBlocks(next);
  };

  const updatePropsAt = (idx: number, patch: Partial<NoteBlockProps>) => {
    const curr = blocks[idx];
    updateBlockAt(idx, { props: { ...curr.props, ...patch } });
  };

  const insertBlockAfter = (idx: number, type: BlockType = 'paragraph', indent = 0) => {
    const defaultProps: NoteBlockProps =
      type === 'todo'
        ? { checked: false }
        : type === 'toggle'
        ? { isOpen: true, details: [{ text: '' }] }
        : type === 'callout'
        ? { icon: '💡', tone: 'purple' }
        : type === 'code'
        ? { language: 'typescript' }
        : type === 'table'
        ? {
            hasHeader: true,
            rows: [
              ['Column 1', 'Column 2', 'Column 3'],
              ['Item A', 'Details', 'Ready'],
            ],
          }
        : type === 'database_view'
        ? { sourceType: 'custom', viewType: 'table' }
        : {};

    const created: EditableBlock = {
      clientKey: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      indent,
      richText: [{ text: '' }],
      props: defaultProps,
    };
    const next = [...blocks.slice(0, idx + 1), created, ...blocks.slice(idx + 1)];
    onChangeBlocks(next);
    setFocusState({ idx: idx + 1, tick: Date.now() });
    if (type === 'code') setEditingCodeIdx(idx + 1);
  };

  const convertBlockToType = (idx: number, targetType: BlockType, clearSlash = false) => {
    const curr = blocks[idx];
    const nextProps: NoteBlockProps = { ...curr.props };
    if (targetType === 'todo' && nextProps.checked === undefined) nextProps.checked = false;
    if (targetType === 'toggle' && nextProps.isOpen === undefined) {
      nextProps.isOpen = true;
      nextProps.details = nextProps.details ?? [{ text: '' }];
    }
    if (targetType === 'callout') {
      nextProps.icon = nextProps.icon ?? '💡';
      nextProps.tone = nextProps.tone ?? 'purple';
    }
    if (targetType === 'code') {
      nextProps.language = nextProps.language ?? 'typescript';
      setEditingCodeIdx(idx);
    }
    if (targetType === 'table' && !nextProps.rows) {
      nextProps.hasHeader = true;
      nextProps.rows = [
        ['Column 1', 'Column 2', 'Column 3'],
        ['', '', ''],
      ];
    }
    if (targetType === 'database_view') {
      nextProps.sourceType = nextProps.sourceType ?? 'custom';
      nextProps.viewType = nextProps.viewType ?? 'table';
    }

    const nextText = clearSlash ? [{ text: '' }] : curr.richText;
    updateBlockAt(idx, {
      type: targetType,
      richText: nextText,
      props: nextProps,
      clientKey: `${curr.clientKey}-${targetType}-${Date.now()}`,
    });
    setSlashTargetIdx(null);
    setSlashQuery('');
    setMenuBlockIdx(null);
    setFocusState({ idx, tick: Date.now() });
  };

  const deleteBlockAt = (idx: number) => {
    if (blocks.length <= 1) {
      updateBlockAt(0, { type: 'paragraph', richText: [{ text: '' }], props: {} });
      return;
    }
    const next = blocks.filter((_, i) => i !== idx);
    onChangeBlocks(next);
    setFocusState({ idx: Math.max(0, idx - 1), tick: Date.now() });
    setMenuBlockIdx(null);
  };

  const moveBlock = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= blocks.length || fromIdx === toIdx) return;
    const copy = [...blocks];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onChangeBlocks(copy);
    setMenuBlockIdx(null);
  };

  const filteredSlashItems = useMemo(() => {
    if (!slashQuery) return SLASH_ITEMS;
    return SLASH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(slashQuery) ||
        item.keywords.includes(slashQuery)
    );
  }, [slashQuery]);

  // Precompute contiguous numbered list counters
  const numberLabels = useMemo(() => {
    const counts: number[] = [];
    let current = 0;
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].type === 'numbered_list') {
        current += 1;
        counts.push(current);
      } else {
        current = 0;
        counts.push(0);
      }
    }
    return counts;
  }, [blocks]);

  const applyInlineCommand = (cmd: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    document.execCommand(cmd);
  };

  const handleLinkPageToBlock = (idx: number, targetNote: NoteDTO) => {
    const curr = blocks[idx];
    const seg: RichTextSegment = {
      text: `${targetNote.icon} ${targetNote.title}`,
      pageLinkId: targetNote.id,
    };
    const nextRich =
      curr.richText.length === 1 && !curr.richText[0].text
        ? [seg, { text: ' ' }]
        : [...curr.richText, { text: ' ' }, seg, { text: ' ' }];
    updateBlockAt(idx, {
      richText: nextRich,
      clientKey: `${curr.clientKey}-link-${Date.now()}`,
    });
    setPageLinkTargetIdx(null);
    setMenuBlockIdx(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Notion Rich-Text + Quick Insert Formatting Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-elevated border border-outline px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            title="Bold (Ctrl+B)"
            onMouseDown={(e) => {
              e.preventDefault();
              applyInlineCommand('bold');
            }}
            className="px-2 py-1 rounded text-label-sm font-bold text-on-surface-subtle hover:bg-surface-card hover:text-on-surface"
          >
            B
          </button>
          <button
            type="button"
            title="Italic (Ctrl+I)"
            onMouseDown={(e) => {
              e.preventDefault();
              applyInlineCommand('italic');
            }}
            className="px-2 py-1 rounded text-label-sm italic text-on-surface-subtle hover:bg-surface-card hover:text-on-surface"
          >
            I
          </button>
          <button
            type="button"
            title="Underline (Ctrl+U)"
            onMouseDown={(e) => {
              e.preventDefault();
              applyInlineCommand('underline');
            }}
            className="px-2 py-1 rounded text-label-sm underline text-on-surface-subtle hover:bg-surface-card hover:text-on-surface"
          >
            U
          </button>
          <button
            type="button"
            title="Strikethrough"
            onMouseDown={(e) => {
              e.preventDefault();
              applyInlineCommand('strikeThrough');
            }}
            className="px-2 py-1 rounded text-label-sm line-through text-on-surface-subtle hover:bg-surface-card hover:text-on-surface"
          >
            S
          </button>
          <span className="h-4 w-px bg-outline mx-1" />
          <span className="font-mono text-[11px] text-on-surface-muted">
            Type <code className="text-primary-bright">/</code> for blocks · <code className="text-primary-bright">Ctrl+E</code> code · <code className="text-primary-bright">Ctrl+Shift+H</code> highlight
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => insertBlockAfter(blocks.length - 1, 'todo')}
            className="px-2.5 py-1 rounded bg-surface border border-outline text-label-sm text-on-surface-subtle hover:border-outline-purple hover:text-on-surface"
          >
            + To-do
          </button>
          <button
            type="button"
            onClick={() => insertBlockAfter(blocks.length - 1, 'table')}
            className="px-2.5 py-1 rounded bg-surface border border-outline text-label-sm text-on-surface-subtle hover:border-outline-purple hover:text-on-surface"
          >
            + Table
          </button>
          <button
            type="button"
            onClick={() => insertBlockAfter(blocks.length - 1, 'code')}
            className="px-2.5 py-1 rounded bg-surface border border-outline text-label-sm text-on-surface-subtle hover:border-outline-purple hover:text-on-surface"
          >
            + Code
          </button>
          <button
            type="button"
            onClick={() => insertBlockAfter(blocks.length - 1, 'database_view')}
            className="px-2.5 py-1 rounded bg-surface border border-outline-purple text-label-sm text-primary-bright hover:bg-primary hover:text-on-primary transition-colors"
          >
            + Database View
          </button>
        </div>
      </div>

      {/* Block List */}
      <div className="flex flex-col gap-1.5">
        {blocks.map((block, idx) => {
          const indentPx = Math.min(3, block.indent) * 24;
          const plainLine = block.richText.map((s) => s.text).join('');

          const commonInputProps = {
            resetKey: block.clientKey,
            segments: block.richText,
            focusTrigger: focusState?.idx === idx ? focusState.tick : undefined,
            onChangeSegments: (nextSegs: RichTextSegment[]) =>
              updateBlockAt(idx, { richText: nextSegs }),
            onEnter: () => {
              const continueType: BlockType =
                (block.type === 'bulleted_list' ||
                  block.type === 'numbered_list' ||
                  block.type === 'todo') &&
                plainLine.trim()
                  ? block.type
                  : 'paragraph';
              if (
                (block.type === 'bulleted_list' ||
                  block.type === 'numbered_list' ||
                  block.type === 'todo') &&
                !plainLine.trim()
              ) {
                convertBlockToType(idx, 'paragraph', true);
                return;
              }
              insertBlockAfter(idx, continueType, block.indent);
            },
            onBackspaceEmpty: () => deleteBlockAt(idx),
            onIndentDelta: (delta: number) =>
              updateBlockAt(idx, {
                indent: Math.max(0, Math.min(3, block.indent + delta)),
              }),
            onSlashTrigger: (q: string) => {
              if (plainLine.startsWith('/')) {
                setSlashTargetIdx(idx);
                setSlashQuery(q);
              } else if (slashTargetIdx === idx) {
                setSlashTargetIdx(null);
                setSlashQuery('');
              }
            },
            onMarkdownShortcut: (targetType: BlockType) =>
              convertBlockToType(idx, targetType, true),
            onOpenPageLink: onOpenNote,
            onOpenExternalUrl: (url: string) => void lifeosApi.openExternalUrl(url),
          };

          const calloutToneClasses: Record<string, string> = {
            purple: 'bg-primary-container/40 border-outline-purple',
            info: 'bg-surface-elevated border-outline',
            tip: 'bg-surface-elevated border-success/40',
            warning: 'bg-surface-elevated border-warning/50',
          };

          return (
            <div
              key={block.clientKey}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) moveBlock(dragIdx, idx);
                setDragIdx(null);
              }}
              style={{ marginLeft: `${indentPx}px` }}
              className="group relative flex items-start gap-2 rounded-md px-1 py-1 hover:bg-surface-elevated/35 transition-colors"
            >
              {/* Left Block Handle Controls */}
              <div className="flex items-center gap-0.5 pt-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  title="Add block below"
                  onClick={() => insertBlockAfter(idx, 'paragraph')}
                  className="w-5 h-5 rounded text-on-surface-muted hover:text-primary-bright hover:bg-surface-elevated flex items-center justify-center text-xs"
                >
                  +
                </button>
                <button
                  type="button"
                  title="Block actions (drag to reorder)"
                  onClick={() => setMenuBlockIdx((curr) => (curr === idx ? null : idx))}
                  className="w-5 h-5 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated flex items-center justify-center text-[11px] cursor-grab"
                >
                  ⋮⋮
                </button>
              </div>

              {/* Block Body */}
              <div className="flex-1 min-w-0 relative">
                {block.type === 'heading_1' && (
                  <RichTextInput
                    {...commonInputProps}
                    placeholder="Heading 1"
                    className="font-headline text-headline-lg text-on-surface pt-2"
                  />
                )}

                {block.type === 'heading_2' && (
                  <RichTextInput
                    {...commonInputProps}
                    placeholder="Heading 2"
                    className="font-headline text-headline-md text-on-surface pt-1.5"
                  />
                )}

                {block.type === 'heading_3' && (
                  <RichTextInput
                    {...commonInputProps}
                    placeholder="Heading 3"
                    className="font-title text-title-md font-semibold text-on-surface pt-1"
                  />
                )}

                {block.type === 'paragraph' && (
                  <RichTextInput
                    {...commonInputProps}
                    placeholder="Write, type '/' for blocks, or '#' for headings..."
                    className="font-body text-body-lg text-on-surface-subtle leading-relaxed"
                  />
                )}

                {block.type === 'bulleted_list' && (
                  <div className="flex items-start gap-2.5">
                    <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-primary-bright shrink-0" />
                    <RichTextInput
                      {...commonInputProps}
                      placeholder="List item"
                      className="flex-1 font-body text-body-lg text-on-surface-subtle leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'numbered_list' && (
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 font-mono text-body-md text-primary-bright shrink-0 min-w-[20px]">
                      {numberLabels[idx]}.
                    </span>
                    <RichTextInput
                      {...commonInputProps}
                      placeholder="Numbered item"
                      className="flex-1 font-body text-body-lg text-on-surface-subtle leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'todo' && (
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(block.props.checked)}
                      onChange={(e) => updatePropsAt(idx, { checked: e.target.checked })}
                      className="mt-1.5 rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                    />
                    <RichTextInput
                      {...commonInputProps}
                      placeholder="To-do item"
                      className={`flex-1 font-body text-body-lg leading-relaxed ${
                        block.props.checked
                          ? 'line-through text-on-surface-muted'
                          : 'text-on-surface'
                      }`}
                    />
                    {plainLine.trim() && !block.props.syncedTaskId && (
                      <button
                        type="button"
                        onClick={async () => {
                          const taskId = await onCreateTaskFromTodo(plainLine.trim());
                          updatePropsAt(idx, { syncedTaskId: taskId });
                        }}
                        className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded bg-surface-elevated border border-outline text-[11px] font-label text-primary-bright hover:border-outline-purple transition-opacity shrink-0"
                      >
                        → Sync Task
                      </button>
                    )}
                    {block.props.syncedTaskId && (
                      <span className="px-2 py-0.5 rounded bg-primary-container text-[11px] font-mono text-on-primary-container shrink-0">
                        Task #{block.props.syncedTaskId}
                      </span>
                    )}
                  </div>
                )}

                {block.type === 'toggle' && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => updatePropsAt(idx, { isOpen: !block.props.isOpen })}
                        className="mt-1 text-primary-bright hover:text-on-surface transition-transform"
                        style={{
                          transform: block.props.isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                        }}
                      >
                        ▸
                      </button>
                      <RichTextInput
                        {...commonInputProps}
                        placeholder="Toggle heading..."
                        className="flex-1 font-title text-title-md text-on-surface"
                      />
                    </div>
                    {block.props.isOpen && (
                      <div className="ml-6 pl-3 border-l border-outline-purple/60">
                        <RichTextInput
                          resetKey={`${block.clientKey}-details`}
                          segments={block.props.details ?? [{ text: '' }]}
                          placeholder="Toggle body content..."
                          className="font-body text-body-md text-on-surface-muted leading-relaxed"
                          onChangeSegments={(nextDetails) =>
                            updatePropsAt(idx, { details: nextDetails })
                          }
                          onOpenPageLink={onOpenNote}
                          onOpenExternalUrl={(url) => void lifeosApi.openExternalUrl(url)}
                        />
                      </div>
                    )}
                  </div>
                )}

                {block.type === 'quote' && (
                  <div className="border-l-2 border-primary-bright pl-4 py-1">
                    <RichTextInput
                      {...commonInputProps}
                      placeholder="Quote..."
                      className="font-body text-body-lg italic text-on-surface leading-relaxed"
                    />
                  </div>
                )}

                {block.type === 'callout' && (
                  <div
                    className={`rounded-md border p-3.5 flex items-start gap-3 ${
                      calloutToneClasses[block.props.tone ?? 'purple']
                    }`}
                  >
                    <button
                      type="button"
                      title="Cycle callout icon"
                      onClick={() => {
                        const icons = ['💡', '⚡', '📌', '⚠️', '✨'];
                        const next =
                          icons[(icons.indexOf(block.props.icon ?? '💡') + 1) % icons.length];
                        updatePropsAt(idx, { icon: next });
                      }}
                      className="text-lg leading-none pt-0.5 hover:scale-110 transition-transform"
                    >
                      {block.props.icon ?? '💡'}
                    </button>
                    <RichTextInput
                      {...commonInputProps}
                      placeholder="Callout text..."
                      className="flex-1 font-body text-body-md text-on-surface leading-relaxed"
                    />
                    <select
                      aria-label="Callout style"
                      value={block.props.tone ?? 'purple'}
                      onChange={(e) =>
                        updatePropsAt(idx, {
                          tone: e.target.value as 'purple' | 'info' | 'tip' | 'warning',
                        })
                      }
                      className="rounded bg-surface border border-outline px-2 py-0.5 text-[11px] text-on-surface-muted focus:outline-none"
                    >
                      <option value="purple">Violet</option>
                      <option value="info">Slate</option>
                      <option value="tip">Success</option>
                      <option value="warning">Alert</option>
                    </select>
                  </div>
                )}

                {block.type === 'code' && (
                  <div className="rounded-md bg-surface border border-outline overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-surface-elevated border-b border-outline">
                      <select
                        aria-label="Code language"
                        value={block.props.language ?? 'typescript'}
                        onChange={(e) => updatePropsAt(idx, { language: e.target.value })}
                        className="rounded bg-surface border border-outline px-2 py-0.5 font-mono text-[11px] text-primary-bright focus:outline-none"
                      >
                        <option value="typescript">TypeScript</option>
                        <option value="javascript">JavaScript</option>
                        <option value="python">Python</option>
                        <option value="sql">SQL</option>
                        <option value="json">JSON</option>
                        <option value="bash">Bash</option>
                        <option value="css">CSS</option>
                        <option value="plaintext">Plain Text</option>
                      </select>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCodeIdx(editingCodeIdx === idx ? null : idx)}
                          className="font-label text-[11px] text-on-surface-muted hover:text-on-surface"
                        >
                          {editingCodeIdx === idx ? 'Highlight View' : 'Edit Code'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(plainLine);
                            setCopiedCodeIdx(idx);
                            window.setTimeout(() => setCopiedCodeIdx(null), 1500);
                          }}
                          className="font-label text-[11px] text-primary-bright hover:underline"
                        >
                          {copiedCodeIdx === idx ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    {editingCodeIdx === idx ? (
                      <textarea
                        value={plainLine}
                        onChange={(e) => updateBlockAt(idx, { richText: [{ text: e.target.value }] })}
                        onKeyDown={(e) => {
                          if (e.key === 'Tab') {
                            e.preventDefault();
                            const ta = e.currentTarget;
                            const start = ta.selectionStart;
                            const end = ta.selectionEnd;
                            const nextVal =
                              plainLine.slice(0, start) + '  ' + plainLine.slice(end);
                            updateBlockAt(idx, { richText: [{ text: nextVal }] });
                          }
                        }}
                        rows={Math.max(3, plainLine.split('\n').length + 1)}
                        placeholder="// Write code..."
                        className="w-full bg-surface p-3.5 font-mono text-mono-md text-on-surface border-0 focus:ring-0 focus:outline-none resize-y"
                      />
                    ) : (
                      <pre
                        onClick={() => setEditingCodeIdx(idx)}
                        className="p-3.5 font-mono text-mono-md overflow-x-auto cursor-text leading-relaxed"
                      >
                        {(plainLine || '// Click to edit code...').split('\n').map((line, lIdx) => (
                          <div key={lIdx}>
                            {tokenizeCodeLine(line, block.props.language ?? 'typescript')}
                          </div>
                        ))}
                      </pre>
                    )}
                  </div>
                )}

                {block.type === 'divider' && <hr className="my-2 border-outline" />}

                {block.type === 'table' && (
                  <div className="rounded-md bg-surface border border-outline p-3 flex flex-col gap-2 overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <tbody>
                        {(block.props.rows ?? [['Col 1', 'Col 2'], ['', '']]).map((row, rIdx) => {
                          const isHeader = Boolean(block.props.hasHeader) && rIdx === 0;
                          return (
                            <tr key={rIdx} className="border-b border-outline/70 last:border-b-0">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`border-r border-outline/70 last:border-r-0 p-1.5 min-w-[110px] ${
                                    isHeader ? 'bg-surface-elevated font-semibold text-on-surface' : ''
                                  }`}
                                >
                                  <input
                                    type="text"
                                    value={cell}
                                    onChange={(e) => {
                                      const nextRows = (block.props.rows ?? []).map((r, ri) =>
                                        ri === rIdx
                                          ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                          : r
                                      );
                                      updatePropsAt(idx, { rows: nextRows });
                                    }}
                                    placeholder={isHeader ? `Header ${cIdx + 1}` : 'Cell...'}
                                    className="w-full bg-transparent border-0 p-0 text-body-sm text-on-surface focus:ring-0 focus:outline-none"
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-label text-on-surface-muted pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const rows = block.props.rows ?? [['Col 1', 'Col 2']];
                          const cols = rows[0]?.length || 2;
                          updatePropsAt(idx, { rows: [...rows, Array(cols).fill('')] });
                        }}
                        className="px-2 py-0.5 rounded bg-surface-elevated border border-outline hover:text-on-surface"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const rows = block.props.rows ?? [['Col 1']];
                          updatePropsAt(idx, {
                            rows: rows.map((r, rIdx) => [
                              ...r,
                              rIdx === 0 ? `Col ${r.length + 1}` : '',
                            ]),
                          });
                        }}
                        className="px-2 py-0.5 rounded bg-surface-elevated border border-outline hover:text-on-surface"
                      >
                        + Column
                      </button>
                      {(block.props.rows?.length ?? 0) > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePropsAt(idx, { rows: (block.props.rows ?? []).slice(0, -1) })
                          }
                          className="px-2 py-0.5 rounded bg-surface-elevated border border-outline hover:text-error"
                        >
                          - Row
                        </button>
                      )}
                      {((block.props.rows?.[0]?.length ?? 0) > 1) && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePropsAt(idx, {
                              rows: (block.props.rows ?? []).map((r) => r.slice(0, -1)),
                            })
                          }
                          className="px-2 py-0.5 rounded bg-surface-elevated border border-outline hover:text-error"
                        >
                          - Column
                        </button>
                      )}
                      <label className="inline-flex items-center gap-1 ml-auto cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(block.props.hasHeader)}
                          onChange={(e) => updatePropsAt(idx, { hasHeader: e.target.checked })}
                          className="rounded bg-surface border-outline-purple text-primary"
                        />
                        <span>Header Row</span>
                      </label>
                    </div>
                  </div>
                )}

                {block.type === 'media' && (
                  <MediaBlockRenderer
                    block={block}
                    noteId={note.id}
                    onUpdateProps={(patch) => updatePropsAt(idx, patch)}
                    onPickMedia={async () => {
                      const att = await onPickAttachment('media');
                      if (att) {
                        updatePropsAt(idx, {
                          attachmentId: att.id,
                          fileName: att.fileName,
                          mimeType: att.mimeType,
                          mediaType: att.kind === 'video' ? 'video' : att.kind === 'audio' ? 'audio' : 'image',
                        });
                      }
                    }}
                  />
                )}

                {block.type === 'file' && (
                  <div className="rounded-md bg-surface border border-outline p-3.5 flex items-center justify-between gap-3">
                    {block.props.attachmentId ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void lifeosApi.openAttachmentInOs(block.props.attachmentId!)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1 hover:text-primary-bright transition-colors"
                        >
                          <AppIcon name="description" size={18} className="text-primary-bright shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-body-md text-on-surface truncate">
                              {block.props.fileName ?? 'Attached File'}
                            </span>
                            <span className="font-mono text-mono-sm text-on-surface-muted">
                              {block.props.fileSize
                                ? `${Math.max(1, Math.round(block.props.fileSize / 1024))} KB`
                                : 'Local vault'}{' '}
                              · Click to open in Windows
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const att = await onPickAttachment('any');
                            if (att) {
                              updatePropsAt(idx, {
                                attachmentId: att.id,
                                fileName: att.fileName,
                                fileSize: att.byteSize,
                                mimeType: att.mimeType,
                              });
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-surface-elevated border border-outline text-label-sm text-on-surface-muted hover:text-on-surface"
                        >
                          Replace
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const att = await onPickAttachment('any');
                          if (att) {
                            updatePropsAt(idx, {
                              attachmentId: att.id,
                              fileName: att.fileName,
                              fileSize: att.byteSize,
                              mimeType: att.mimeType,
                            });
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-surface-elevated border border-outline-purple font-label text-label-sm text-primary-bright hover:bg-primary hover:text-on-primary transition-colors"
                      >
                        📎 Choose File to Attach (PDF, DOCX, Code, Archive...)
                      </button>
                    )}
                  </div>
                )}

                {block.type === 'database_view' && (
                  <WorkspaceDatabaseView
                    compact
                    sourceType={block.props.sourceType ?? 'custom'}
                    databaseId={block.props.databaseId}
                    viewType={(block.props.viewType as WorkspaceDatabaseViewType) ?? 'table'}
                    onChangeView={(nextView) => updatePropsAt(idx, { viewType: nextView })}
                    onChangeSource={(src, dbId) =>
                      updatePropsAt(idx, { sourceType: src, databaseId: dbId })
                    }
                    onOpenNote={onOpenNote}
                  />
                )}

                {/* Slash Command Popover */}
                {slashTargetIdx === idx && (
                  <div className="absolute left-0 top-full mt-1 w-80 max-h-72 overflow-y-auto rounded-lg bg-surface-card border border-outline-purple shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-1.5 z-30 flex flex-col gap-0.5">
                    <span className="px-2.5 py-1 font-label text-[11px] uppercase tracking-wider text-on-surface-muted">
                      Insert Block {slashQuery ? `· "${slashQuery}"` : ''}
                    </span>
                    {filteredSlashItems.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          convertBlockToType(idx, item.type, true);
                        }}
                        className="flex items-center gap-3 px-2.5 py-1.5 rounded hover:bg-surface-elevated text-left transition-colors"
                      >
                        <span className="w-7 h-7 rounded bg-surface border border-outline flex items-center justify-center font-mono text-xs text-primary-bright shrink-0">
                          {item.badge}
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-sm text-on-surface">
                            {item.label}
                          </span>
                          <span className="text-[11px] text-on-surface-muted truncate">
                            {item.desc}
                          </span>
                        </div>
                      </button>
                    ))}
                    {filteredSlashItems.length === 0 && (
                      <span className="px-3 py-2 text-body-sm text-on-surface-muted">
                        No matching block
                      </span>
                    )}
                  </div>
                )}

                {/* Block Context Menu */}
                {menuBlockIdx === idx && (
                  <div className="absolute left-0 top-full mt-1 w-64 rounded-lg bg-surface-card border border-outline-purple shadow-[0_12px_32px_rgba(0,0,0,0.65)] p-2 z-30 flex flex-col gap-1 text-body-sm">
                    <div className="flex items-center justify-between px-2 pb-1 border-b border-outline">
                      <span className="font-label text-label-sm text-on-surface-muted">
                        Block Actions
                      </span>
                      <button
                        type="button"
                        onClick={() => setMenuBlockIdx(null)}
                        className="text-on-surface-muted hover:text-on-surface"
                      >
                        ×
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, idx - 1)}
                      disabled={idx === 0}
                      className="text-left px-2 py-1 rounded hover:bg-surface-elevated disabled:opacity-40"
                    >
                      ↑ Move Up
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, idx + 1)}
                      disabled={idx === blocks.length - 1}
                      className="text-left px-2 py-1 rounded hover:bg-surface-elevated disabled:opacity-40"
                    >
                      ↓ Move Down
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageLinkTargetIdx((curr) => (curr === idx ? null : idx))}
                      className="text-left px-2 py-1 rounded hover:bg-surface-elevated text-primary-bright"
                    >
                      ↗ Link to Page (Backlink)
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrlPromptIdx((curr) => (curr === idx ? null : idx))}
                      className="text-left px-2 py-1 rounded hover:bg-surface-elevated"
                    >
                      🔗 Add External Link
                    </button>
                    <select
                      aria-label="Turn block into"
                      value={block.type}
                      onChange={(e) => convertBlockToType(idx, e.target.value as BlockType)}
                      className="mt-1 rounded bg-surface border border-outline px-2 py-1 text-label-sm text-on-surface focus:outline-none"
                    >
                      {SLASH_ITEMS.map((item) => (
                        <option key={item.type} value={item.type}>
                          Turn into: {item.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => deleteBlockAt(idx)}
                      className="text-left px-2 py-1 rounded hover:bg-surface-elevated text-error mt-1 border-t border-outline pt-1.5"
                    >
                      Delete Block
                    </button>

                    {pageLinkTargetIdx === idx && (
                      <div className="mt-1 pt-1 border-t border-outline max-h-36 overflow-y-auto flex flex-col gap-0.5">
                        {allNotes
                          .filter((n) => n.id !== note.id)
                          .map((candidate) => (
                            <button
                              key={candidate.id}
                              type="button"
                              onClick={() => handleLinkPageToBlock(idx, candidate)}
                              className="text-left px-2 py-1 rounded text-label-sm hover:bg-surface-elevated truncate"
                            >
                              {candidate.icon} {candidate.title}
                            </button>
                          ))}
                      </div>
                    )}

                    {urlPromptIdx === idx && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const href = urlDraft.trim();
                          if (/^https?:\/\//i.test(href)) {
                            const curr = blocks[idx];
                            const seg: RichTextSegment = { text: href, href };
                            updateBlockAt(idx, {
                              richText:
                                curr.richText.length === 1 && !curr.richText[0].text
                                  ? [seg]
                                  : [...curr.richText, { text: ' ' }, seg],
                              clientKey: `${curr.clientKey}-url-${Date.now()}`,
                            });
                            setUrlDraft('');
                            setUrlPromptIdx(null);
                            setMenuBlockIdx(null);
                          }
                        }}
                        className="mt-1 pt-1 border-t border-outline flex gap-1"
                      >
                        <input
                          type="url"
                          value={urlDraft}
                          onChange={(e) => setUrlDraft(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 rounded bg-surface border border-outline px-2 py-1 text-xs text-on-surface"
                        />
                        <button
                          type="submit"
                          className="px-2 py-1 rounded bg-primary text-on-primary text-xs"
                        >
                          Add
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Quick-Add Block Bar */}
      <button
        type="button"
        onClick={() => insertBlockAfter(blocks.length - 1, 'paragraph')}
        className="w-full py-3 rounded-md border border-dashed border-outline hover:border-outline-purple text-left px-4 font-body text-body-sm text-on-surface-muted hover:text-on-surface transition-colors"
      >
        + Click to add a block or press <code className="text-primary-bright">/</code> inside any block...
      </button>
    </div>
  );
};
