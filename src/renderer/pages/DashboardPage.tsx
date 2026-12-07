import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatTimerClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DashboardPage: React.FC = () => {
  const {
    data,
    setRoute,
    updateTask,
    logHabitToday,
    focusTimer,
    startFocusTimer,
    toggleFocusTimer,
  } = useLifeOS();

  const [aiBriefText, setAiBriefText] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  const settings = data?.settings;
  const tasks = data?.tasks ?? [];
  const events = data?.events ?? [];
  const habits = data?.habits ?? [];

  const firstName = (settings?.displayName ?? 'Christian Mercer').split(' ')[0] || 'Christian';
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayLabel = formatShortDate(new Date());

  const activeTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);
  const inProgressTasks = useMemo(() => tasks.filter((t) => t.status === 'in_progress'), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.status === 'done'), [tasks]);
  const highImpactCount = useMemo(
    () => activeTasks.filter((t) => t.priority === 'high_impact').length,
    [activeTasks]
  );

  const todayEvents = useMemo(
    () => events.filter((e) => e.dateIso === todayIso),
    [events, todayIso]
  );
  const nextEvents = (todayEvents.length > 0 ? todayEvents : events).slice(0, 2);

  const dailyFocusTasks = useMemo(() => {
    const flagged = tasks.filter((t) => t.inDailyFocus);
    return flagged.length > 0 ? flagged.slice(0, 4) : tasks.slice(0, 3);
  }, [tasks]);

  const priorityOne =
    activeTasks.find((t) => t.priority === 'high_impact') ?? activeTasks[0] ?? null;

  const primaryHabit = habits[0] ?? null;
  const habitPct = primaryHabit
    ? Math.min(100, Math.round((primaryHabit.weeklyCompleted / Math.max(1, primaryHabit.weeklyTarget)) * 100))
    : 85;

  const progressRatio =
    tasks.length > 0 ? Math.min(100, Math.round((inProgressTasks.length / Math.max(1, activeTasks.length)) * 100)) : 66;

  const handleRefreshBrief = async () => {
    if (briefLoading) return;
    setBriefLoading(true);
    try {
      const res = await lifeosApi.generateDailyBrief();
      if (res.ok && res.data) {
        setAiBriefText(res.data);
      } else {
        setRoute('ai-assistant');
      }
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <DesktopShell
      title={`Hey ${firstName}!`}
      subtitle="You have time for deep focus today"
      headerRight={
        <span className="font-mono text-mono-sm text-on-surface-muted bg-surface-card border border-outline px-3.5 py-2 rounded-full tabular-nums">
          {todayLabel}
        </span>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Central Workspace */}
        <div className="col-span-8 flex flex-col gap-6">
          {/* Purple-gradient AI Daily Summary Card */}
          <Card
            variant="elevated-ai"
            className="flex items-center justify-between gap-6 hover:-translate-y-0.5 transition-transform duration-state-change ease-state-change"
          >
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface-muted">AI Summary</span>
              <h2 className="font-headline text-headline-md text-on-surface">Today&apos;s focus</h2>
              <p className="font-body text-body-md text-on-surface-muted">
                {aiBriefText ? (
                  aiBriefText
                ) : !(settings?.aiDailyFocusBrief ?? true) ? (
                  <span className="text-on-surface-muted">
                    Morning AI brief is paused in Profile &amp; Settings ·{' '}
                    <span className="text-primary-bright font-medium">
                      {highImpactCount} high-impact tasks
                    </span>
                  </span>
                ) : (
                  <>
                    {activeTasks.length <= 6 ? 'Light day' : 'Focused day'} ·{' '}
                    <span className="text-primary-bright font-medium">
                      {highImpactCount} high-impact tasks
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {settings?.hasGeminiApiKey && (settings?.aiDailyFocusBrief ?? true) && !aiBriefText && (
                <Button variant="secondary" onClick={handleRefreshBrief} disabled={briefLoading}>
                  <span className="font-label text-label-md">
                    {briefLoading ? 'Thinking...' : 'Brief'}
                  </span>
                </Button>
              )}
              <button
                type="button"
                onClick={() => setRoute('ai-assistant')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-elevated border border-outline-purple text-on-surface hover:bg-primary hover:text-on-primary transition-colors duration-state-change shrink-0"
              >
                <AppIcon name="auto_awesome" size={18} className="text-primary-bright" />
                <span className="font-label text-label-lg">Open Brief</span>
              </button>
            </div>
          </Card>

          {/* Current Tasks Overview Card (Split Layout matching reference) */}
          <Card variant="elevated" className="grid grid-cols-12 gap-6 items-center">
            <div className="col-span-5 flex flex-col gap-1 pr-6 border-r border-outline">
              <span className="font-display text-display-lg text-on-surface tabular-nums">
                {activeTasks.length}
              </span>
              <h3 className="font-title text-title-md text-on-surface">Current tasks</h3>
              <span className="font-body text-body-sm text-on-surface-muted">
                +{activeTasks.filter((t) => t.dueLabel === 'Today').length} today
              </span>
            </div>
            <div className="col-span-7 flex flex-col gap-2.5">
              {activeTasks.slice(0, 3).map((task, idx) => (
                <div key={task.id} className="flex items-center justify-between gap-3">
                  <span
                    className={`font-body text-body-md truncate ${
                      idx === 0 ? 'text-on-surface' : 'text-on-surface-muted'
                    }`}
                  >
                    {task.title}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums shrink-0">
                    {task.dueTime || task.dueLabel}
                  </span>
                </div>
              ))}
              {activeTasks.length === 0 && (
                <span className="font-body text-body-sm text-on-surface-muted">
                  All tasks completed!
                </span>
              )}
              <button
                type="button"
                onClick={() => setRoute('projects')}
                className="text-left text-label-md font-label text-primary-bright hover:underline mt-1"
              >
                {activeTasks.length > 3
                  ? `+${activeTasks.length - 3} more`
                  : 'Open Projects & Tasks'}
              </button>
            </div>
          </Card>

          {/* In Progress & Completed Statistics */}
          <div className="grid grid-cols-2 gap-6 items-stretch">
            <article className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col justify-between gap-4">
              <div>
                <span className="font-display text-display-md text-on-surface tabular-nums">
                  {inProgressTasks.length}
                </span>
                <h3 className="font-title text-title-md text-on-surface mt-1">In Progress</h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-body text-body-sm text-on-surface-muted tabular-nums shrink-0">
                  ~{Math.max(1, Math.round(inProgressTasks.length * 0.5))}h left
                </span>
                <div className="h-1.5 flex-1 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    style={{ width: `${progressRatio}%` }}
                    className="h-full rounded-full bg-primary shadow-[0_0_10px_rgba(115,46,228,0.8)] transition-all duration-300"
                  />
                </div>
              </div>
            </article>

            <article className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col justify-between gap-4">
              <div>
                <span className="font-display text-display-md text-on-surface tabular-nums">
                  {completedTasks.length}
                </span>
                <h3 className="font-title text-title-md text-on-surface mt-1">Completed</h3>
              </div>
              <span className="font-body text-body-sm text-on-surface-muted">This week</span>
            </article>
          </div>

          {/* Upcoming Activities ("Next") */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-background">Next</h2>
              <button
                type="button"
                onClick={() => setRoute('planner')}
                className="text-label-md font-label text-primary-bright hover:underline"
              >
                View timeline
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {nextEvents.map((ev, index) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setRoute('planner')}
                  className={
                    index === 0
                      ? 'w-full text-left rounded-md bg-surface-card border border-outline-purple p-5 shadow-[0_0_24px_rgba(115,46,228,0.16)] flex items-center justify-between hover:bg-surface-elevated transition-colors duration-state-change'
                      : 'w-full text-left rounded-md bg-surface-card border border-outline p-5 flex items-center justify-between hover:border-outline-purple hover:bg-surface-elevated transition-colors duration-state-change'
                  }
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">
                      {ev.category}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">{ev.title}</h3>
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {ev.startTime} - {ev.endTime}
                    </span>
                  </div>
                  {index === 0 ? (
                    <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-md">
                      Up next
                    </span>
                  ) : (
                    <AppIcon name="chevron_right" size={18} className="text-on-surface-muted" />
                  )}
                </button>
              ))}
              {nextEvents.length === 0 && (
                <div className="rounded-md bg-surface-card border border-outline p-5 text-body-sm text-on-surface-muted">
                  No upcoming events scheduled today. Open Planner to add a block.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Contextual Right Panel: Daily Focus */}
        <aside className="col-span-4 flex flex-col gap-5">
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">Daily focus</h2>
              <span className="font-mono text-mono-sm text-secondary tabular-nums">
                {focusTimer.mode === 'focus' && focusTimer.running
                  ? formatTimerClock(focusTimer.remainingSeconds)
                  : `${settings?.focusSessionMinutes ?? 90}m block`}
              </span>
            </div>

            <div className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-col gap-2">
              <span className="font-label text-label-md text-secondary">Priority #1</span>
              <p className="font-title text-title-md text-on-surface">
                {priorityOne ? priorityOne.title : 'All priority tasks cleared'}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted">
                {priorityOne
                  ? `Tag: ${priorityOne.tag} · Scheduled ${priorityOne.dueTime ?? priorityOne.dueLabel}`
                  : 'Use Quick Add (+) to queue your next focus objective.'}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <span className="font-label text-label-md text-on-surface-muted">Focus checklist</span>
              {dailyFocusTasks.map((task) => {
                const checked = task.status === 'done';
                return (
                  <label key={task.id} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        void updateTask({
                          id: task.id,
                          status: checked ? 'todo' : 'done',
                        })
                      }
                      className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                    />
                    <span
                      className={`font-body text-body-sm ${
                        checked ? 'text-on-surface-muted line-through' : 'text-on-surface'
                      }`}
                    >
                      {task.title}
                    </span>
                  </label>
                );
              })}
            </div>

            <Button
              variant="primary"
              className="w-full"
              onClick={() => {
                if (focusTimer.mode === 'focus' && focusTimer.running) {
                  toggleFocusTimer();
                } else {
                  startFocusTimer(
                    settings?.focusSessionMinutes ?? 90,
                    priorityOne?.title ?? 'Daily Deep Focus',
                    'focus'
                  );
                }
              }}
            >
              <AppIcon
                name={focusTimer.mode === 'focus' && focusTimer.running ? 'pause' : 'play_arrow'}
                size={18}
              />
              <span className="font-label text-label-lg">
                {focusTimer.mode === 'focus' && focusTimer.running
                  ? `Pause (${formatTimerClock(focusTimer.remainingSeconds)})`
                  : 'Start Focus Session'}
              </span>
            </Button>
          </section>

          <button
            type="button"
            onClick={() => primaryHabit && void logHabitToday(primaryHabit.id)}
            className="w-full text-left rounded-lg bg-surface-card border border-outline hover:border-outline-purple p-5 flex items-center justify-between transition-colors duration-state-change"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-on-surface-muted">Habit streak</span>
              <span className="font-title text-title-md text-on-surface">
                {primaryHabit
                  ? `${primaryHabit.streakDays} days · ${primaryHabit.title}`
                  : '12 days deep work'}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-surface-elevated border border-outline-purple font-mono text-mono-sm text-secondary tabular-nums">
              {habitPct}%
            </span>
          </button>
        </aside>
      </main>
    </DesktopShell>
  );
};
