import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { NoteDTO, WorkspaceDatabaseViewType } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import {
  blocksToEditable,
  type EditableBlock,
  NotionBlockEditor,
} from '../components/NotionBlockEditor';
import { WorkspaceDatabaseView } from '../components/WorkspaceDatabaseView';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';

function formatNoteTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

interface SummarySection {
  heading?: string;
  bullets: string[];
}

function parseSummarySections(raw: string): SummarySection[] {
  const lines = raw
    .replace(/\*\*/g, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: SummarySection[] = [];
  let current: SummarySection = { bullets: [] };

  for (const line of lines) {
    const isBullet = /^(?:[•\-*]|\d+\.)\s+/.test(line);
    if (!isBullet && line.endsWith(':') && line.length <= 40) {
      if (current.heading || current.bullets.length > 0) {
        sections.push(current);
      }
      current = { heading: line.slice(0, -1), bullets: [] };
    } else {
      const cleaned = line.replace(/^(?:[•\-*]|\d+\.)\s+/, '').trim();
      if (cleaned) current.bullets.push(cleaned);
    }
  }
  if (current.heading || current.bullets.length > 0) {
    sections.push(current);
  }
  return sections;
}

function renderBulletText(text: string): React.ReactNode {
  const colonIdx = text.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 36) {
    const label = text.slice(0, colonIdx).trim();
    const detail = text.slice(colonIdx + 1).trim();
    if (detail) {
      return (
        <>
          <span className="font-semibold text-on-surface">{label}:</span>{' '}
          <span className="text-on-surface-subtle">{detail}</span>
        </>
      );
    }
  }
  return <span className="text-on-surface-subtle">{text}</span>;
}

const PAGE_ICONS = ['📄', '🧠', '📚', '🚀', '💡', '📌', '🔬', '🛠️', '🎯', '📝'];

export const NotesPage: React.FC = () => {
  const {
    data,
    createNote,
    updateNote,
    saveNoteBlocks,
    deleteNote,
    createTask,
    pickAndSaveAttachment,
    createWorkspaceDatabase,
    updateWorkspaceDatabase,
    deleteWorkspaceDatabase,
  } = useLifeOS();

  const notes = data?.notes ?? [];
  const databases = data?.workspaceDatabases ?? [];

  const [workspaceMode, setWorkspaceMode] = useState<'pages' | 'databases'>('pages');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [selectedDbId, setSelectedDbId] = useState<number | null>(null);
  const [expandedParents, setExpandedParents] = useState<Record<number, boolean>>({});
  const [iconMenuOpen, setIconMenuOpen] = useState(false);

  const [titleDraft, setTitleDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState('General');
  const [blocksDraft, setBlocksDraft] = useState<EditableBlock[]>([]);
  const [saveState, setSaveState] = useState<'Saved to SQLite' | 'Saving...'>('Saved to SQLite');

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [newDbTitle, setNewDbTitle] = useState('');
  const [addingDb, setAddingDb] = useState(false);

  const metaTimerRef = useRef<number | null>(null);
  const blocksTimerRef = useRef<number | null>(null);
  const loadedNoteKeyRef = useRef<string>('');

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const activeNote =
    filteredNotes.find((n) => n.id === selectedNoteId) ??
    notes.find((n) => n.id === selectedNoteId) ??
    filteredNotes[0] ??
    null;

  const activeDb =
    databases.find((d) => d.id === selectedDbId) ?? databases[0] ?? null;

  useEffect(() => {
    if (!activeNote) return;
    const key = `${activeNote.id}`;
    if (loadedNoteKeyRef.current !== key) {
      loadedNoteKeyRef.current = key;
      setTitleDraft(activeNote.title);
      setCategoryDraft(activeNote.category);
      setBlocksDraft(blocksToEditable(activeNote.blocks ?? []));
      setAiSummary(null);
      setSummaryError(null);
      setCopiedSummary(false);
      setIconMenuOpen(false);
    }
  }, [activeNote?.id, activeNote]);

  const breadcrumbs = useMemo(() => {
    if (!activeNote) return [];
    const trail: NoteDTO[] = [];
    const visited = new Set<number>();
    let curr: NoteDTO | undefined = activeNote;
    while (curr && !visited.has(curr.id)) {
      visited.add(curr.id);
      trail.unshift(curr);
      curr = curr.parentId ? notes.find((n) => n.id === curr!.parentId) : undefined;
    }
    return trail;
  }, [activeNote, notes]);

  const favoriteNotes = useMemo(
    () => notes.filter((n) => n.isFavorite),
    [notes]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<number | null, NoteDTO[]>();
    for (const n of filteredNotes) {
      const key = n.parentId && notes.some((p) => p.id === n.parentId) ? n.parentId : null;
      const list = map.get(key) ?? [];
      list.push(n);
      map.set(key, list);
    }
    return map;
  }, [filteredNotes, notes]);

  const scheduleMetaSave = (noteId: number, nextTitle: string, nextCategory: string) => {
    setSaveState('Saving...');
    if (metaTimerRef.current) window.clearTimeout(metaTimerRef.current);
    metaTimerRef.current = window.setTimeout(async () => {
      await updateNote({
        id: noteId,
        title: nextTitle.trim() || 'Untitled Page',
        category: nextCategory.trim() || 'General',
      });
      setSaveState('Saved to SQLite');
    }, 350);
  };

  const scheduleBlocksSave = (noteId: number, nextBlocks: EditableBlock[]) => {
    setBlocksDraft(nextBlocks);
    setSaveState('Saving...');
    if (blocksTimerRef.current) window.clearTimeout(blocksTimerRef.current);
    blocksTimerRef.current = window.setTimeout(async () => {
      await saveNoteBlocks({
        noteId,
        blocks: nextBlocks.map((b) => ({
          type: b.type,
          indent: b.indent,
          richText: b.richText,
          props: b.props,
        })),
      });
      setSaveState('Saved to SQLite');
    }, 350);
  };

  const flushPendingSaves = async () => {
    if (!activeNote) return;
    if (metaTimerRef.current) {
      window.clearTimeout(metaTimerRef.current);
      metaTimerRef.current = null;
      await updateNote({
        id: activeNote.id,
        title: titleDraft.trim() || 'Untitled Page',
        category: categoryDraft.trim() || 'General',
      });
    }
    if (blocksTimerRef.current) {
      window.clearTimeout(blocksTimerRef.current);
      blocksTimerRef.current = null;
      await saveNoteBlocks({
        noteId: activeNote.id,
        blocks: blocksDraft.map((b) => ({
          type: b.type,
          indent: b.indent,
          richText: b.richText,
          props: b.props,
        })),
      });
    }
    setSaveState('Saved to SQLite');
  };

  const handleOpenNote = async (noteId: number) => {
    await flushPendingSaves();
    setWorkspaceMode('pages');
    setSelectedNoteId(noteId);
  };

  const handleCreateNote = async (parentId: number | null = null) => {
    await flushPendingSaves();
    const created = await createNote({
      parentId,
      title: parentId ? 'Untitled Sub-page' : 'Untitled Page',
      icon: '📄',
      category: parentId ? 'Sub-page' : 'General',
      tags: ['Desktop'],
      content: '',
    });
    if (parentId) {
      setExpandedParents((prev) => ({ ...prev, [parentId]: true }));
    }
    setWorkspaceMode('pages');
    setSelectedNoteId(created.id);
  };

  const handleSummarize = async () => {
    if (!activeNote || summarizing) return;
    await flushPendingSaves();
    const plainPreview = blocksDraft
      .map((b) => b.richText.map((s) => s.text).join(''))
      .join('')
      .trim();
    if (!plainPreview) {
      setSummaryError('Write some note content before summarizing.');
      return;
    }

    setSummarizing(true);
    setSummaryError(null);
    setCopiedSummary(false);
    try {
      const res = await lifeosApi.summarizeNote(activeNote.id);
      if (res.ok && res.data) {
        setAiSummary(res.data);
      } else {
        setSummaryError(res.error ?? 'Failed to summarize note.');
      }
    } finally {
      setSummarizing(false);
    }
  };

  const handleCopySummary = async () => {
    if (!aiSummary) return;
    await navigator.clipboard.writeText(aiSummary);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2000);
  };

  const summarySections = useMemo(
    () => (aiSummary ? parseSummarySections(aiSummary) : []),
    [aiSummary]
  );

  const renderPageTree = (parentId: number | null, depth = 0): React.ReactNode => {
    const items = childrenByParent.get(parentId) ?? [];
    return items.map((note) => {
      const active = workspaceMode === 'pages' && activeNote?.id === note.id;
      const children = childrenByParent.get(note.id) ?? [];
      const hasChildren = children.length > 0;
      const isExpanded = expandedParents[note.id] ?? true;

      return (
        <div key={note.id} className="flex flex-col gap-1">
          <div
            style={{ paddingLeft: `${depth * 14}px` }}
            className="group flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() =>
                hasChildren &&
                setExpandedParents((prev) => ({ ...prev, [note.id]: !isExpanded }))
              }
              className={`w-4 h-4 text-[10px] flex items-center justify-center rounded ${
                hasChildren
                  ? 'text-on-surface-muted hover:text-on-surface'
                  : 'opacity-0 pointer-events-none'
              }`}
            >
              {isExpanded ? '▾' : '▸'}
            </button>
            <button
              type="button"
              onClick={() => void handleOpenNote(note.id)}
              className={`flex-1 min-w-0 text-left rounded-md border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors duration-state-change ${
                active
                  ? 'bg-surface-card border-outline-purple shadow-[0_0_16px_rgba(115,46,228,0.16)]'
                  : 'bg-surface-card border-outline hover:border-outline-purple'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm shrink-0">{note.icon || '📄'}</span>
                <div className="flex flex-col min-w-0">
                  <span
                    className={`font-title text-body-md truncate ${
                      active ? 'text-primary-bright' : 'text-on-surface'
                    }`}
                  >
                    {note.title}
                  </span>
                  <span className="font-label text-[11px] text-on-surface-muted truncate">
                    {note.category} · {note.blocks?.length ?? 0} blocks
                  </span>
                </div>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums shrink-0">
                {formatNoteTime(note.updatedAt)}
              </span>
            </button>
            <button
              type="button"
              title="Add sub-page"
              onClick={() => void handleCreateNote(note.id)}
              className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded bg-surface-elevated border border-outline text-on-surface-muted hover:text-primary-bright flex items-center justify-center text-xs transition-opacity shrink-0"
            >
              +
            </button>
          </div>
          {hasChildren && isExpanded && renderPageTree(note.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <DesktopShell
      title="Notes"
      subtitle={`${notes.length} block pages · ${databases.length} connected SQLite databases`}
      headerRight={
        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-full bg-surface-card border border-outline p-0.5">
            <button
              type="button"
              onClick={() => setWorkspaceMode('pages')}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                workspaceMode === 'pages'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Pages
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('databases')}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                workspaceMode === 'databases'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Databases
            </button>
          </div>
          <Button variant="primary" onClick={() => void handleCreateNote(null)}>
            <AppIcon name="edit_square" size={18} />
            <span className="font-label text-label-lg">New Page</span>
          </Button>
        </div>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Left Navigation Tree: Search + Favorites + Pages + Databases */}
        <section className="col-span-4 flex flex-col gap-4">
          <div className="relative flex items-center">
            <AppIcon
              name="search"
              size={18}
              className="text-on-surface-muted absolute left-3.5 pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter pages & blocks..."
              className="w-full rounded-full bg-surface-card border border-outline pl-10 pr-4 py-2 text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
            />
          </div>

          {favoriteNotes.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted px-1">
                Favorites
              </span>
              {favoriteNotes.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => void handleOpenNote(fav.id)}
                  className="text-left rounded-md bg-surface-card border border-outline hover:border-outline-purple px-3 py-1.5 flex items-center gap-2 text-body-sm text-on-surface transition-colors"
                >
                  <span>{fav.icon || '📄'}</span>
                  <span className="truncate flex-1">{fav.title}</span>
                  <span className="text-warning text-xs">★</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted px-1">
              Workspace Pages
            </span>
            {renderPageTree(null, 0)}
            {filteredNotes.length === 0 && (
              <div className="rounded-md bg-surface-card border border-outline p-4 text-body-sm text-on-surface-muted">
                No pages match your search.
              </div>
            )}
          </div>

          {/* Connected SQLite Databases */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-outline">
            <div className="flex items-center justify-between px-1">
              <span className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted">
                Connected Databases
              </span>
              <button
                type="button"
                onClick={() => setAddingDb((v) => !v)}
                className="font-label text-label-sm text-primary-bright hover:underline"
              >
                + New DB
              </button>
            </div>

            {addingDb && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newDbTitle.trim()) return;
                  const created = await createWorkspaceDatabase({
                    title: newDbTitle.trim(),
                    defaultView: 'table',
                  });
                  setNewDbTitle('');
                  setAddingDb(false);
                  setSelectedDbId(created.id);
                  setWorkspaceMode('databases');
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={newDbTitle}
                  onChange={(e) => setNewDbTitle(e.target.value)}
                  placeholder="Database title..."
                  className="flex-1 rounded bg-surface-card border border-outline px-2.5 py-1 text-body-sm text-on-surface focus:outline-none"
                />
                <Button variant="primary" type="submit" className="!px-3 !py-1 text-label-sm">
                  Create
                </Button>
              </form>
            )}

            {databases.map((dbItem) => {
              const selected = workspaceMode === 'databases' && activeDb?.id === dbItem.id;
              return (
                <div key={dbItem.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDbId(dbItem.id);
                      setWorkspaceMode('databases');
                    }}
                    className={`flex-1 text-left rounded-md border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-surface-card border-outline-purple text-primary-bright'
                        : 'bg-surface-card border-outline text-on-surface hover:border-outline-purple'
                    }`}
                  >
                    <span className="truncate text-body-sm">
                      {dbItem.icon} {dbItem.title}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-muted">
                      {dbItem.rows.length} rows
                    </span>
                  </button>
                  {databases.length > 1 && (
                    <button
                      type="button"
                      aria-label="Delete database"
                      onClick={() => void deleteWorkspaceDatabase(dbItem.id)}
                      className="text-on-surface-muted hover:text-error p-1"
                    >
                      <AppIcon name="trash" size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Canvas: Notion Page Editor OR Full Connected Database Explorer */}
        {workspaceMode === 'databases' ? (
          <section className="col-span-8 rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4 min-h-[640px]">
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {activeDb ? `${activeDb.icon} ${activeDb.title}` : 'Connected Databases'}
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Custom SQLite tables, Kanban boards, calendars &amp; live LifeOS module views.
                </p>
              </div>
              <Button variant="secondary" onClick={() => setWorkspaceMode('pages')}>
                Back to Pages
              </Button>
            </div>

            <WorkspaceDatabaseView
              sourceType={activeDb ? 'custom' : 'tasks'}
              databaseId={activeDb?.id}
              viewType={(activeDb?.defaultView as WorkspaceDatabaseViewType) ?? 'table'}
              onChangeView={(nextView) => {
                if (activeDb) {
                  void updateWorkspaceDatabase({ id: activeDb.id, defaultView: nextView });
                }
              }}
              onChangeSource={(src, dbId) => {
                if (src === 'custom' && dbId) setSelectedDbId(dbId);
              }}
              onOpenNote={(noteId) => void handleOpenNote(noteId)}
            />
          </section>
        ) : activeNote ? (
          <article className="col-span-8 rounded-lg bg-surface-card border border-outline p-8 flex flex-col gap-5 min-h-[660px]">
            {/* Breadcrumbs */}
            {breadcrumbs.length > 1 && (
              <div className="flex items-center gap-1.5 text-label-sm text-on-surface-muted">
                {breadcrumbs.map((crumb, cIdx) => (
                  <React.Fragment key={crumb.id}>
                    {cIdx > 0 && <span>/</span>}
                    <button
                      type="button"
                      onClick={() => void handleOpenNote(crumb.id)}
                      className="hover:text-primary-bright transition-colors"
                    >
                      {crumb.icon} {crumb.title}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* Page Header Controls */}
            <header className="flex flex-wrap items-center justify-between pb-4 border-b border-outline gap-4">
              <div className="flex items-center gap-2 flex-wrap relative">
                <button
                  type="button"
                  onClick={() => setIconMenuOpen((v) => !v)}
                  title="Change page icon"
                  className="w-8 h-8 rounded bg-surface-elevated border border-outline hover:border-outline-purple flex items-center justify-center text-base"
                >
                  {activeNote.icon || '📄'}
                </button>
                {iconMenuOpen && (
                  <div className="absolute left-0 top-10 rounded-md bg-surface-elevated border border-outline-purple p-2 flex gap-1.5 z-30 shadow-lg">
                    {PAGE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => {
                          void updateNote({ id: activeNote.id, icon: ic });
                          setIconMenuOpen(false);
                        }}
                        className="w-7 h-7 rounded hover:bg-surface-card flex items-center justify-center"
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={categoryDraft}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCategoryDraft(v);
                    scheduleMetaSave(activeNote.id, titleDraft, v);
                  }}
                  aria-label="Note category"
                  className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm border-0 focus:ring-1 focus:ring-primary-bright focus:outline-none w-32 text-center"
                />

                {activeNote.tags
                  .filter((t) => t !== activeNote.category)
                  .map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-full bg-surface-elevated text-on-surface-muted font-label text-label-sm"
                    >
                      {tag}
                    </span>
                  ))}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  title={activeNote.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  onClick={() =>
                    void updateNote({
                      id: activeNote.id,
                      isFavorite: !activeNote.isFavorite,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full border text-label-sm transition-colors ${
                    activeNote.isFavorite
                      ? 'bg-warning/15 border-warning/60 text-warning'
                      : 'bg-surface-elevated border-outline text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {activeNote.isFavorite ? '★ Starred' : '☆ Star'}
                </button>
                <Button
                  variant="secondary"
                  className="!px-3 !py-1.5"
                  onClick={() => void handleCreateNote(activeNote.id)}
                >
                  <span className="font-label text-label-sm">+ Sub-page</span>
                </Button>
                <Button
                  variant="secondary"
                  className="!px-3.5 !py-1.5"
                  onClick={() => void handleSummarize()}
                  disabled={summarizing}
                >
                  <AppIcon
                    name={summarizing ? 'spinner' : 'auto_awesome'}
                    size={14}
                    className="text-primary-bright"
                  />
                  <span className="font-label text-label-sm">
                    {summarizing ? 'Summarizing...' : 'Summarize'}
                  </span>
                </Button>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {saveState}
                </span>
                <button
                  type="button"
                  aria-label="Delete note"
                  onClick={() => void deleteNote(activeNote.id)}
                  className="text-on-surface-muted hover:text-error transition-colors"
                >
                  <AppIcon name="trash" size={16} />
                </button>
              </div>
            </header>

            {/* Backlinks Bar */}
            {activeNote.backlinks && activeNote.backlinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-elevated border border-outline px-3.5 py-2">
                <span className="font-label text-label-sm text-on-surface-muted">
                  Linked from ({activeNote.backlinks.length}):
                </span>
                {activeNote.backlinks.map((bl) => (
                  <button
                    key={bl.sourceNoteId}
                    type="button"
                    onClick={() => void handleOpenNote(bl.sourceNoteId)}
                    className="px-2.5 py-0.5 rounded-full bg-surface border border-outline-purple text-label-sm text-primary-bright hover:bg-primary hover:text-on-primary transition-colors"
                  >
                    {bl.sourceIcon} {bl.sourceTitle}
                  </button>
                ))}
              </div>
            )}

            {summaryError && (
              <div className="rounded-md bg-surface-elevated border border-error/50 p-3 text-body-sm text-error">
                {summaryError}
              </div>
            )}

            {aiSummary && (
              <div className="rounded-md bg-gradient-to-r from-surface-elevated to-primary-container border border-outline-purple p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AppIcon name="auto_awesome" size={15} className="text-primary-bright" />
                    <span className="font-label text-label-md text-primary-bright">
                      AI Note Summary
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleCopySummary()}
                      className="font-label text-label-sm text-on-surface-muted hover:text-primary-bright transition-colors"
                    >
                      {copiedSummary ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiSummary(null)}
                      className="font-label text-label-sm text-on-surface-muted hover:text-on-surface transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  {summarySections.map((section, secIdx) => (
                    <div key={secIdx} className="flex flex-col gap-1.5">
                      {section.heading && (
                        <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                          {section.heading}
                        </span>
                      )}
                      <ul className="flex flex-col gap-1.5">
                        {section.bullets.map((bullet, bIdx) => (
                          <li
                            key={bIdx}
                            className="flex items-start gap-2.5 font-body text-body-sm leading-relaxed"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-2 w-1.5 h-1.5 rounded-full bg-primary-bright shrink-0"
                            />
                            <span>{renderBulletText(bullet)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              value={titleDraft}
              onChange={(e) => {
                const v = e.target.value;
                setTitleDraft(v);
                scheduleMetaSave(activeNote.id, v, categoryDraft);
              }}
              placeholder="Page title..."
              className="w-full bg-transparent border-0 p-0 font-headline text-headline-lg text-on-surface placeholder:text-on-surface-muted focus:ring-0 focus:outline-none"
            />

            {/* Full Notion Block-Based Document Editor */}
            <NotionBlockEditor
              note={activeNote}
              allNotes={notes}
              blocks={blocksDraft}
              onChangeBlocks={(nextBlocks) => scheduleBlocksSave(activeNote.id, nextBlocks)}
              onCreateTaskFromTodo={async (todoTitle) => {
                const created = await createTask({
                  title: todoTitle,
                  tag: activeNote.category || 'Note',
                  priority: 'normal',
                  dueLabel: 'Today',
                  status: 'todo',
                  inDailyFocus: true,
                });
                return created.id;
              }}
              onPickAttachment={(filterMode) =>
                pickAndSaveAttachment(activeNote.id, filterMode)
              }
              onOpenNote={(targetId) => void handleOpenNote(targetId)}
            />
          </article>
        ) : (
          <article className="col-span-8 rounded-lg bg-surface-card border border-outline p-8 flex flex-col items-center justify-center gap-4 min-h-[640px]">
            <p className="font-body text-body-md text-on-surface-muted">
              Select a page or create a new Notion document.
            </p>
            <Button variant="primary" onClick={() => void handleCreateNote(null)}>
              Create Page
            </Button>
          </article>
        )}
      </main>
    </DesktopShell>
  );
};
