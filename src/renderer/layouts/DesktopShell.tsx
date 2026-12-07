import React, { useEffect, useState } from 'react';
import type { NavRoute } from '../../shared/types';
import { AppIcon, type StitchIconName } from '../components/AppIcon';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { Modal } from '../components/Modal';
import { Tabs } from '../components/Tabs';
import { UserAvatar } from '../components/UserAvatar';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { lifeosApi } from '../services/api';

function matchesHumanShortcut(e: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return false;

  const needCtrl = parts.some((p) => p === 'ctrl' || p === 'control' || p === 'cmd' || p === 'command');
  const needShift = parts.includes('shift');
  const needAlt = parts.includes('alt') || parts.includes('option');
  const needMeta = parts.some((p) => p === 'win' || p === 'super' || p === 'meta');
  const keyToken = parts.find(
    (p) =>
      ![
        'ctrl',
        'control',
        'cmd',
        'command',
        'shift',
        'alt',
        'option',
        'win',
        'super',
        'meta',
      ].includes(p)
  );
  if (!keyToken) return false;

  if ((e.ctrlKey || e.metaKey) !== needCtrl && !needMeta) return false;
  if (needMeta && !e.metaKey) return false;
  if (e.shiftKey !== needShift) return false;
  if (e.altKey !== needAlt) return false;

  const pressedKey =
    e.code === 'Space' || e.key === ' '
      ? 'space'
      : e.key === 'Escape'
      ? 'esc'
      : e.key.toLowerCase();
  return pressedKey === keyToken || (keyToken === 'escape' && pressedKey === 'esc');
}

interface NavItem {
  id: Exclude<NavRoute, 'onboarding'>;
  label: string;
  icon: StitchIconName;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: 'home' },
  { id: 'planner', label: 'Planner', icon: 'calendar_today' },
  { id: 'projects', label: 'Projects', icon: 'layers' },
  { id: 'ai-assistant', label: 'AI Assistant', icon: 'auto_awesome' },
  { id: 'live-voice', label: 'Live Voice', icon: 'mic' },
  { id: 'student-center', label: 'Student Center', icon: 'school' },
  { id: 'notes', label: 'Notes', icon: 'description' },
  { id: 'profile', label: 'Profile', icon: 'person' },
];

interface DesktopShellProps {
  title: string;
  subtitle: string;
  headerRight?: React.ReactNode;
  showBell?: boolean;
  children: React.ReactNode;
}

export const DesktopShell: React.FC<DesktopShellProps> = ({
  title,
  subtitle,
  headerRight,
  showBell = true,
  children,
}) => {
  const {
    data,
    route,
    setRoute,
    quickAddOpen,
    setQuickAddOpen,
    notifications,
    markAllNotificationsRead,
    createTask,
    createEvent,
    createNote,
    createProject,
  } = useLifeOS();

  const [notifOpen, setNotifOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<'task' | 'event' | 'note' | 'project'>('task');
  const [qaTitle, setQaTitle] = useState('');
  const [qaCategory, setQaCategory] = useState('Deep Work');
  const [qaDate, setQaDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [qaStart, setQaStart] = useState('15:00');
  const [qaEnd, setQaEnd] = useState('16:00');
  const [qaContent, setQaContent] = useState('');
  const [saving, setSaving] = useState(false);

  const displayName = data?.settings.displayName ?? 'Christian Mercer';
  const firstName = displayName.split(' ')[0] || 'Christian';
  const planLabel = data?.settings.planLabel ?? 'Pro Plan';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeShortcut = data?.settings.quickAddShortcut ?? 'Ctrl + Shift + Space';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (matchesHumanShortcut(e, activeShortcut)) {
        e.preventDefault();
        setQuickAddOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeShortcut, setQuickAddOpen]);

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qaTitle.trim() || saving) return;
    setSaving(true);
    try {
      if (quickTab === 'task') {
        await createTask({
          title: qaTitle.trim(),
          tag: qaCategory.trim() || 'General',
          priority: 'high_impact',
          status: 'todo',
          dueLabel: 'Today',
          dueTime: qaStart || null,
          inDailyFocus: true,
        });
      } else if (quickTab === 'event') {
        await createEvent({
          category: qaCategory.trim() || 'Deep Work',
          title: qaTitle.trim(),
          description: qaContent.trim(),
          dateIso: qaDate,
          startTime: qaStart,
          endTime: qaEnd,
        });
      } else if (quickTab === 'note') {
        await createNote({
          title: qaTitle.trim(),
          category: qaCategory.trim() || 'General',
          tags: [qaCategory.trim() || 'Note'],
          content: qaContent,
        });
      } else {
        await createProject({
          category: qaCategory.trim() || 'Active Sprint',
          title: qaTitle.trim(),
          description: qaContent.trim() || 'Desktop initiative',
          progress: 0,
        });
      }
      setQaTitle('');
      setQaContent('');
      setQuickAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Persistent Desktop Left Sidebar (232px matching Stitch HTML) */}
      <aside className="w-[232px] shrink-0 bg-surface border-r border-outline flex flex-col justify-between p-5 min-h-screen sticky top-0 h-screen">
        <div className="flex flex-col gap-8">
          <button
            type="button"
            onClick={() => setRoute('onboarding')}
            className="flex items-center gap-3 px-2 pt-1 text-left"
          >
            <span className="w-3 h-3 rounded-full bg-primary shadow-[0_0_12px_rgba(115,46,228,0.85)]" />
            <span className="font-headline text-headline-sm text-on-surface">LifeOS</span>
          </button>

          <nav aria-label="Main navigation" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setRoute(item.id)}
                  className={
                    active
                      ? 'flex items-center gap-3 px-3.5 py-2.5 rounded-full bg-primary text-on-primary shadow-[0_0_20px_rgba(115,46,228,0.45)] transition-colors duration-state-change text-left'
                      : 'flex items-center gap-3 px-3.5 py-2.5 rounded-full text-on-surface-muted hover:text-on-surface hover:bg-surface-card transition-colors duration-state-change text-left'
                  }
                >
                  <AppIcon name={item.icon} size={20} filled={active} />
                  <span className="font-label text-label-lg">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Quick Action + User */}
        <div className="flex flex-col gap-4 pt-4 border-t border-outline">
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setRoute('profile')}
              className="flex items-center gap-2.5 text-left hover:opacity-90 transition-opacity"
            >
              <UserAvatar name={displayName} />
              <div className="flex flex-col">
                <span className="font-label text-label-md text-on-surface">{firstName}</span>
                <span className="font-label text-label-sm text-on-surface-muted">{planLabel}</span>
              </div>
            </button>
            <Button
              variant="icon-fab"
              aria-label="Quick add"
              title={`Quick add (${data?.settings.quickAddShortcut ?? 'Ctrl + Shift + Space'})`}
              onClick={() => setQuickAddOpen(true)}
            >
              <AppIcon name="add" size={22} />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="px-8 pt-7 pb-5 flex items-center justify-between gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-background">{title}</h1>
            <p className="font-body text-body-md text-on-surface-muted">{subtitle}</p>
          </div>
          <div className="flex items-center gap-3 relative">
            {headerRight}
            {data?.settings?.widgetEnabled !== false && (
              <Button
                variant="icon"
                aria-label="Open desktop widget"
                title="Open Desktop Companion Widget"
                onClick={() => void lifeosApi.showWidget()}
              >
                <AppIcon name="pin" size={18} />
              </Button>
            )}
            {showBell && (
              <div className="relative">
                <Button
                  variant="icon"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    if (!notifOpen) markAllNotificationsRead();
                  }}
                >
                  <AppIcon name="notifications" size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-primary-bright" />
                  )}
                </Button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-lg bg-surface-card border border-outline-purple shadow-[0_0_32px_rgba(115,46,228,0.28)] p-4 z-40 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="font-headline text-headline-sm text-on-surface">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="font-label text-label-sm text-on-surface-muted hover:text-on-surface"
                      >
                        Close
                      </button>
                    </div>
                    <div className="flex flex-col gap-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-md bg-surface-elevated border border-outline p-3 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-label text-label-md text-on-surface">
                              {n.title}
                            </span>
                            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                              {n.timeLabel}
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-on-surface-muted">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {children}
      </div>

      {/* Global Quick Add Modal (FAB & Ctrl+Shift+Space) */}
      <Modal
        open={quickAddOpen}
        title="Quick Capture"
        subtitle={`Shortcut: ${data?.settings.quickAddShortcut ?? 'Ctrl + Shift + Space'}`}
        onClose={() => setQuickAddOpen(false)}
      >
        <Tabs
          ariaLabel="Quick capture type"
          value={quickTab}
          onChange={setQuickTab}
          options={[
            { id: 'task', label: 'Task' },
            { id: 'event', label: 'Event' },
            { id: 'note', label: 'Note' },
            { id: 'project', label: 'Project' },
          ]}
        />

        <form onSubmit={handleQuickAddSubmit} className="flex flex-col gap-4">
          <InputField
            label="Title"
            autoFocus
            required
            placeholder={
              quickTab === 'task'
                ? 'e.g. Review CS 302 dynamic programming notes'
                : quickTab === 'event'
                ? 'e.g. Focus block'
                : quickTab === 'note'
                ? 'e.g. Architecture Ideas'
                : 'e.g. LifeOS Mobile Companion'
            }
            value={qaTitle}
            onChange={(e) => setQaTitle(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-4">
            <InputField
              label={quickTab === 'task' ? 'Tag' : 'Category'}
              value={qaCategory}
              onChange={(e) => setQaCategory(e.target.value)}
            />
            {quickTab === 'task' && (
              <InputField
                label="Time (optional)"
                type="time"
                value={qaStart}
                onChange={(e) => setQaStart(e.target.value)}
              />
            )}
            {quickTab === 'event' && (
              <InputField
                label="Date"
                type="date"
                value={qaDate}
                onChange={(e) => setQaDate(e.target.value)}
              />
            )}
          </div>

          {quickTab === 'event' && (
            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Start Time"
                type="time"
                value={qaStart}
                onChange={(e) => setQaStart(e.target.value)}
              />
              <InputField
                label="End Time"
                type="time"
                value={qaEnd}
                onChange={(e) => setQaEnd(e.target.value)}
              />
            </div>
          )}

          {(quickTab === 'note' || quickTab === 'project' || quickTab === 'event') && (
            <label className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface-subtle">
                {quickTab === 'note' ? 'Content' : 'Description'}
              </span>
              <textarea
                rows={3}
                value={qaContent}
                onChange={(e) => setQaContent(e.target.value)}
                className="w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
                placeholder="Write details..."
              />
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setQuickAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              <AppIcon name="add" size={16} />
              <span className="font-label text-label-lg">
                {saving ? 'Saving...' : `Save ${quickTab}`}
              </span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
