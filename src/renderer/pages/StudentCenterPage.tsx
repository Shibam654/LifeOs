import React, { useMemo, useState } from 'react';
import type { AttendanceStatus, SubjectDTO } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function percentToGpa(subjects: SubjectDTO[]): string {
  if (subjects.length === 0) return '0.00';
  let totalPoints = 0;
  let totalCredits = 0;
  for (const s of subjects) {
    const gpa =
      s.gradePercent >= 93
        ? 4.0
        : s.gradePercent >= 90
        ? 3.7
        : s.gradePercent >= 87
        ? 3.3
        : s.gradePercent >= 83
        ? 3.0
        : 2.7;
    totalPoints += gpa * s.credits;
    totalCredits += s.credits;
  }
  return (totalPoints / Math.max(1, totalCredits)).toFixed(2);
}

export const StudentCenterPage: React.FC = () => {
  const {
    data,
    focusTimer,
    startFocusTimer,
    toggleFocusTimer,
    resetFocusTimer,
    createSubject,
    updateSubject,
    deleteSubject,
    createAttendance,
    deleteAttendance,
    createAssignment,
    updateAssignment,
    deleteAssignment,
  } = useLifeOS();

  const subjects = data?.subjects ?? [];
  const assignments = data?.assignments ?? [];
  const attendance = data?.attendance ?? [];
  const settings = data?.settings;

  const [selectedSubject, setSelectedSubject] = useState<SubjectDTO | null>(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [deadlineModalOpen, setDeadlineModalOpen] = useState(false);

  // New Course form
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseGrade, setCourseGrade] = useState(92);
  const [courseCredits, setCourseCredits] = useState(3);

  // New Assignment form
  const [assignSubjectId, setAssignSubjectId] = useState<string>('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignType, setAssignType] = useState('Submission portal');
  const [assignDueLabel, setAssignDueLabel] = useState('Fri 18:00');

  // Attendance form inside subject modal
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('present');
  const [attNotes, setAttNotes] = useState('');

  const gpaString = useMemo(() => percentToGpa(subjects), [subjects]);
  const weeklyHours = ((settings?.weeklyStudyMinutes ?? 870) / 60).toFixed(1);

  const pendingAssignments = useMemo(
    () => assignments.filter((a) => a.status === 'pending'),
    [assignments]
  );

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim()) return;
    await createSubject({
      code: courseCode.trim().toUpperCase(),
      name: courseName.trim(),
      gradePercent: courseGrade,
      credits: courseCredits,
    });
    setCourseCode('');
    setCourseName('');
    setCourseModalOpen(false);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSubjectId = Number(assignSubjectId || subjects[0]?.id);
    if (!targetSubjectId || !assignTitle.trim()) return;
    await createAssignment({
      subjectId: targetSubjectId,
      title: assignTitle.trim(),
      submissionType: assignType.trim() || 'Submission portal',
      dueLabel: assignDueLabel.trim() || 'Fri 18:00',
      dueAt: new Date().toISOString().slice(0, 10),
    });
    setAssignTitle('');
    setDeadlineModalOpen(false);
  };

  const handleLogAttendance = async (subjectId: number) => {
    await createAttendance({
      subjectId,
      dateIso: new Date().toISOString().slice(0, 10),
      status: attStatus,
      notes: attNotes.trim() || null,
    });
    setAttNotes('');
  };

  return (
    <DesktopShell
      title="Student Center"
      subtitle={`Fall Semester 2026 · ${subjects.length} enrolled courses`}
      headerRight={
        <div className="flex items-center gap-3">
          <Button variant="with-icon" onClick={() => setCourseModalOpen(true)}>
            <AppIcon name="add" size={16} className="text-primary-bright" />
            <span className="font-label text-label-md">Add Course</span>
          </Button>
          <span className="font-mono text-mono-sm text-primary-bright bg-surface-card border border-outline-purple px-3.5 py-2 rounded-full tabular-nums">
            GPA {gpaString}
          </span>
        </div>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Courses & Deadlines */}
        <div className="col-span-8 flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-5 items-stretch">
            {subjects.map((subject, idx) => {
              const nextAssignment = pendingAssignments.find((a) => a.subjectId === subject.id);
              const featured = subject.isFeatured || idx === 0;
              return (
                <article
                  key={subject.id}
                  onClick={() => setSelectedSubject(subject)}
                  className={
                    featured
                      ? 'cursor-pointer rounded-lg bg-surface-card border border-outline-purple p-5 shadow-[0_0_24px_rgba(115,46,228,0.16)] flex flex-col justify-between gap-4 hover:bg-surface-elevated transition-colors'
                      : 'cursor-pointer rounded-lg bg-surface-card border border-outline p-5 flex flex-col justify-between gap-4 hover:border-outline-purple hover:bg-surface-elevated transition-colors'
                  }
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span
                        className={`font-mono text-mono-sm ${
                          featured ? 'text-primary-bright' : 'text-on-surface-muted'
                        }`}
                      >
                        {subject.code}
                      </span>
                      <h2 className="font-headline text-headline-sm text-on-surface mt-0.5">
                        {subject.name}
                      </h2>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {subject.gradePercent}%
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {nextAssignment
                      ? `Next: ${nextAssignment.title} (${nextAssignment.dueLabel})`
                      : 'No pending assignments · Click for attendance & grades'}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Upcoming Academic Deadlines */}
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">Upcoming Deadlines</h2>
              <button
                type="button"
                onClick={() => {
                  setAssignSubjectId(String(subjects[0]?.id ?? ''));
                  setDeadlineModalOpen(true);
                }}
                className="font-label text-label-md text-primary-bright hover:underline"
              >
                + Add Deadline
              </button>
            </div>
            <div className="flex flex-col divide-y divide-outline">
              {assignments.map((a) => {
                const sub = subjects.find((s) => s.id === a.subjectId);
                const submitted = a.status !== 'pending';
                return (
                  <div key={a.id} className="py-3.5 flex items-center justify-between gap-4 group">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={submitted}
                        onChange={() =>
                          void updateAssignment({
                            id: a.id,
                            status: submitted ? 'pending' : 'submitted',
                          })
                        }
                        className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                      />
                      <div>
                        <span
                          className={`font-title text-title-md ${
                            submitted ? 'text-on-surface-muted line-through' : 'text-on-surface'
                          }`}
                        >
                          {a.title}
                        </span>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          {sub?.code ?? 'Course'} · {a.submissionType}
                        </p>
                      </div>
                    </label>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          submitted ? 'text-success' : 'text-primary-bright'
                        }`}
                      >
                        {submitted ? 'Submitted' : a.dueLabel}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete assignment"
                        onClick={() => void deleteAssignment(a.id)}
                        className="opacity-0 group-hover:opacity-100 text-on-surface-muted hover:text-error transition-opacity"
                      >
                        <AppIcon name="trash" size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
              {assignments.length === 0 && (
                <p className="py-4 font-body text-body-sm text-on-surface-muted">
                  No deadlines queued.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Contextual Right Panel: Study Focus Timer */}
        <aside className="col-span-4 flex flex-col gap-5">
          <section className="rounded-lg bg-gradient-to-b from-surface-card to-primary-container border border-outline-purple p-6 shadow-[0_0_28px_rgba(115,46,228,0.2)] flex flex-col items-center text-center gap-4">
            <span className="font-label text-label-md text-primary-bright">Study Focus Timer</span>
            <span className="font-mono text-display-lg text-on-surface tabular-nums">
              {formatClock(focusTimer.remainingSeconds)}
            </span>
            <p className="font-body text-body-sm text-on-surface-muted">{focusTimer.label}</p>
            <div className="w-full flex items-center gap-2">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  if (focusTimer.mode === 'study') {
                    toggleFocusTimer();
                  } else {
                    startFocusTimer(
                      45,
                      `${subjects[0]?.code ?? 'CS 302'} · Deep Study Block`,
                      'study',
                      subjects[0]?.code
                    );
                  }
                }}
              >
                <AppIcon name={focusTimer.running ? 'pause' : 'play_arrow'} size={18} />
                <span className="font-label text-label-lg">
                  {focusTimer.running ? 'Pause Study Block' : 'Start Study Block'}
                </span>
              </Button>
              <Button
                variant="icon"
                aria-label="Reset timer"
                onClick={() => resetFocusTimer(45)}
              >
                <AppIcon name="reset" size={16} />
              </Button>
            </div>
          </section>

          <section className="rounded-lg bg-surface-card border border-outline p-5 flex items-center justify-between">
            <div>
              <span className="font-label text-label-md text-on-surface-muted">
                Weekly study hours
              </span>
              <p className="font-headline text-headline-sm text-on-surface tabular-nums mt-0.5">
                {weeklyHours} hrs
              </p>
            </div>
            <span className="font-mono text-mono-sm text-primary-bright tabular-nums">+2.5h</span>
          </section>
        </aside>
      </main>

      {/* Course Detail & Attendance Modal */}
      <Modal
        open={Boolean(selectedSubject)}
        title={selectedSubject ? `${selectedSubject.code} — ${selectedSubject.name}` : ''}
        subtitle={
          selectedSubject
            ? `${selectedSubject.credits} Credits · Current Grade ${selectedSubject.gradePercent}%`
            : undefined
        }
        onClose={() => setSelectedSubject(null)}
        maxWidthClass="max-w-xl"
      >
        {selectedSubject && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-3 flex-1">
                <span className="font-label text-label-md text-on-surface-subtle shrink-0">
                  Grade %
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={selectedSubject.gradePercent}
                  onChange={async (e) => {
                    const next = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    const updated = await updateSubject({
                      id: selectedSubject.id,
                      gradePercent: next,
                    });
                    setSelectedSubject(updated);
                  }}
                  className="w-24 rounded bg-surface border border-outline px-3 py-1.5 font-mono text-mono-md text-on-surface focus:border-primary-bright focus:outline-none"
                />
              </label>

              <Button
                variant="secondary"
                onClick={async () => {
                  await deleteSubject(selectedSubject.id);
                  setSelectedSubject(null);
                }}
              >
                <AppIcon name="trash" size={16} className="text-error" />
                <span>Remove Course</span>
              </Button>
            </div>

            <div className="border-t border-outline pt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-headline-sm text-on-surface">Attendance Log</h3>
                <span className="font-mono text-mono-sm text-primary-bright tabular-nums">
                  {(() => {
                    const logs = attendance.filter((a) => a.subjectId === selectedSubject.id);
                    if (logs.length === 0) return '100% rate';
                    const present = logs.filter((a) => a.status !== 'absent').length;
                    return `${Math.round((present / logs.length) * 100)}% (${present}/${logs.length})`;
                  })()}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                  className="rounded bg-surface border border-outline px-3 py-2 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="excused">Excused</option>
                </select>
                <input
                  type="text"
                  placeholder="Lecture topic or note..."
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  className="flex-1 rounded bg-surface border border-outline px-3 py-2 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                />
                <Button
                  variant="primary"
                  className="!px-4 !py-2"
                  onClick={() => void handleLogAttendance(selectedSubject.id)}
                >
                  Log
                </Button>
              </div>

              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {attendance
                  .filter((a) => a.subjectId === selectedSubject.id)
                  .map((log) => (
                    <div
                      key={log.id}
                      className="rounded bg-surface-elevated border border-outline px-3 py-2 flex items-center justify-between text-body-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {log.dateIso}
                        </span>
                        <span
                          className={
                            log.status === 'present'
                              ? 'text-success font-label text-label-sm uppercase'
                              : log.status === 'absent'
                              ? 'text-error font-label text-label-sm uppercase'
                              : 'text-warning font-label text-label-sm uppercase'
                          }
                        >
                          {log.status}
                        </span>
                        {log.notes && <span className="text-on-surface-muted">{log.notes}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAttendance(log.id)}
                        className="text-on-surface-muted hover:text-error"
                      >
                        <AppIcon name="trash" size={14} />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Course Modal */}
      <Modal open={courseModalOpen} title="Add Course" onClose={() => setCourseModalOpen(false)}>
        <form onSubmit={handleCreateCourse} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Course Code"
              required
              autoFocus
              placeholder="e.g. CS 410"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
            />
            <InputField
              label="Course Name"
              required
              placeholder="e.g. Operating Systems"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Grade (%)"
              type="number"
              min={0}
              max={100}
              value={courseGrade}
              onChange={(e) => setCourseGrade(Number(e.target.value))}
            />
            <InputField
              label="Credits"
              type="number"
              min={1}
              max={6}
              value={courseCredits}
              onChange={(e) => setCourseCredits(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Course
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Deadline Modal */}
      <Modal
        open={deadlineModalOpen}
        title="New Academic Deadline"
        onClose={() => setDeadlineModalOpen(false)}
      >
        <form onSubmit={handleCreateAssignment} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface-subtle">Course</span>
            <select
              value={assignSubjectId}
              onChange={(e) => setAssignSubjectId(e.target.value)}
              className="w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface focus:border-primary-bright focus:outline-none"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </label>
          <InputField
            label="Assignment Title"
            required
            autoFocus
            value={assignTitle}
            onChange={(e) => setAssignTitle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Submission Type"
              value={assignType}
              onChange={(e) => setAssignType(e.target.value)}
            />
            <InputField
              label="Due Label"
              value={assignDueLabel}
              onChange={(e) => setAssignDueLabel(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setDeadlineModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add Deadline
            </Button>
          </div>
        </form>
      </Modal>
    </DesktopShell>
  );
};
