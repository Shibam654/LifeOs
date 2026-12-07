import type { EventDTO, TaskDTO } from '../../shared/types';

export type WidgetSortMode = 'priority' | 'status' | 'title';

export interface WidgetDashboardMetrics {
  greeting: string;
  dateLabel: string;
  completedCount: number;
  pendingCount: number;
  overdueCount: number;
  todayEventsCount: number;
  progressPercent: number;
  sortedTasks: TaskDTO[];
  upcomingEvent: EventDTO | null;
}

const PRIORITY_WEIGHT: Record<TaskDTO['priority'], number> = {
  high_impact: 0,
  normal: 1,
  low: 2,
};

function toLocalDateIso(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getGreetingPrefix(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatEventTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isTaskOverdue(task: TaskDTO, now: Date): boolean {
  if (task.status === 'done') return false;
  const label = task.dueLabel.trim().toLowerCase();
  const todayIso = toLocalDateIso(now);
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (label.includes('overdue') || label === 'yesterday') {
    return true;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) {
    if (label < todayIso) return true;
    if (label === todayIso && task.dueTime && /^\d{2}:\d{2}$/.test(task.dueTime)) {
      return task.dueTime < nowHHMM;
    }
    return false;
  }

  if (label === 'today' && task.dueTime && /^\d{2}:\d{2}$/.test(task.dueTime)) {
    return task.dueTime < nowHHMM;
  }

  return false;
}

export function computeWidgetMetrics(
  tasks: TaskDTO[],
  events: EventDTO[],
  displayName: string,
  sortMode: WidgetSortMode = 'priority',
  now: Date = new Date()
): WidgetDashboardMetrics {
  const firstName = displayName.trim().split(/\s+/)[0] || 'there';
  const greeting = `${getGreetingPrefix(now)}, ${firstName}!`;
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const todayIso = toLocalDateIso(now);
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const completedCount = tasks.filter((t) => t.status === 'done').length;
  const pendingCount = tasks.filter((t) => t.status !== 'done').length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t, now)).length;
  const progressPercent =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const sortedTasks = [...tasks].sort((a, b) => {
    if (sortMode === 'title') {
      return a.title.localeCompare(b.title);
    }
    if (sortMode === 'status') {
      const doneDiff = Number(a.status === 'done') - Number(b.status === 'done');
      if (doneDiff !== 0) return doneDiff;
      return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    }
    // 'priority': active before done, then high_impact -> normal -> low, then newest
    const doneDiff = Number(a.status === 'done') - Number(b.status === 'done');
    if (doneDiff !== 0) return doneDiff;
    const prioDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (prioDiff !== 0) return prioDiff;
    return a.id - b.id;
  });

  const todayEvents = events
    .filter((e) => e.dateIso === todayIso)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const upcomingToday = todayEvents.find((e) => e.endTime >= nowHHMM) ?? null;
  const futureEvent =
    events
      .filter((e) => e.dateIso > todayIso)
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.startTime.localeCompare(b.startTime))[0] ??
    null;

  return {
    greeting,
    dateLabel,
    completedCount,
    pendingCount,
    overdueCount,
    todayEventsCount: todayEvents.length,
    progressPercent,
    sortedTasks,
    upcomingEvent: upcomingToday ?? futureEvent,
  };
}
