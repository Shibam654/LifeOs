import { describe, expect, it } from 'vitest';
import type { EventDTO, TaskDTO } from '../../src/shared/types';
import {
  computeWidgetMetrics,
  formatEventTime12h,
  getGreetingPrefix,
  isTaskOverdue,
} from '../../src/renderer/utils/widgetStats';

function makeTask(overrides: Partial<TaskDTO> & { id: number; title: string }): TaskDTO {
  return {
    projectId: null,
    status: 'todo',
    priority: 'normal',
    tag: 'General',
    dueLabel: 'Today',
    dueTime: null,
    inDailyFocus: true,
    completedAt: null,
    createdAt: '2026-12-07T08:00:00.000Z',
    ...overrides,
  };
}

function makeEvent(overrides: Partial<EventDTO> & { id: number; title: string }): EventDTO {
  return {
    category: 'Meeting',
    description: '',
    agenda: [],
    dateIso: '2026-12-07',
    startTime: '14:00',
    endTime: '15:00',
    meetingUrl: null,
    isHighlighted: false,
    createdAt: '2026-12-07T08:00:00.000Z',
    ...overrides,
  };
}

describe('Desktop Widget Stats & Calculations', () => {
  it('formats time-aware greetings and 12-hour event times', () => {
    expect(getGreetingPrefix(new Date('2026-12-07T09:00:00'))).toBe('Good morning');
    expect(getGreetingPrefix(new Date('2026-12-07T14:30:00'))).toBe('Good afternoon');
    expect(getGreetingPrefix(new Date('2026-12-07T20:15:00'))).toBe('Good evening');

    expect(formatEventTime12h('00:05')).toBe('12:05 AM');
    expect(formatEventTime12h('11:30')).toBe('11:30 AM');
    expect(formatEventTime12h('16:45')).toBe('4:45 PM');
  });

  it('detects overdue tasks accurately while excluding completed tasks', () => {
    const now = new Date('2026-12-07T15:00:00');
    expect(isTaskOverdue(makeTask({ id: 1, title: 'Past day', dueLabel: 'Yesterday' }), now)).toBe(true);
    expect(isTaskOverdue(makeTask({ id: 2, title: 'Past date', dueLabel: '2026-12-05' }), now)).toBe(true);
    expect(isTaskOverdue(makeTask({ id: 3, title: 'Earlier today', dueLabel: 'Today', dueTime: '10:00' }), now)).toBe(true);
    expect(isTaskOverdue(makeTask({ id: 4, title: 'Later today', dueLabel: 'Today', dueTime: '18:00' }), now)).toBe(false);
    expect(
      isTaskOverdue(makeTask({ id: 5, title: 'Done past', status: 'done', dueLabel: 'Yesterday' }), now)
    ).toBe(false);
  });

  it('computes counts, progress percentage, sorting modes, and next upcoming event', () => {
    const now = new Date('2026-12-07T15:00:00');
    const tasks = [
      makeTask({ id: 1, title: 'Zebra Low', priority: 'low', status: 'todo' }),
      makeTask({ id: 2, title: 'Alpha Done', priority: 'high_impact', status: 'done' }),
      makeTask({ id: 3, title: 'Beta High Overdue', priority: 'high_impact', status: 'in_progress', dueLabel: 'Yesterday' }),
    ];
    const events = [
      makeEvent({ id: 10, title: 'Past Event', dateIso: '2026-12-07', startTime: '09:00', endTime: '10:00' }),
      makeEvent({ id: 11, title: 'Team Sync', dateIso: '2026-12-07', startTime: '16:00', endTime: '17:00' }),
      makeEvent({ id: 12, title: 'Tomorrow Review', dateIso: '2026-12-08', startTime: '10:00', endTime: '11:00' }),
    ];

    const metrics = computeWidgetMetrics(tasks, events, 'Shibam Giri', 'priority', now);
    expect(metrics.greeting).toBe('Good afternoon, Shibam!');
    expect(metrics.completedCount).toBe(1);
    expect(metrics.pendingCount).toBe(2);
    expect(metrics.overdueCount).toBe(1);
    expect(metrics.todayEventsCount).toBe(2);
    expect(metrics.progressPercent).toBe(33);
    expect(metrics.upcomingEvent?.title).toBe('Team Sync');
    expect(metrics.sortedTasks.map((t) => t.id)).toEqual([3, 1, 2]);

    const alphaSorted = computeWidgetMetrics(tasks, events, 'Shibam Giri', 'title', now);
    expect(alphaSorted.sortedTasks.map((t) => t.title)).toEqual([
      'Alpha Done',
      'Beta High Overdue',
      'Zebra Low',
    ]);

    const empty = computeWidgetMetrics([], [], '', 'priority', now);
    expect(empty.progressPercent).toBe(0);
    expect(empty.upcomingEvent).toBeNull();
  });
});
