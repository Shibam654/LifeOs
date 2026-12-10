import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LifeOSBootstrapData,
  TaskDTO,
  WidgetSection,
} from '../../shared/types';
import { lifeosApi } from '../services/api';
import { AppIcon } from './AppIcon';
import {
  computeWidgetMetrics,
  formatEventTime12h,
  type WidgetSortMode,
} from '../utils/widgetStats';

const PRIORITY_STYLES: Record<
  TaskDTO['priority'],
  { label: string; dot: string }
> = {
  high_impact: { label: 'High', dot: 'bg-[#f45c7f]' },
  normal: { label: 'Medium', dot: 'bg-[#f59e0b]' },
  low: { label: 'Low', dot: 'bg-[#38bdf8]' },
};

const TAG_STYLES: string[] = [
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  'bg-sky-500/20 text-sky-300 border-sky-500/35',
  'bg-violet-500/25 text-violet-200 border-violet-400/40',
];

function tagBadgeClass(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = (hash + tag.charCodeAt(i)) % TAG_STYLES.length;
  return TAG_STYLES[hash];
}

function nextSortMode(mode: WidgetSortMode): WidgetSortMode {
  if (mode === 'priority') return 'status';
  if (mode === 'status') return 'title';
  return 'priority';
}

const SORT_LABELS: Record<WidgetSortMode, string> = {
  priority: 'Priority',
  status: 'Active First',
  title: 'A-Z',
};

interface DesktopWidgetProps {
  defaultExpanded?: boolean;
}

export const DesktopWidget: React.FC<DesktopWidgetProps> = ({
  defaultExpanded = false,
}) => {
  const [data, setData] = useState<LifeOSBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeSection, setActiveSection] = useState<WidgetSection | null>(
    defaultExpanded ? 'overview' : null
  );
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sortMode, setSortMode] = useState<WidgetSortMode>('priority');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('Synced just now');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const tasksRef = useRef<HTMLElement | null>(null);
  const eventRef = useRef<HTMLDivElement | null>(null);

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const boot = await lifeosApi.bootstrap();
      setData(boot);
      setErrorMsg(null);
      setLastSyncedLabel(
        `Synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load LifeOS tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
    const unsubData = lifeosApi.onDataChanged(() => {
      void loadData(false);
    });
    const unsubWidgetState = lifeosApi.onWidgetState((state) => {
      setExpanded(state.expanded);
      setActiveSection(state.section);
    });
    const handleWindowBlur = () => {
      setExpanded(false);
      setActiveSection(null);
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      unsubData();
      unsubWidgetState();
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [loadData]);

  useEffect(() => {
    if (!expanded || !activeSection) return;
    if (activeSection === 'add') {
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
    if (activeSection === 'tasks') {
      tasksRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
    if (activeSection === 'event') {
      eventRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [expanded, activeSection]);

  const metrics = useMemo(
    () =>
      computeWidgetMetrics(
        data?.tasks ?? [],
        data?.events ?? [],
        data?.settings?.displayName ?? 'there',
        sortMode
      ),
    [data?.tasks, data?.events, data?.settings?.displayName, sortMode]
  );

  const pinned = data?.settings?.widgetAlwaysOnTop ?? true;

  const handleOpenProperty = async (section: WidgetSection) => {
    setExpanded(true);
    setActiveSection(section);
    try {
      await lifeosApi.expandWidget(section);
    } catch {
      // Allow UI preview in unit tests if IPC is absent
    }
  };

  const handleCollapse = async () => {
    setExpanded(false);
    setActiveSection(null);
    try {
      await lifeosApi.collapseWidget();
    } catch {
      // ignore in non-Electron environments
    }
  };

  const handleToggleTask = async (task: TaskDTO) => {
    const nextStatus: TaskDTO['status'] = task.status === 'done' ? 'todo' : 'done';
    setErrorMsg(null);
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    status: nextStatus,
                    completedAt: nextStatus === 'done' ? new Date().toISOString() : null,
                  }
                : t
            ),
          }
        : prev
    );
    try {
      const updated = await lifeosApi.updateTask({ id: task.id, status: nextStatus });
      setData((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
            }
          : prev
      );
      setLastSyncedLabel('Synced just now');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update task.');
      void loadData(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await lifeosApi.createTask({
        title,
        status: 'todo',
        priority: 'normal',
        tag: 'Desktop',
        dueLabel: 'Today',
        inDailyFocus: true,
      });
      setNewTaskTitle('');
      setData((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.some((t) => t.id === created.id)
                ? prev.tasks
                : [...prev.tasks, created],
            }
          : prev
      );
      setLastSyncedLabel('Synced just now');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async () => {
    try {
      const next = await lifeosApi.toggleWidgetAlwaysOnTop();
      setData((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, widgetAlwaysOnTop: next } } : prev
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not toggle pin.');
    }
  };

  // Compact 3cm x 3cm (120 x 120 px) Pitch-Black Tile
  if (!expanded) {
    return (
      <div
        data-widget-mode="compact"
        className="h-screen w-screen p-1 select-none bg-transparent flex"
      >
        <div className="flex-1 rounded-2xl bg-[#050507] border border-white/20 shadow-[0_12px_28px_rgba(0,0,0,0.9)] p-2 flex flex-col justify-between overflow-hidden text-white">
          {/* Draggable Mini Grip Header */}
          <div
            className="flex items-center justify-between gap-1 px-0.5 cursor-grab active:cursor-grabbing"
            style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
          >
            <div className="flex items-center gap-1 min-w-0">
              <span className="w-3.5 h-3.5 rounded bg-gradient-to-br from-[#22c55e] to-[#732ee4] flex items-center justify-center shrink-0">
                <AppIcon name="auto_awesome" size={8} className="text-white" />
              </span>
              <span className="font-headline text-[10px] font-semibold tracking-tight text-white truncate">
                LifeOS
              </span>
            </div>
            <span className="text-[9px] font-mono text-white/45 leading-none">⋮⋮</span>
          </div>

          {/* 2x2 Clickable Property Tiles */}
          <div
            className="grid grid-cols-2 gap-1 flex-1 mt-1.5"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={() => void handleOpenProperty('overview')}
              aria-label="Expand daily progress"
              className="rounded-lg bg-[#0d0e13] hover:bg-[#161822] border border-white/15 hover:border-[#8b5cf6]/60 flex flex-col items-center justify-center p-1 transition-colors"
            >
              <span className="font-headline text-xs font-bold text-emerald-400 leading-none tabular-nums">
                {metrics.progressPercent}%
              </span>
              <span className="text-[8px] text-white/65 mt-0.5 leading-none">Progress</span>
            </button>

            <button
              type="button"
              onClick={() => void handleOpenProperty('tasks')}
              aria-label="Expand today's tasks"
              className="rounded-lg bg-[#0d0e13] hover:bg-[#161822] border border-white/15 hover:border-[#8b5cf6]/60 flex flex-col items-center justify-center p-1 transition-colors"
            >
              <span className="font-headline text-xs font-bold text-sky-400 leading-none tabular-nums">
                {metrics.pendingCount}
              </span>
              <span className="text-[8px] text-white/65 mt-0.5 leading-none">Tasks</span>
            </button>

            <button
              type="button"
              onClick={() => void handleOpenProperty('add')}
              aria-label="Expand quick add task"
              className="rounded-lg bg-[#0d0e13] hover:bg-[#161822] border border-white/15 hover:border-[#8b5cf6]/60 flex flex-col items-center justify-center p-1 transition-colors"
            >
              <span className="text-xs font-bold text-[#c084fc] leading-none">+</span>
              <span className="text-[8px] text-white/65 mt-0.5 leading-none">Add</span>
            </button>

            <button
              type="button"
              onClick={() => void handleOpenProperty('event')}
              aria-label="Expand upcoming event"
              className="rounded-lg bg-[#0d0e13] hover:bg-[#161822] border border-white/15 hover:border-[#8b5cf6]/60 flex flex-col items-center justify-center p-1 transition-colors"
            >
              <span className="font-mono text-[9px] font-semibold text-amber-300 leading-none tabular-nums truncate max-w-full">
                {metrics.upcomingEvent ? metrics.upcomingEvent.startTime : 'None'}
              </span>
              <span className="text-[8px] text-white/65 mt-0.5 leading-none">Next</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Circular SVG ring math
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - metrics.progressPercent / 100);

  return (
    <div
      data-widget-mode="expanded"
      className="h-screen w-screen p-1.5 select-none bg-transparent flex"
    >
      <div className="flex-1 rounded-2xl border border-white/20 bg-[#050507] shadow-[0_24px_64px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col overflow-hidden text-[#f4f3f7]">
        {/* Top Draggable Header Bar */}
        <header
          className="px-4 pt-3 pb-2.5 border-b border-white/15 bg-[#09090d] flex items-center justify-between gap-2"
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#22c55e] to-[#732ee4] flex items-center justify-center shadow-[0_0_14px_rgba(115,46,228,0.45)] shrink-0">
              <AppIcon name="auto_awesome" size={13} className="text-white" />
            </span>
            <span className="font-headline text-sm font-semibold tracking-tight text-white">
              LifeOS
            </span>
          </div>

          <div
            className="flex items-center gap-1.5"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <span className="font-mono text-[11px] text-white/70 mr-1 hidden sm:inline">
              {metrics.dateLabel}
            </span>
            <button
              type="button"
              onClick={() => void handleCollapse()}
              title="Collapse to 3x3 cm tile"
              aria-label="Collapse widget"
              className="px-2 h-7 rounded-lg bg-[#12131a] border border-white/15 text-[10px] font-mono text-white/75 hover:text-white hover:border-[#8b5cf6]/50 transition-colors"
            >
              3×3
            </button>
            <button
              type="button"
              onClick={() => void handleTogglePin()}
              title={pinned ? 'Pinned on top (click to unpin)' : 'Pin always on top'}
              aria-label="Toggle always on top"
              aria-pressed={pinned}
              className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
                pinned
                  ? 'bg-[#732ee4]/35 border-[#9d5cff]/70 text-[#d8b4fe]'
                  : 'bg-[#12131a] border-white/15 text-white/65 hover:text-white'
              }`}
            >
              <AppIcon name="pin" size={13} />
            </button>
            <button
              type="button"
              onClick={() => void lifeosApi.openMainApp('profile')}
              title="Widget Settings in LifeOS"
              aria-label="Open widget settings"
              className="w-7 h-7 rounded-lg bg-[#12131a] border border-white/15 flex items-center justify-center text-white/70 hover:text-white transition-colors"
            >
              <AppIcon name="settings" size={13} />
            </button>
            <button
              type="button"
              onClick={() => void lifeosApi.minimizeWidget()}
              title="Minimize Widget"
              aria-label="Minimize widget"
              className="w-7 h-7 rounded-lg bg-[#12131a] border border-white/15 flex items-center justify-center text-white/70 hover:text-white transition-colors"
            >
              <span className="text-xs leading-none font-bold">−</span>
            </button>
            <button
              type="button"
              onClick={() => void lifeosApi.hideWidget()}
              title="Hide Widget"
              aria-label="Close widget"
              className="w-7 h-7 rounded-lg bg-[#12131a] border border-white/15 flex items-center justify-center text-white/70 hover:text-[#f45c7f] transition-colors"
            >
              <AppIcon name="close" size={13} />
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3 bg-[#050507]">
          {/* Greeting + Circular Progress Ring */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl p-2 -mx-2 transition-colors ${
              activeSection === 'overview' ? 'bg-[#0e0f16] ring-1 ring-[#8b5cf6]/50' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <h1 className="font-headline text-lg font-semibold text-white truncate">
                {metrics.greeting}
              </h1>
              <p className="text-xs text-white/65 mt-0.5 truncate">
                {metrics.completedCount} done · {metrics.pendingCount} left · {metrics.overdueCount}{' '}
                overdue
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#22c55e] via-[#8b5cf6] to-[#a855f7] transition-all duration-300"
                  style={{ width: `${metrics.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  stroke="#34d399"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  fill="none"
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-headline text-sm font-bold text-white leading-none tabular-nums">
                  {metrics.progressPercent}%
                </span>
                <span className="text-[9px] text-white/60 mt-0.5">Daily</span>
              </div>
            </div>
          </div>

          {/* 4 KPI Stat Cards */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-xl bg-[#0d0e14] border border-white/12 p-2 flex flex-col gap-0.5">
              <span className="text-base font-bold text-emerald-400 tabular-nums leading-tight">
                {metrics.completedCount}
              </span>
              <span className="text-[10px] text-white/65 leading-tight">Done today</span>
            </div>
            <div className="rounded-xl bg-[#0d0e14] border border-white/12 p-2 flex flex-col gap-0.5">
              <span className="text-base font-bold text-sky-400 tabular-nums leading-tight">
                {metrics.pendingCount}
              </span>
              <span className="text-[10px] text-white/65 leading-tight">Still to do</span>
            </div>
            <div className="rounded-xl bg-[#0d0e14] border border-white/12 p-2 flex flex-col gap-0.5">
              <span className="text-base font-bold text-amber-400 tabular-nums leading-tight">
                {metrics.overdueCount}
              </span>
              <span className="text-[10px] text-white/65 leading-tight">Overdue</span>
            </div>
            <div className="rounded-xl bg-[#0d0e14] border border-white/12 p-2 flex flex-col gap-0.5">
              <span className="text-base font-bold text-[#c084fc] tabular-nums leading-tight">
                {metrics.todayEventsCount}
              </span>
              <span className="text-[10px] text-white/65 leading-tight">Events today</span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg bg-[#f45c7f]/15 border border-[#f45c7f]/45 px-3 py-1.5 text-xs text-[#fda4af] flex items-center justify-between gap-2"
            >
              <span className="truncate">{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-[11px] hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Today's Tasks Container */}
          <section
            ref={tasksRef}
            className={`rounded-xl bg-[#0d0e14] border p-3 flex flex-col gap-2 min-h-[180px] flex-1 ${
              activeSection === 'tasks' || activeSection === 'add'
                ? 'border-[#8b5cf6]/65'
                : 'border-white/12'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/12">
              <h2 className="font-title text-xs font-semibold text-white">Today&apos;s Tasks</h2>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-white/55 tabular-nums">
                  {metrics.sortedTasks.length} tasks
                </span>
                <button
                  type="button"
                  onClick={() => setSortMode((prev) => nextSortMode(prev))}
                  className="text-[11px] text-[#c4b5fd] hover:text-white px-1.5 py-0.5 rounded bg-[#14151e] border border-white/15"
                  title="Cycle task sort order"
                >
                  Sort: {SORT_LABELS[sortMode]}
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-white/55">Loading tasks...</div>
            ) : metrics.sortedTasks.length === 0 ? (
              <div className="py-6 text-center flex flex-col items-center gap-1.5">
                <span className="text-xs text-white/65">
                  No tasks yet — add your first priority below.
                </span>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-white/[0.08] max-h-[200px] overflow-y-auto pr-0.5">
                {metrics.sortedTasks.map((task) => {
                  const done = task.status === 'done';
                  const prio = PRIORITY_STYLES[task.priority];
                  return (
                    <li
                      key={task.id}
                      className="py-2 flex items-center justify-between gap-2 group"
                    >
                      <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => void handleToggleTask(task)}
                          aria-label={`Toggle task ${task.title}`}
                          className="w-4 h-4 rounded border-white/30 bg-[#14151e] text-[#34d399] focus:ring-[#9d5cff]"
                        />
                        <span
                          className={`text-xs truncate transition-colors ${
                            done ? 'line-through text-white/45' : 'text-white'
                          }`}
                        >
                          {task.title}
                        </span>
                      </label>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[10px] text-white/65">
                          <span className={`w-1.5 h-1.5 rounded-full ${prio.dot}`} />
                          {prio.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] border ${tagBadgeClass(
                            task.tag
                          )}`}
                        >
                          {task.tag}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Inline Quick Add Task Input */}
            <form onSubmit={(e) => void handleCreateTask(e)} className="pt-1 flex items-center gap-1.5">
              <input
                ref={inputRef}
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a new task..."
                aria-label="New task title"
                className="flex-1 rounded-lg bg-[#050507] border border-white/20 px-3 py-1.5 text-xs text-white placeholder:text-white/45 focus:border-[#9d5cff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim() || submitting}
                aria-label="Submit new task"
                className="px-2.5 py-1.5 rounded-lg bg-[#732ee4] hover:bg-[#8b5cf6] disabled:opacity-40 text-xs font-medium text-white transition-colors"
              >
                +
              </button>
            </form>
          </section>

          {/* Upcoming Event Card */}
          <div
            ref={eventRef}
            className={`rounded-xl bg-[#0d0e14] border px-3 py-2.5 flex items-center justify-between gap-3 ${
              activeSection === 'event' ? 'border-[#8b5cf6]/65' : 'border-white/12'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#732ee4]/30 border border-[#8b5cf6]/45 flex items-center justify-center shrink-0">
                <AppIcon name="calendar_today" size={14} className="text-[#c4b5fd]" />
              </span>
              <div className="min-w-0">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-[#c4b5fd]">
                  Next up
                </span>
                {metrics.upcomingEvent ? (
                  <>
                    <p className="text-xs font-medium text-white truncate">
                      {metrics.upcomingEvent.title}
                    </p>
                    <p className="text-[11px] text-white/60 truncate">
                      {metrics.upcomingEvent.dateIso} ·{' '}
                      {formatEventTime12h(metrics.upcomingEvent.startTime)}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-white/60 truncate">No upcoming events scheduled</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void lifeosApi.openMainApp('planner')}
              className="text-[11px] font-medium text-[#c4b5fd] hover:text-white shrink-0"
            >
              View all &gt;
            </button>
          </div>
        </div>

        {/* Bottom 4 Action Buttons + Footer */}
        <footer className="px-4 pt-2 pb-2.5 border-t border-white/15 bg-[#08080c] flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.focus()}
              className="rounded-lg bg-[#12131a] hover:bg-[#1a1c26] border border-white/15 py-1.5 px-2 text-[11px] font-medium text-white flex items-center justify-center gap-1 transition-colors"
            >
              <span className="text-emerald-400 font-bold">+</span> Add Task
            </button>
            <button
              type="button"
              onClick={() => void lifeosApi.openMainApp('dashboard')}
              className="rounded-lg bg-[#732ee4]/35 hover:bg-[#732ee4]/50 border border-[#8b5cf6]/45 py-1.5 px-2 text-[11px] font-medium text-white flex items-center justify-center gap-1 transition-colors"
            >
              Open LifeOS
            </button>
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="rounded-lg bg-[#12131a] hover:bg-[#1a1c26] border border-white/15 py-1.5 px-2 text-[11px] font-medium text-white flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
            >
              {refreshing ? 'Syncing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => void lifeosApi.hideWidget()}
              className="rounded-lg bg-[#12131a] hover:bg-[#f45c7f]/20 border border-white/15 py-1.5 px-2 text-[11px] font-medium text-white/90 hover:text-[#fda4af] flex items-center justify-center gap-1 transition-colors"
            >
              Hide Widget
            </button>
          </div>

          <div className="flex items-center justify-between text-[10px] text-white/50">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {lastSyncedLabel}
            </span>
            <span>LifeOS Desktop Companion v2.4.0</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
