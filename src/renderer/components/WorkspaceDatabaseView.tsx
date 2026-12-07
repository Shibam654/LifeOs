import React, { useMemo, useState } from 'react';
import type {
  WorkspaceDatabaseDTO,
  WorkspaceDatabaseViewType,
  WorkspacePropType,
} from '../../shared/types';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { AppIcon } from './AppIcon';
import { Button } from './Button';

type SourceType = 'custom' | 'tasks' | 'projects' | 'events' | 'assignments';

interface WorkspaceDatabaseViewProps {
  sourceType: SourceType;
  databaseId?: number;
  viewType: WorkspaceDatabaseViewType;
  compact?: boolean;
  onChangeView?: (nextView: WorkspaceDatabaseViewType) => void;
  onChangeSource?: (source: SourceType, databaseId?: number) => void;
  onOpenNote?: (noteId: number) => void;
}

const VIEW_OPTIONS: Array<{ id: WorkspaceDatabaseViewType; label: string }> = [
  { id: 'table', label: 'Table' },
  { id: 'board', label: 'Board' },
  { id: 'list', label: 'List' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'gallery', label: 'Gallery' },
];

interface NormalizedItem {
  id: number;
  title: string;
  status: string;
  secondary: string;
  date: string;
  done: boolean;
  linkedNoteId: number | null;
  rawValues?: Record<string, string | number | boolean | null>;
}

export const WorkspaceDatabaseView: React.FC<WorkspaceDatabaseViewProps> = ({
  sourceType,
  databaseId,
  viewType,
  compact = false,
  onChangeView,
  onChangeSource,
  onOpenNote,
}) => {
  const {
    data,
    setRoute,
    updateTask,
    createTask,
    updateAssignment,
    createWorkspaceDbRow,
    updateWorkspaceDbRow,
    deleteWorkspaceDbRow,
    addWorkspaceDbProperty,
    deleteWorkspaceDbProperty,
  } = useLifeOS();

  const customDb: WorkspaceDatabaseDTO | null = useMemo(() => {
    const list = data?.workspaceDatabases ?? [];
    if (databaseId) return list.find((d) => d.id === databaseId) ?? list[0] ?? null;
    return list[0] ?? null;
  }, [data?.workspaceDatabases, databaseId]);

  const [filterText, setFilterText] = useState('');
  const [newRowTitle, setNewRowTitle] = useState('');
  const [addingProp, setAddingProp] = useState(false);
  const [newPropName, setNewPropName] = useState('');
  const [newPropType, setNewPropType] = useState<WorkspacePropType>('text');
  const [actionError, setActionError] = useState<string | null>(null);

  // Identify primary status/date/checkbox properties for custom DBs
  const customPropLookup = useMemo(() => {
    if (!customDb) return { statusProp: null, dateProp: null, boolProp: null };
    return {
      statusProp:
        customDb.properties.find((p) => p.propType === 'status' || p.propType === 'select') ??
        null,
      dateProp: customDb.properties.find((p) => p.propType === 'date') ?? null,
      boolProp: customDb.properties.find((p) => p.propType === 'checkbox') ?? null,
    };
  }, [customDb]);

  const normalizedItems: NormalizedItem[] = useMemo(() => {
    if (!data) return [];
    const q = filterText.trim().toLowerCase();
    let list: NormalizedItem[] = [];

    if (sourceType === 'custom' && customDb) {
      list = customDb.rows.map((r) => {
        const statusVal = customPropLookup.statusProp
          ? String(r.values[String(customPropLookup.statusProp.id)] ?? 'Backlog')
          : 'Item';
        const dateVal = customPropLookup.dateProp
          ? String(r.values[String(customPropLookup.dateProp.id)] ?? '')
          : '';
        const doneVal = customPropLookup.boolProp
          ? Boolean(r.values[String(customPropLookup.boolProp.id)])
          : false;
        return {
          id: r.id,
          title: r.title,
          status: statusVal,
          secondary: r.linkedNoteId ? 'Linked Page' : customDb.title,
          date: dateVal,
          done: doneVal,
          linkedNoteId: r.linkedNoteId,
          rawValues: r.values,
        };
      });
    } else if (sourceType === 'tasks') {
      list = data.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status === 'done' ? 'Done' : t.status === 'in_progress' ? 'In Progress' : 'To Do',
        secondary: `${t.tag} · ${t.priority.replace('_', ' ')}`,
        date: t.dueTime ? `${t.dueLabel} ${t.dueTime}` : t.dueLabel,
        done: t.status === 'done',
        linkedNoteId: null,
      }));
    } else if (sourceType === 'projects') {
      list = data.projects.map((p) => ({
        id: p.id,
        title: p.title,
        status: p.progress >= 100 ? 'Completed' : p.progress > 0 ? 'Active' : 'Planned',
        secondary: `${p.category} · ${p.progress}%`,
        date: p.updatedAt.slice(0, 10),
        done: p.progress >= 100,
        linkedNoteId: null,
      }));
    } else if (sourceType === 'events') {
      list = data.events.map((e) => ({
        id: e.id,
        title: e.title,
        status: e.category,
        secondary: `${e.startTime}–${e.endTime}`,
        date: e.dateIso,
        done: false,
        linkedNoteId: null,
      }));
    } else if (sourceType === 'assignments') {
      const subjMap = new Map(data.subjects.map((s) => [s.id, s]));
      list = data.assignments.map((a) => ({
        id: a.id,
        title: a.title,
        status: a.status === 'graded' ? 'Graded' : a.status === 'submitted' ? 'Submitted' : 'Pending',
        secondary: subjMap.get(a.subjectId)?.code ?? a.submissionType,
        date: a.dueLabel,
        done: a.status !== 'pending',
        linkedNoteId: null,
      }));
    }

    if (!q) return list;
    return list.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.status.toLowerCase().includes(q) ||
        i.secondary.toLowerCase().includes(q)
    );
  }, [data, sourceType, customDb, customPropLookup, filterText]);

  const boardColumns = useMemo(() => {
    const map = new Map<string, NormalizedItem[]>();
    if (sourceType === 'custom' && customPropLookup.statusProp?.options.length) {
      for (const opt of customPropLookup.statusProp.options) map.set(opt, []);
    } else if (sourceType === 'tasks') {
      map.set('To Do', []);
      map.set('In Progress', []);
      map.set('Done', []);
    } else if (sourceType === 'assignments') {
      map.set('Pending', []);
      map.set('Submitted', []);
      map.set('Graded', []);
    }

    for (const item of normalizedItems) {
      const group = item.status || 'Other';
      const arr = map.get(group) ?? [];
      arr.push(item);
      map.set(group, arr);
    }
    return Array.from(map.entries());
  }, [normalizedItems, sourceType, customPropLookup.statusProp]);

  const handleQuickAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newRowTitle.trim();
    if (!title) return;
    setActionError(null);

    try {
      if (sourceType === 'custom' && customDb) {
        const initialValues: Record<string, string | boolean> = {};
        if (customPropLookup.statusProp && customPropLookup.statusProp.options[0]) {
          initialValues[String(customPropLookup.statusProp.id)] =
            customPropLookup.statusProp.options[0];
        }
        if (customPropLookup.dateProp) {
          initialValues[String(customPropLookup.dateProp.id)] = new Date()
            .toISOString()
            .slice(0, 10);
        }
        await createWorkspaceDbRow({
          databaseId: customDb.id,
          title,
          values: initialValues,
          createLinkedNote: true,
        });
      } else if (sourceType === 'tasks') {
        await createTask({
          title,
          tag: 'Note Task',
          priority: 'normal',
          dueLabel: 'Today',
          status: 'todo',
        });
      }
      setNewRowTitle('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create item.');
    }
  };

  const runMutation = async (fn: () => Promise<unknown>, fallbackMessage: string) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : fallbackMessage);
    }
  };

  const handleToggleItemDone = async (item: NormalizedItem) => {
    await runMutation(async () => {
      if (sourceType === 'custom' && customDb && customPropLookup.boolProp) {
        await updateWorkspaceDbRow({
          databaseId: customDb.id,
          rowId: item.id,
          values: {
            ...(item.rawValues ?? {}),
            [String(customPropLookup.boolProp.id)]: !item.done,
          },
        });
      } else if (sourceType === 'tasks') {
        await updateTask({
          id: item.id,
          status: item.done ? 'todo' : 'done',
        });
      } else if (sourceType === 'assignments') {
        await updateAssignment({
          id: item.id,
          status: item.done ? 'pending' : 'submitted',
        });
      }
    }, 'Failed to update item status.');
  };

  const handleMoveStatus = async (item: NormalizedItem, nextStatus: string) => {
    await runMutation(async () => {
      if (sourceType === 'custom' && customDb && customPropLookup.statusProp) {
        await updateWorkspaceDbRow({
          databaseId: customDb.id,
          rowId: item.id,
          values: {
            ...(item.rawValues ?? {}),
            [String(customPropLookup.statusProp.id)]: nextStatus,
          },
        });
      } else if (sourceType === 'tasks') {
        const mapped =
          nextStatus === 'Done' ? 'done' : nextStatus === 'In Progress' ? 'in_progress' : 'todo';
        await updateTask({ id: item.id, status: mapped });
      } else if (sourceType === 'assignments') {
        const mapped =
          nextStatus === 'Graded'
            ? 'graded'
            : nextStatus === 'Submitted'
            ? 'submitted'
            : 'pending';
        await updateAssignment({ id: item.id, status: mapped });
      }
    }, 'Failed to update item group.');
  };

  return (
    <div
      className={`rounded-lg bg-surface border border-outline ${
        compact ? 'p-3.5' : 'p-5'
      } flex flex-col gap-3`}
    >
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-outline">
        <div className="flex items-center gap-2 flex-wrap">
          {onChangeSource ? (
            <select
              aria-label="Database Source"
              value={sourceType === 'custom' && customDb ? `custom:${customDb.id}` : sourceType}
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith('custom:')) {
                  onChangeSource('custom', Number(v.split(':')[1]));
                } else {
                  onChangeSource(v as SourceType);
                }
              }}
              className="rounded bg-surface-card border border-outline-purple px-2.5 py-1 font-label text-label-sm text-on-surface focus:outline-none"
            >
              {(data?.workspaceDatabases ?? []).map((db) => (
                <option key={db.id} value={`custom:${db.id}`}>
                  {db.icon} {db.title}
                </option>
              ))}
              <option value="tasks">✓ Linked: LifeOS Tasks</option>
              <option value="projects">◈ Linked: Projects</option>
              <option value="events">◷ Linked: Planner Events</option>
              <option value="assignments">🎓 Linked: Student Assignments</option>
            </select>
          ) : (
            <span className="font-title text-title-md text-on-surface">
              {sourceType === 'custom' && customDb
                ? `${customDb.icon} ${customDb.title}`
                : `Linked ${sourceType}`}
            </span>
          )}

          {/* View Switcher Pills */}
          <div className="inline-flex items-center rounded-full bg-surface-card border border-outline p-0.5">
            {VIEW_OPTIONS.map((v) => {
              const active = viewType === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeView?.(v.id)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter rows..."
            className="w-36 rounded-full bg-surface-card border border-outline px-3 py-1 text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:outline-none"
          />
          {sourceType === 'custom' && customDb && (
            <button
              type="button"
              onClick={() => setAddingProp((v) => !v)}
              className="px-2.5 py-1 rounded-full bg-surface-card border border-outline text-label-sm font-label text-on-surface-subtle hover:border-outline-purple hover:text-on-surface"
            >
              + Column
            </button>
          )}
        </div>
      </div>

      {/* Action Error Banner */}
      {actionError && (
        <div
          role="alert"
          className="rounded border border-error/50 bg-error/10 px-3 py-1.5 text-body-sm text-error flex items-center justify-between gap-2"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-label-sm hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Add Property Inline Form (Custom DB) */}
      {addingProp && sourceType === 'custom' && customDb && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newPropName.trim()) return;
            await runMutation(async () => {
              await addWorkspaceDbProperty({
                databaseId: customDb.id,
                name: newPropName.trim(),
                propType: newPropType,
                options:
                  newPropType === 'select' || newPropType === 'status'
                    ? ['To Do', 'In Progress', 'Done']
                    : [],
              });
              setNewPropName('');
              setAddingProp(false);
            }, 'Failed to add column.');
          }}
          className="flex flex-wrap items-center gap-2 rounded bg-surface-elevated border border-outline p-2.5"
        >
          <input
            type="text"
            value={newPropName}
            onChange={(e) => setNewPropName(e.target.value)}
            placeholder="Column name (e.g. Priority, Rating, Link)"
            className="flex-1 min-w-[160px] rounded bg-surface border border-outline px-3 py-1 text-body-sm text-on-surface focus:outline-none"
          />
          <select
            value={newPropType}
            onChange={(e) => setNewPropType(e.target.value as WorkspacePropType)}
            className="rounded bg-surface border border-outline px-2.5 py-1 text-body-sm text-on-surface focus:outline-none"
          >
            <option value="text">Text</option>
            <option value="number">Number</option>
            <option value="select">Select</option>
            <option value="status">Status</option>
            <option value="date">Date</option>
            <option value="checkbox">Checkbox</option>
            <option value="url">URL</option>
          </select>
          <Button variant="primary" type="submit" className="!px-3 !py-1 text-label-sm">
            Add Property
          </Button>
          <Button
            variant="secondary"
            onClick={() => setAddingProp(false)}
            className="!px-3 !py-1 text-label-sm"
          >
            Cancel
          </Button>
        </form>
      )}

      {/* VIEW 1: TABLE */}
      {viewType === 'table' && sourceType === 'custom' && customDb && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-outline text-label-sm font-label text-on-surface-muted">
                <th className="py-2 pr-3 font-medium">Page / Title</th>
                {customDb.properties.map((prop) => (
                  <th key={prop.id} className="py-2 px-3 font-medium whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <span>{prop.name}</span>
                      <button
                        type="button"
                        title={`Delete ${prop.name} column`}
                        onClick={() =>
                          void runMutation(
                            () => deleteWorkspaceDbProperty(customDb.id, prop.id),
                            'Failed to delete column.'
                          )
                        }
                        className="text-on-surface-muted/50 hover:text-error"
                      >
                        ×
                      </button>
                    </div>
                  </th>
                ))}
                <th className="py-2 pl-2 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-outline/60 text-body-sm">
              {customDb.rows
                .filter((r) =>
                  filterText.trim()
                    ? r.title.toLowerCase().includes(filterText.trim().toLowerCase())
                    : true
                )
                .map((row) => (
                  <tr key={row.id} className="hover:bg-surface-elevated/60 transition-colors">
                    <td className="py-2 pr-3 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          defaultValue={row.title}
                          onBlur={(e) => {
                            const next = e.target.value.trim();
                            if (next && next !== row.title) {
                              void runMutation(
                                () =>
                                  updateWorkspaceDbRow({
                                    databaseId: customDb.id,
                                    rowId: row.id,
                                    title: next,
                                  }),
                                'Failed to rename item.'
                              );
                            }
                          }}
                          className="flex-1 bg-transparent border-0 p-0 text-body-sm text-on-surface focus:ring-0 focus:outline-none"
                        />
                        {row.linkedNoteId && onOpenNote && (
                          <button
                            type="button"
                            onClick={() => onOpenNote(row.linkedNoteId!)}
                            className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container font-label text-[11px] hover:bg-primary transition-colors shrink-0"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    </td>
                    {customDb.properties.map((prop) => {
                      const val = row.values[String(prop.id)];
                      const updateCell = (nextVal: string | number | boolean | null) => {
                        void runMutation(
                          () =>
                            updateWorkspaceDbRow({
                              databaseId: customDb.id,
                              rowId: row.id,
                              values: { ...row.values, [String(prop.id)]: nextVal },
                            }),
                          'Failed to update cell.'
                        );
                      };
                      return (
                        <td key={prop.id} className="py-2 px-3 min-w-[120px]">
                          {prop.propType === 'checkbox' ? (
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) => updateCell(e.target.checked)}
                              className="rounded bg-surface-card border-outline-purple text-primary focus:ring-primary-bright"
                            />
                          ) : prop.propType === 'status' || prop.propType === 'select' ? (
                            <select
                              value={String(val ?? prop.options[0] ?? '')}
                              onChange={(e) => updateCell(e.target.value)}
                              className="rounded-full bg-surface-card border border-outline px-2.5 py-0.5 text-label-sm text-primary-bright focus:outline-none"
                            >
                              {prop.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : prop.propType === 'date' ? (
                            <input
                              type="date"
                              value={String(val ?? '')}
                              onChange={(e) => updateCell(e.target.value)}
                              className="bg-transparent border border-outline/60 rounded px-2 py-0.5 font-mono text-mono-sm text-on-surface-subtle focus:outline-none"
                            />
                          ) : (
                            <input
                              type={prop.propType === 'number' ? 'number' : 'text'}
                              defaultValue={val === null || val === undefined ? '' : String(val)}
                              onBlur={(e) =>
                                updateCell(
                                  prop.propType === 'number' && e.target.value
                                    ? Number(e.target.value)
                                    : e.target.value
                                )
                              }
                              placeholder="—"
                              className="w-full bg-transparent border-0 p-0 text-body-sm text-on-surface-subtle focus:ring-0 focus:outline-none"
                            />
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        aria-label="Delete row"
                        onClick={() =>
                          void runMutation(
                            () => deleteWorkspaceDbRow(customDb.id, row.id),
                            'Failed to delete row.'
                          )
                        }
                        className="text-on-surface-muted hover:text-error"
                      >
                        <AppIcon name="trash" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {viewType === 'table' && sourceType !== 'custom' && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead>
              <tr className="border-b border-outline text-label-sm font-label text-on-surface-muted">
                <th className="py-2 pr-3 w-8" />
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 px-3">Status / Tag</th>
                <th className="py-2 px-3">Details</th>
                <th className="py-2 pl-3 text-right">Date / Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline/60">
              {normalizedItems.map((item) => (
                <tr key={item.id} className="hover:bg-surface-elevated/60">
                  <td className="py-2 pr-2">
                    {(sourceType === 'tasks' || sourceType === 'assignments') && (
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => void handleToggleItemDone(item)}
                        className="rounded bg-surface-card border-outline-purple text-primary focus:ring-primary-bright"
                      />
                    )}
                  </td>
                  <td
                    className={`py-2 pr-3 ${
                      item.done ? 'line-through text-on-surface-muted' : 'text-on-surface'
                    }`}
                  >
                    {item.title}
                  </td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                      {item.status}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-on-surface-muted">{item.secondary}</td>
                  <td className="py-2 pl-3 text-right font-mono text-mono-sm text-on-surface-muted">
                    {item.date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 2: BOARD (KANBAN) */}
      {viewType === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {boardColumns.map(([columnTitle, items]) => (
            <div
              key={columnTitle}
              className="rounded-md bg-surface-card border border-outline p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-primary-bright uppercase tracking-wider">
                  {columnTitle}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted">{items.length}</span>
              </div>
              <div className="flex flex-col gap-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded bg-surface-elevated border border-outline p-2.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-body text-body-sm text-on-surface">{item.title}</span>
                      {item.linkedNoteId && onOpenNote && (
                        <button
                          type="button"
                          onClick={() => onOpenNote(item.linkedNoteId!)}
                          className="text-label-sm text-primary-bright hover:underline shrink-0"
                        >
                          Open
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-label-sm text-on-surface-muted">
                      <span className="truncate">{item.secondary}</span>
                      {boardColumns.length > 1 && sourceType !== 'projects' && sourceType !== 'events' && (
                        <select
                          aria-label={`Move ${item.title}`}
                          value={item.status}
                          onChange={(e) => void handleMoveStatus(item, e.target.value)}
                          className="rounded bg-surface border border-outline px-1.5 py-0.5 text-[11px] text-on-surface-subtle focus:outline-none"
                        >
                          {boardColumns.map(([opt]) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                ))}
                {items.length === 0 && (
                  <span className="text-body-sm text-on-surface-muted/60 py-2 text-center">
                    Empty
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VIEW 3: LIST */}
      {viewType === 'list' && (
        <div className="flex flex-col divide-y divide-outline/60">
          {normalizedItems.map((item) => (
            <div key={item.id} className="py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {(sourceType === 'tasks' ||
                  sourceType === 'assignments' ||
                  (sourceType === 'custom' && customPropLookup.boolProp)) && (
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => void handleToggleItemDone(item)}
                    className="rounded bg-surface-card border-outline-purple text-primary"
                  />
                )}
                <span
                  className={`text-body-sm truncate ${
                    item.done ? 'line-through text-on-surface-muted' : 'text-on-surface'
                  }`}
                >
                  {item.title}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-label-sm text-on-surface-subtle">
                  {item.status}
                </span>
                {item.date && (
                  <span className="font-mono text-mono-sm text-on-surface-muted">{item.date}</span>
                )}
                {item.linkedNoteId && onOpenNote && (
                  <button
                    type="button"
                    onClick={() => onOpenNote(item.linkedNoteId!)}
                    className="text-label-sm text-primary-bright hover:underline"
                  >
                    Open
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VIEW 4: CALENDAR */}
      {viewType === 'calendar' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from(
            normalizedItems.reduce((acc, item) => {
              const key = item.date || 'Unscheduled';
              const group = acc.get(key) ?? [];
              group.push(item);
              acc.set(key, group);
              return acc;
            }, new Map<string, NormalizedItem[]>())
          ).map(([dateLabel, items]) => (
            <div
              key={dateLabel}
              className="rounded-md bg-surface-card border border-outline p-3 flex flex-col gap-2"
            >
              <span className="font-mono text-mono-sm text-primary-bright border-b border-outline pb-1">
                {dateLabel}
              </span>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded bg-surface-elevated px-2.5 py-1.5 flex items-center justify-between gap-2 text-body-sm"
                >
                  <span className="text-on-surface truncate">{item.title}</span>
                  <span className="text-label-sm text-on-surface-muted shrink-0">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* VIEW 5: GALLERY */}
      {viewType === 'gallery' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {normalizedItems.map((item) => (
            <div
              key={item.id}
              className="rounded-md bg-surface-card border border-outline hover:border-outline-purple p-4 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-primary-bright">{item.status}</span>
                <h4 className="font-title text-title-md text-on-surface line-clamp-2">
                  {item.title}
                </h4>
                <p className="font-body text-body-sm text-on-surface-muted">{item.secondary}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-outline/60">
                <span className="font-mono text-mono-sm text-on-surface-muted">{item.date}</span>
                {item.linkedNoteId && onOpenNote ? (
                  <button
                    type="button"
                    onClick={() => onOpenNote(item.linkedNoteId!)}
                    className="font-label text-label-sm text-primary-bright hover:underline"
                  >
                    Open Page →
                  </button>
                ) : (
                  sourceType !== 'custom' && (
                    <button
                      type="button"
                      onClick={() =>
                        setRoute(
                          sourceType === 'events'
                            ? 'planner'
                            : sourceType === 'assignments'
                            ? 'student-center'
                            : 'projects'
                        )
                      }
                      className="font-label text-label-sm text-primary-bright hover:underline"
                    >
                      Open Module →
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Row Footer (Custom DB & Tasks) */}
      {(sourceType === 'custom' || sourceType === 'tasks') && (
        <form onSubmit={(e) => void handleQuickAddRow(e)} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={newRowTitle}
            onChange={(e) => setNewRowTitle(e.target.value)}
            placeholder={
              sourceType === 'custom'
                ? '+ New database item (creates linked sub-page)...'
                : '+ New task synced directly to Projects & Tasks...'
            }
            className="flex-1 rounded bg-surface-card border border-outline px-3 py-1.5 text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:outline-none"
          />
          <Button
            variant="secondary"
            type="submit"
            disabled={!newRowTitle.trim()}
            className="!py-1.5 !px-3 text-label-sm"
          >
            + New
          </Button>
        </form>
      )}
    </div>
  );
};
