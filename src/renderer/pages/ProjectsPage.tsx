import React, { useMemo, useState } from 'react';
import type { GoalDTO, HabitDTO, ProjectDTO, TaskPriority } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { Modal } from '../components/Modal';
import { Tabs } from '../components/Tabs';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';

type ProjectsTab = 'projects' | 'tasks' | 'goals' | 'habits';

export const ProjectsPage: React.FC = () => {
  const {
    data,
    createProject,
    updateProject,
    deleteProject,
    createTask,
    updateTask,
    deleteTask,
    breakdownTask,
    createGoal,
    updateGoal,
    deleteGoal,
    createHabit,
    logHabitToday,
    deleteHabit,
  } = useLifeOS();

  const [activeTab, setActiveTab] = useState<ProjectsTab>('projects');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectDTO | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalDTO | null>(null);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [breakingDownId, setBreakingDownId] = useState<number | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTag, setTaskTag] = useState('High Impact');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('high_impact');
  const [taskDueLabel, setTaskDueLabel] = useState('Today');
  const [taskDueTime, setTaskDueTime] = useState('');
  const [taskProjectId, setTaskProjectId] = useState<string>('');

  // Project form state
  const [projCategory, setProjCategory] = useState('Active Sprint');
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projProgress, setProjProgress] = useState(0);

  // Goal form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalQuarter, setGoalQuarter] = useState('Q4');
  const [goalProgress, setGoalProgress] = useState(50);

  // Habit form state
  const [habitTitle, setHabitTitle] = useState('');
  const [habitTarget, setHabitTarget] = useState(5);

  const projects = data?.projects ?? [];
  const tasks = data?.tasks ?? [];
  const goals = data?.goals ?? [];
  const habits = data?.habits ?? [];

  const activeTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'done').length,
    [tasks]
  );

  const visibleTasks = useMemo(() => {
    if (selectedProjectId && activeTab === 'projects') {
      return tasks.filter((t) => t.projectId === selectedProjectId);
    }
    return tasks;
  }, [tasks, selectedProjectId, activeTab]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await createTask({
      projectId: taskProjectId ? Number(taskProjectId) : null,
      title: taskTitle.trim(),
      tag: taskTag.trim() || 'General',
      priority: taskPriority,
      dueLabel: taskDueLabel.trim() || 'Today',
      dueTime: taskDueTime.trim() || null,
      status: 'todo',
    });
    setTaskTitle('');
    setTaskDueTime('');
    setTaskModalOpen(false);
  };

  const openProjectModal = (proj?: ProjectDTO) => {
    if (proj) {
      setEditingProject(proj);
      setProjCategory(proj.category);
      setProjTitle(proj.title);
      setProjDesc(proj.description);
      setProjProgress(proj.progress);
    } else {
      setEditingProject(null);
      setProjCategory('Active Sprint');
      setProjTitle('');
      setProjDesc('');
      setProjProgress(0);
    }
    setProjectModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    if (editingProject) {
      await updateProject({
        id: editingProject.id,
        category: projCategory.trim(),
        title: projTitle.trim(),
        description: projDesc.trim(),
        progress: projProgress,
      });
    } else {
      await createProject({
        category: projCategory.trim(),
        title: projTitle.trim(),
        description: projDesc.trim(),
        progress: projProgress,
      });
    }
    setProjectModalOpen(false);
  };

  const openGoalModal = (goal?: GoalDTO) => {
    if (goal) {
      setEditingGoal(goal);
      setGoalTitle(goal.title);
      setGoalQuarter(goal.quarter);
      setGoalProgress(goal.progress);
    } else {
      setEditingGoal(null);
      setGoalTitle('');
      setGoalQuarter('Q4');
      setGoalProgress(0);
    }
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    if (editingGoal) {
      await updateGoal({
        id: editingGoal.id,
        title: goalTitle.trim(),
        quarter: goalQuarter.trim(),
        progress: goalProgress,
      });
    } else {
      await createGoal({
        title: goalTitle.trim(),
        quarter: goalQuarter.trim(),
        progress: goalProgress,
      });
    }
    setGoalModalOpen(false);
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    await createHabit({
      title: habitTitle.trim(),
      weeklyTarget: habitTarget,
    });
    setHabitTitle('');
    setHabitModalOpen(false);
  };

  const handleBreakdown = async (taskId: number) => {
    setBreakingDownId(taskId);
    setAiError(null);
    const res = await breakdownTask(taskId);
    if (!res.ok) {
      setAiError(res.error ?? 'Failed to break down task.');
    }
    setBreakingDownId(null);
  };

  return (
    <DesktopShell
      title="Projects & Tasks"
      subtitle={`${projects.length} active initiatives · ${activeTasksCount} tasks in queue`}
      headerRight={
        <Tabs
          ariaLabel="Projects sections"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { id: 'projects', label: 'Projects' },
            { id: 'tasks', label: 'Tasks' },
            { id: 'goals', label: 'Goals' },
            { id: 'habits', label: 'Habits' },
          ]}
        />
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Main Column */}
        <div className="col-span-8 flex flex-col gap-6">
          {aiError && (
            <div className="rounded-md bg-surface-card border border-error/50 px-4 py-3 flex items-center justify-between text-body-sm text-error">
              <span>{aiError}</span>
              <button type="button" onClick={() => setAiError(null)} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'projects' && (
            <>
              <div className="grid grid-cols-3 gap-5 items-stretch">
                {projects.map((project, idx) => {
                  const active =
                    selectedProjectId === project.id ||
                    (selectedProjectId === null && idx === 0);
                  return (
                    <article
                      key={project.id}
                      onClick={() =>
                        setSelectedProjectId((prev) => (prev === project.id ? null : project.id))
                      }
                      className={
                        active
                          ? 'cursor-pointer rounded-lg bg-surface-card border border-outline-purple p-5 shadow-[0_0_24px_rgba(115,46,228,0.16)] flex flex-col justify-between gap-4 transition-colors duration-state-change'
                          : 'cursor-pointer rounded-lg bg-surface-card border border-outline hover:border-outline-purple p-5 flex flex-col justify-between gap-4 transition-colors duration-state-change'
                      }
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-label text-label-md ${
                              active ? 'text-primary-bright' : 'text-on-surface-muted'
                            }`}
                          >
                            {project.category}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openProjectModal(project);
                            }}
                            className="font-label text-label-sm text-on-surface-muted hover:text-on-surface"
                          >
                            Edit
                          </button>
                        </div>
                        <h2 className="font-headline text-headline-sm text-on-surface mt-1">
                          {project.title}
                        </h2>
                        <p className="font-body text-body-sm text-on-surface-muted mt-1">
                          {project.description}
                        </p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-md text-on-surface-muted">
                            Progress
                          </span>
                          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                            {project.progress}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            style={{ width: `${project.progress}%` }}
                            className="h-full rounded-full bg-primary transition-all duration-300"
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex items-center justify-end">
                <Button variant="secondary" onClick={() => openProjectModal()}>
                  <AppIcon name="add" size={16} />
                  <span className="font-label text-label-md">New Project</span>
                </Button>
              </div>
            </>
          )}

          {(activeTab === 'projects' || activeTab === 'tasks') && (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <h2 className="font-headline text-headline-sm text-on-surface">Current tasks</h2>
                  {selectedProjectId && activeTab === 'projects' && (
                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(null)}
                      className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm"
                    >
                      Filtered · Clear
                    </button>
                  )}
                </div>
                <Button
                  variant="primary"
                  className="!px-4 !py-2"
                  onClick={() => setTaskModalOpen(true)}
                >
                  <AppIcon name="add" size={16} />
                  <span className="font-label text-label-md">New Task</span>
                </Button>
              </div>

              <div className="flex flex-col divide-y divide-outline">
                {visibleTasks.map((task) => {
                  const done = task.status === 'done';
                  return (
                    <div
                      key={task.id}
                      className="py-3.5 flex items-center justify-between gap-4 group"
                    >
                      <label className="flex items-center gap-3 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() =>
                            void updateTask({
                              id: task.id,
                              status: done ? 'todo' : 'done',
                            })
                          }
                          className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                        />
                        <span
                          className={`font-body text-body-md truncate ${
                            done ? 'text-on-surface-muted line-through' : 'text-on-surface'
                          }`}
                        >
                          {task.title}
                        </span>
                      </label>
                      <div className="flex items-center gap-3 shrink-0">
                        {!done && (
                          <button
                            type="button"
                            title="Break down with Gemini AI"
                            onClick={() => void handleBreakdown(task.id)}
                            disabled={breakingDownId === task.id}
                            className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-elevated border border-outline-purple font-label text-label-sm text-primary-bright transition-opacity"
                          >
                            <AppIcon
                              name={breakingDownId === task.id ? 'spinner' : 'auto_awesome'}
                              size={12}
                            />
                            <span>Split</span>
                          </button>
                        )}
                        <span
                          className={
                            done
                              ? 'px-2.5 py-1 rounded-full bg-surface-elevated text-success font-label text-label-sm'
                              : task.priority === 'high_impact'
                              ? 'px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm'
                              : 'px-2.5 py-1 rounded-full bg-surface-elevated text-on-surface-muted font-label text-label-sm'
                          }
                        >
                          {done ? 'Done' : task.tag}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {task.dueTime ?? task.dueLabel}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete task"
                          onClick={() => void deleteTask(task.id)}
                          className="opacity-0 group-hover:opacity-100 text-on-surface-muted hover:text-error transition-opacity"
                        >
                          <AppIcon name="trash" size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {visibleTasks.length === 0 && (
                  <p className="py-4 font-body text-body-sm text-on-surface-muted">
                    No tasks found. Click &ldquo;New Task&rdquo; to create one.
                  </p>
                )}
              </div>
            </section>
          )}

          {activeTab === 'goals' && (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-on-surface">All Goals</h2>
                <Button variant="primary" className="!px-4 !py-2" onClick={() => openGoalModal()}>
                  <AppIcon name="add" size={16} />
                  <span className="font-label text-label-md">New Goal</span>
                </Button>
              </div>
              <div className="flex flex-col gap-4">
                {goals.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="font-label text-label-sm text-primary-bright">
                          {g.quarter}
                        </span>
                        <h3 className="font-title text-title-md text-on-surface">{g.title}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-mono-sm text-primary-bright tabular-nums">
                          {g.progress}%
                        </span>
                        <Button variant="secondary" onClick={() => openGoalModal(g)}>
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => void deleteGoal(g.id)}
                          className="text-on-surface-muted hover:text-error p-1"
                        >
                          <AppIcon name="trash" size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                      <div style={{ width: `${g.progress}%` }} className="h-full rounded-full bg-primary" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'habits' && (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-on-surface">Habit Tracker</h2>
                <Button
                  variant="primary"
                  className="!px-4 !py-2"
                  onClick={() => setHabitModalOpen(true)}
                >
                  <AppIcon name="add" size={16} />
                  <span className="font-label text-label-md">New Habit</span>
                </Button>
              </div>
              <div className="flex flex-col gap-3">
                {habits.map((h: HabitDTO) => {
                  const todayIso = new Date().toISOString().slice(0, 10);
                  const doneToday = h.lastCompletedDate === todayIso;
                  return (
                    <div
                      key={h.id}
                      className="rounded-md bg-surface-elevated border border-outline p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <h3 className="font-title text-title-md text-on-surface">{h.title}</h3>
                        <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {h.streakDays}d streak · {h.weeklyCompleted}/{h.weeklyTarget} this week
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant={doneToday ? 'secondary' : 'primary'}
                          onClick={() => void logHabitToday(h.id)}
                          disabled={doneToday}
                        >
                          <AppIcon name="check" size={16} />
                          <span>{doneToday ? 'Logged today' : 'Log today'}</span>
                        </Button>
                        <button
                          type="button"
                          onClick={() => void deleteHabit(h.id)}
                          className="text-on-surface-muted hover:text-error p-1"
                        >
                          <AppIcon name="trash" size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Contextual Right Panel: Goals & Habits */}
        <aside className="col-span-4 flex flex-col gap-5">
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">Q4 Goals</h2>
              <button
                type="button"
                onClick={() => openGoalModal()}
                className="font-label text-label-sm text-primary-bright hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {goals.map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => openGoalModal(goal)}
                  className="text-left flex flex-col gap-1.5 hover:opacity-90"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-on-surface">{goal.title}</span>
                    <span className="font-mono text-mono-sm text-primary-bright tabular-nums">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      style={{ width: `${goal.progress}%` }}
                      className="h-full rounded-full bg-primary transition-all duration-300"
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">Daily Habits</h2>
              <button
                type="button"
                onClick={() => setHabitModalOpen(true)}
                className="font-label text-label-sm text-primary-bright hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {habits.map((habit, i) => (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => void logHabitToday(habit.id)}
                  className="flex items-center justify-between text-left hover:text-primary-bright transition-colors"
                >
                  <span className="font-body text-body-sm text-on-surface">{habit.title}</span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      i === 0 ? 'text-primary-bright' : 'text-on-surface-muted'
                    }`}
                  >
                    {habit.streakDays > 0
                      ? `${habit.streakDays}d streak`
                      : `${habit.weeklyCompleted}/${habit.weeklyTarget} this wk`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </main>

      {/* New Task Modal */}
      <Modal open={taskModalOpen} title="New Task" onClose={() => setTaskModalOpen(false)}>
        <form onSubmit={handleCreateTask} className="flex flex-col gap-4">
          <InputField
            label="Task Title"
            required
            autoFocus
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="e.g. Finalize Design System v2 dark surfaces"
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Tag"
              value={taskTag}
              onChange={(e) => setTaskTag(e.target.value)}
            />
            <label className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface-subtle">Priority</span>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                className="w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
              >
                <option value="high_impact">High Impact</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <InputField
              label="Due Label"
              value={taskDueLabel}
              onChange={(e) => setTaskDueLabel(e.target.value)}
            />
            <InputField
              label="Time (optional)"
              type="time"
              value={taskDueTime}
              onChange={(e) => setTaskDueTime(e.target.value)}
            />
            <label className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface-subtle">Project</span>
              <select
                value={taskProjectId}
                onChange={(e) => setTaskProjectId(e.target.value)}
                className="w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Project Modal */}
      <Modal
        open={projectModalOpen}
        title={editingProject ? 'Edit Project' : 'New Project'}
        onClose={() => setProjectModalOpen(false)}
      >
        <form onSubmit={handleSaveProject} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Category"
              required
              value={projCategory}
              onChange={(e) => setProjCategory(e.target.value)}
            />
            <InputField
              label="Title"
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
            />
          </div>
          <InputField
            label="Description"
            value={projDesc}
            onChange={(e) => setProjDesc(e.target.value)}
          />
          <label className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface-subtle">
              Progress ({projProgress}%)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={projProgress}
              onChange={(e) => setProjProgress(Number(e.target.value))}
              className="accent-primary"
            />
          </label>
          <div className="flex items-center justify-between pt-2">
            {editingProject ? (
              <Button
                variant="secondary"
                onClick={async () => {
                  await deleteProject(editingProject.id);
                  setProjectModalOpen(false);
                }}
              >
                <AppIcon name="trash" size={16} className="text-error" />
                <span>Delete</span>
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setProjectModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Project
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        title={editingGoal ? 'Edit Goal' : 'New Goal'}
        onClose={() => setGoalModalOpen(false)}
      >
        <form onSubmit={handleSaveGoal} className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <InputField
                label="Goal Title"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
              />
            </div>
            <InputField
              label="Quarter"
              required
              value={goalQuarter}
              onChange={(e) => setGoalQuarter(e.target.value)}
            />
          </div>
          <label className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface-subtle">
              Progress ({goalProgress}%)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={goalProgress}
              onChange={(e) => setGoalProgress(Number(e.target.value))}
              className="accent-primary"
            />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Goal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Habit Modal */}
      <Modal open={habitModalOpen} title="New Habit" onClose={() => setHabitModalOpen(false)}>
        <form onSubmit={handleCreateHabit} className="flex flex-col gap-4">
          <InputField
            label="Habit Title"
            required
            autoFocus
            value={habitTitle}
            onChange={(e) => setHabitTitle(e.target.value)}
            placeholder="e.g. 90m Deep Focus"
          />
          <InputField
            label="Weekly Target (days)"
            type="number"
            min={1}
            max={7}
            value={habitTarget}
            onChange={(e) => setHabitTarget(Number(e.target.value))}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setHabitModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Habit
            </Button>
          </div>
        </form>
      </Modal>
    </DesktopShell>
  );
};
