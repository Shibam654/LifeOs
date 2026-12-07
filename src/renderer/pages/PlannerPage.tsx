import React, { useMemo, useState } from 'react';
import type { EventDTO } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';

function buildWeekDays(): Array<{ dateIso: string; dayShort: string; dayNum: string; label: string }> {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  const items: Array<{ dateIso: string; dayShort: string; dayNum: string; label: string }> = [];
  for (let offset = -1; offset <= 5; offset++) {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateIso = `${y}-${m}-${day}`;
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNum = String(d.getDate());
    items.push({ dateIso, dayShort, dayNum, label: `${dayShort} ${dayNum}` });
  }
  return items;
}

function durationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return Math.max(15, eh * 60 + em - (sh * 60 + sm));
}

export const PlannerPage: React.FC = () => {
  const { data, createEvent, updateEvent, deleteEvent, autoScheduleDay } = useLifeOS();
  const weekDays = useMemo(() => buildWeekDays(), []);
  const todayIso = weekDays[1]?.dateIso ?? new Date().toISOString().slice(0, 10);

  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [autoScheduling, setAutoScheduling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventDTO | null>(null);
  const [formCategory, setFormCategory] = useState('Deep Work');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStart, setFormStart] = useState('10:00');
  const [formEnd, setFormEnd] = useState('11:00');
  const [formAgenda, setFormAgenda] = useState('');
  const [formUrl, setFormUrl] = useState('');

  const allEvents = data?.events ?? [];
  const dayEvents = useMemo(
    () =>
      allEvents
        .filter((e) => e.dateIso === selectedDateIso)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [allEvents, selectedDateIso]
  );

  const selectedEvent =
    dayEvents.find((e) => e.id === selectedEventId) ??
    dayEvents.find((e) => e.isHighlighted) ??
    dayEvents[0] ??
    null;

  const now = new Date();
  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const selectedMonthYear = new Date(`${selectedDateIso}T12:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const selectedDayInfo = weekDays.find((d) => d.dateIso === selectedDateIso);

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormCategory('Deep Work');
    setFormTitle('');
    setFormDesc('');
    setFormStart('10:00');
    setFormEnd('11:00');
    setFormAgenda('');
    setFormUrl('');
    setModalOpen(true);
  };

  const openEditModal = (ev: EventDTO) => {
    setEditingEvent(ev);
    setFormCategory(ev.category);
    setFormTitle(ev.title);
    setFormDesc(ev.description);
    setFormStart(ev.startTime);
    setFormEnd(ev.endTime);
    setFormAgenda(ev.agenda.join('\n'));
    setFormUrl(ev.meetingUrl ?? '');
    setModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const agendaLines = formAgenda
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (editingEvent) {
      await updateEvent({
        id: editingEvent.id,
        category: formCategory.trim() || 'General',
        title: formTitle.trim(),
        description: formDesc.trim(),
        agenda: agendaLines,
        dateIso: selectedDateIso,
        startTime: formStart,
        endTime: formEnd,
        meetingUrl: formUrl.trim() || null,
      });
    } else {
      const created = await createEvent({
        category: formCategory.trim() || 'General',
        title: formTitle.trim(),
        description: formDesc.trim(),
        agenda: agendaLines,
        dateIso: selectedDateIso,
        startTime: formStart,
        endTime: formEnd,
        meetingUrl: formUrl.trim() || null,
      });
      setSelectedEventId(created.id);
    }
    setModalOpen(false);
  };

  const handleAutoSchedule = async () => {
    if (autoScheduling) return;
    setAutoScheduling(true);
    setStatusMessage(null);
    try {
      const res = await autoScheduleDay(selectedDateIso);
      if (res.ok) {
        setStatusMessage(
          res.count && res.count > 0
            ? `Scheduled ${res.count} focus block${res.count > 1 ? 's' : ''} into open slots.`
            : 'No open slots or pending tasks to auto-schedule.'
        );
      } else {
        setStatusMessage(res.error ?? 'Auto-schedule failed.');
      }
    } finally {
      setAutoScheduling(false);
    }
  };

  // Interleave current-time indicator chronologically on today
  const currentTimeInsertedIndex = useMemo(() => {
    if (selectedDateIso !== todayIso) return -1;
    const idx = dayEvents.findIndex((ev) => ev.startTime > currentTimeStr);
    return idx === -1 ? dayEvents.length : idx;
  }, [dayEvents, selectedDateIso, todayIso, currentTimeStr]);

  return (
    <DesktopShell
      title="Planner"
      subtitle={`${selectedMonthYear} · ${dayEvents.length} scheduled blocks`}
      headerRight={
        <div className="flex items-center gap-3">
          <Button variant="with-icon" onClick={openCreateModal}>
            <AppIcon name="add" size={18} className="text-primary-bright" />
            <span className="font-label text-label-lg">New Block</span>
          </Button>
          <Button variant="with-icon" onClick={handleAutoSchedule} disabled={autoScheduling}>
            <AppIcon
              name={autoScheduling ? 'spinner' : 'auto_awesome'}
              size={18}
              className="text-primary-bright"
            />
            <span className="font-label text-label-lg">
              {autoScheduling ? 'Scheduling...' : 'Auto-schedule'}
            </span>
          </Button>
        </div>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Central Timeline */}
        <div className="col-span-8 flex flex-col gap-6">
          {/* Horizontal Date Selector */}
          <div className="grid grid-cols-7 gap-2.5 bg-surface-card border border-outline rounded-lg p-2.5">
            {weekDays.map((day) => {
              const active = day.dateIso === selectedDateIso;
              return (
                <button
                  key={day.dateIso}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedDateIso(day.dateIso)}
                  className={
                    active
                      ? 'flex flex-col items-center gap-1 py-2.5 rounded-md bg-primary text-on-primary shadow-[0_0_24px_rgba(115,46,228,0.55)]'
                      : 'flex flex-col items-center gap-1 py-2.5 rounded-md text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors duration-state-change'
                  }
                >
                  <span className="font-label text-label-sm">{day.dayShort}</span>
                  <span className="font-title text-title-md tabular-nums">{day.dayNum}</span>
                </button>
              );
            })}
          </div>

          {statusMessage && (
            <div className="rounded-md bg-surface-card border border-outline-purple px-4 py-2.5 flex items-center justify-between text-body-sm text-on-surface">
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-on-surface-muted hover:text-on-surface"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Vertical Daily Timeline */}
          <div className="flex flex-col gap-3">
            {dayEvents.map((ev, index) => {
              const isSelected = selectedEvent?.id === ev.id;
              return (
                <React.Fragment key={ev.id}>
                  {index === currentTimeInsertedIndex && (
                    <div className="grid grid-cols-12 gap-4 items-center py-2">
                      <span className="col-span-2 font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {currentTimeStr}
                      </span>
                      <div className="col-span-10 flex items-center">
                        <span className="w-2.5 h-2.5 rounded-full bg-primary-bright shadow-[0_0_12px_rgba(157,92,255,0.95)] shrink-0 animate-live-dot" />
                        <div className="flex-1 border-t-2 border-primary-bright shadow-[0_0_12px_rgba(115,46,228,0.85)]" />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-12 gap-4 items-start">
                    <span className="col-span-2 font-mono text-mono-sm text-on-surface-muted pt-4 tabular-nums">
                      {ev.startTime.slice(0, 2)}:00
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedEventId(ev.id)}
                      className={
                        isSelected
                          ? 'col-span-10 text-left rounded-md bg-surface-card border border-outline-purple p-4 shadow-[0_0_24px_rgba(115,46,228,0.16)] transition-colors duration-state-change'
                          : 'col-span-10 text-left rounded-md bg-surface-card border border-outline p-4 hover:border-outline-purple transition-colors duration-state-change'
                      }
                    >
                      <span
                        className={`font-label text-label-md ${
                          isSelected ? 'text-primary-bright' : 'text-on-surface-muted'
                        }`}
                      >
                        {ev.category}
                      </span>
                      <h3 className="font-title text-title-md text-on-surface mt-0.5">{ev.title}</h3>
                      <span className="font-mono text-mono-sm text-on-surface-muted mt-1 block tabular-nums">
                        {ev.startTime} - {ev.endTime}
                      </span>
                    </button>
                  </div>
                </React.Fragment>
              );
            })}

            {currentTimeInsertedIndex === dayEvents.length && (
              <div className="grid grid-cols-12 gap-4 items-center py-2">
                <span className="col-span-2 font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {currentTimeStr}
                </span>
                <div className="col-span-10 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary-bright shadow-[0_0_12px_rgba(157,92,255,0.95)] shrink-0 animate-live-dot" />
                  <div className="flex-1 border-t-2 border-primary-bright shadow-[0_0_12px_rgba(115,46,228,0.85)]" />
                </div>
              </div>
            )}

            {dayEvents.length === 0 && (
              <div className="rounded-lg bg-surface-card border border-outline p-8 text-center flex flex-col items-center gap-3">
                <p className="font-body text-body-md text-on-surface-muted">
                  No blocks scheduled for {selectedDayInfo?.label ?? selectedDateIso}.
                </p>
                <Button variant="primary" onClick={openCreateModal}>
                  <AppIcon name="add" size={16} />
                  <span className="font-label text-label-lg">Add Time Block</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Contextual Right Panel: Selected Block Details */}
        <aside className="col-span-4 flex flex-col gap-5">
          {selectedEvent ? (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-md">
                  {selectedEvent.category}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {durationMinutes(selectedEvent.startTime, selectedEvent.endTime)} min
                </span>
              </div>

              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {selectedEvent.title}
                </h2>
                <p className="font-mono text-mono-sm text-primary-bright mt-1 tabular-nums">
                  {selectedDayInfo?.label ?? selectedEvent.dateIso} · {selectedEvent.startTime} -{' '}
                  {selectedEvent.endTime}
                </p>
              </div>

              {selectedEvent.description && (
                <p className="font-body text-body-sm text-on-surface-muted">
                  {selectedEvent.description}
                </p>
              )}

              {selectedEvent.agenda.length > 0 && (
                <div className="flex flex-col gap-2 pt-3 border-t border-outline">
                  <span className="font-label text-label-md text-on-surface-muted">Agenda</span>
                  {selectedEvent.agenda.map((item, idx) => (
                    <span key={idx} className="font-body text-body-sm text-on-surface">
                      {item}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {selectedEvent.meetingUrl ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => void lifeosApi.openExternalUrl(selectedEvent.meetingUrl!)}
                  >
                    <span className="font-label text-label-lg">Join Call</span>
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => openEditModal(selectedEvent)}
                  >
                    <span className="font-label text-label-lg">Edit Block</span>
                  </Button>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => openEditModal(selectedEvent)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label="Delete block"
                    onClick={() => void deleteEvent(selectedEvent.id)}
                  >
                    <AppIcon name="trash" size={16} className="text-error" />
                  </Button>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm text-on-surface">Block Details</h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                Select any timeline block to inspect its agenda, or create a new block.
              </p>
            </section>
          )}
        </aside>
      </main>

      <Modal
        open={modalOpen}
        title={editingEvent ? 'Edit Time Block' : 'New Time Block'}
        subtitle={`Date: ${selectedDateIso}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveEvent} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Category"
              required
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
            />
            <InputField
              label="Title"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Start Time"
              type="time"
              required
              value={formStart}
              onChange={(e) => setFormStart(e.target.value)}
            />
            <InputField
              label="End Time"
              type="time"
              required
              value={formEnd}
              onChange={(e) => setFormEnd(e.target.value)}
            />
          </div>

          <label className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface-subtle">Description</span>
            <textarea
              rows={2}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              className="w-full rounded bg-surface border border-outline px-4 py-2 text-body-md text-on-surface focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface-subtle">
              Agenda (one item per line)
            </span>
            <textarea
              rows={3}
              value={formAgenda}
              onChange={(e) => setFormAgenda(e.target.value)}
              className="w-full rounded bg-surface border border-outline px-4 py-2 text-body-md text-on-surface focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
            />
          </label>

          <InputField
            label="Meeting URL (optional)"
            type="url"
            placeholder="https://meet.google.com/..."
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Block
            </Button>
          </div>
        </form>
      </Modal>
    </DesktopShell>
  );
};
