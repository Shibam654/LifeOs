import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AiConversationDTO,
  AiMemoryDTO,
  AppSettingsDTO,
  AssignmentDTO,
  AttachmentDTO,
  AttendanceDTO,
  EventDTO,
  GoalDTO,
  HabitDTO,
  LifeOSBootstrapData,
  LiveVoiceSessionDTO,
  NavRoute,
  NoteDTO,
  NotificationItem,
  ProjectDTO,
  SubjectDTO,
  TaskDTO,
  WorkspaceDatabaseDTO,
} from '../../shared/types';
import type {
  AddWorkspaceDbPropertyInput,
  CreateAiMemoryInput,
  CreateAssignmentInput,
  CreateAttendanceInput,
  CreateEventInput,
  CreateGoalInput,
  CreateHabitInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateSubjectInput,
  CreateTaskInput,
  CreateWorkspaceDatabaseInput,
  CreateWorkspaceDbRowInput,
  SaveNoteBlocksInput,
  SendAiMessageInput,
  SendVoiceMessageInput,
  UpdateAssignmentInput,
  UpdateEventInput,
  UpdateGoalInput,
  UpdateHabitInput,
  UpdateNoteInput,
  UpdateProjectInput,
  UpdateSettingsInput,
  UpdateSubjectInput,
  UpdateTaskInput,
  UpdateWorkspaceDatabaseInput,
  UpdateWorkspaceDbRowInput,
} from '../../shared/ipc';
import { lifeosApi } from '../services/api';

interface FocusTimerState {
  running: boolean;
  mode: 'focus' | 'study';
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  subjectCode?: string;
}

interface LifeOSContextValue {
  loading: boolean;
  route: NavRoute;
  setRoute: (route: NavRoute) => void;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  data: LifeOSBootstrapData | null;
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
  focusTimer: FocusTimerState;
  startFocusTimer: (minutes: number, label: string, mode: 'focus' | 'study', subjectCode?: string) => void;
  toggleFocusTimer: () => void;
  resetFocusTimer: (minutes?: number) => void;
  reload: () => Promise<void>;

  // Mutations
  createProject: (input: CreateProjectInput) => Promise<ProjectDTO>;
  updateProject: (input: UpdateProjectInput) => Promise<ProjectDTO>;
  deleteProject: (id: number) => Promise<void>;

  createTask: (input: CreateTaskInput) => Promise<TaskDTO>;
  updateTask: (input: UpdateTaskInput) => Promise<TaskDTO>;
  deleteTask: (id: number) => Promise<void>;
  breakdownTask: (taskId: number) => Promise<{ ok: boolean; error?: string }>;

  createGoal: (input: CreateGoalInput) => Promise<GoalDTO>;
  updateGoal: (input: UpdateGoalInput) => Promise<GoalDTO>;
  deleteGoal: (id: number) => Promise<void>;

  createHabit: (input: CreateHabitInput) => Promise<HabitDTO>;
  updateHabit: (input: UpdateHabitInput) => Promise<HabitDTO>;
  logHabitToday: (id: number) => Promise<HabitDTO>;
  deleteHabit: (id: number) => Promise<void>;

  createEvent: (input: CreateEventInput) => Promise<EventDTO>;
  updateEvent: (input: UpdateEventInput) => Promise<EventDTO>;
  deleteEvent: (id: number) => Promise<void>;
  autoScheduleDay: (dateIso: string) => Promise<{ ok: boolean; count?: number; error?: string }>;

  createSubject: (input: CreateSubjectInput) => Promise<SubjectDTO>;
  updateSubject: (input: UpdateSubjectInput) => Promise<SubjectDTO>;
  deleteSubject: (id: number) => Promise<void>;
  createAttendance: (input: CreateAttendanceInput) => Promise<AttendanceDTO>;
  deleteAttendance: (id: number) => Promise<void>;
  createAssignment: (input: CreateAssignmentInput) => Promise<AssignmentDTO>;
  updateAssignment: (input: UpdateAssignmentInput) => Promise<AssignmentDTO>;
  deleteAssignment: (id: number) => Promise<void>;

  createNote: (input: CreateNoteInput) => Promise<NoteDTO>;
  updateNote: (input: UpdateNoteInput) => Promise<NoteDTO>;
  saveNoteBlocks: (input: SaveNoteBlocksInput) => Promise<NoteDTO>;
  deleteNote: (id: number) => Promise<void>;
  pickAndSaveAttachment: (
    noteId: number | null,
    filterMode: 'media' | 'any'
  ) => Promise<AttachmentDTO | null>;
  createWorkspaceDatabase: (input: CreateWorkspaceDatabaseInput) => Promise<WorkspaceDatabaseDTO>;
  updateWorkspaceDatabase: (input: UpdateWorkspaceDatabaseInput) => Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDatabase: (id: number) => Promise<void>;
  addWorkspaceDbProperty: (input: AddWorkspaceDbPropertyInput) => Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDbProperty: (
    databaseId: number,
    propertyId: number
  ) => Promise<WorkspaceDatabaseDTO>;
  createWorkspaceDbRow: (input: CreateWorkspaceDbRowInput) => Promise<WorkspaceDatabaseDTO>;
  updateWorkspaceDbRow: (input: UpdateWorkspaceDbRowInput) => Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDbRow: (databaseId: number, rowId: number) => Promise<WorkspaceDatabaseDTO>;

  createConversation: (title?: string) => Promise<AiConversationDTO>;
  updateConversationContext: (
    id: number,
    contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>
  ) => Promise<AiConversationDTO>;
  deleteConversation: (id: number) => Promise<void>;
  sendAiMessage: (input: SendAiMessageInput) => Promise<{ ok: boolean; error?: string; conversation?: AiConversationDTO }>;
  sendVoiceMessage: (input: SendVoiceMessageInput) => Promise<{ ok: boolean; error?: string; conversation?: AiConversationDTO }>;
  applyAiProposal: (messageId: number) => Promise<{ ok: boolean; error?: string }>;
  discardAiProposal: (messageId: number) => Promise<void>;
  addAiMemory: (input: CreateAiMemoryInput) => Promise<AiMemoryDTO>;
  deleteAiMemory: (id: number) => Promise<void>;
  clearAiMemories: () => Promise<void>;
  learnFromPastChats: () => Promise<{ ok: boolean; addedCount?: number; error?: string }>;

  startLiveVoiceSession: (title?: string) => Promise<LiveVoiceSessionDTO>;
  pauseLiveVoiceSession: (sessionId: number) => Promise<LiveVoiceSessionDTO>;
  resumeLiveVoiceSession: (sessionId: number) => Promise<LiveVoiceSessionDTO>;
  endLiveVoiceSession: (sessionId: number) => Promise<LiveVoiceSessionDTO>;
  deleteLiveVoiceSession: (sessionId: number) => Promise<void>;
  syncLiveVoiceSession: (session: LiveVoiceSessionDTO) => void;

  updateSettings: (input: UpdateSettingsInput) => Promise<AppSettingsDTO>;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

export const LifeOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LifeOSBootstrapData | null>(null);
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'welcome-brief',
      title: 'AI Daily Focus Ready',
      body: 'You have open deep work time before your 11:00 PM sync.',
      timeLabel: 'Just now',
      read: false,
    },
    {
      id: 'deadline-cs302',
      title: 'Upcoming CS 302 Deadline',
      body: 'Dynamic Programming Lab due Fri 18:00.',
      timeLabel: '1h ago',
      read: false,
    },
  ]);

  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    running: false,
    mode: 'study',
    label: 'CS 302 · Graph Traversal Review',
    totalSeconds: 45 * 60,
    remainingSeconds: 45 * 60,
    subjectCode: 'CS 302',
  });

  const reload = useCallback(async () => {
    const bootstrapped = await lifeosApi.bootstrap();
    setData(bootstrapped);
    setRoute((prev) => {
      if (prev === 'dashboard' && !bootstrapped.settings.onboardingCompleted) {
        return 'onboarding';
      }
      return prev;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const unsub = lifeosApi.onQuickAddShortcut(() => {
      setQuickAddOpen(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubData = lifeosApi.onDataChanged(() => {
      void reload();
    });
    const unsubNav = lifeosApi.onNavigateRoute((nextRoute) => {
      setRoute(nextRoute);
    });
    return () => {
      unsubData();
      unsubNav();
    };
  }, [reload]);

  useEffect(() => {
    const lock = data?.settings?.obsidianDarkModeLock ?? true;
    document.documentElement.dataset.theme = lock ? 'obsidian' : 'midnight';
  }, [data?.settings?.obsidianDarkModeLock]);

  // Countdown tick for Focus / Study Timer
  useEffect(() => {
    if (!focusTimer.running) return;
    const interval = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSeconds <= 1) {
          const completedMinutes = Math.max(1, Math.round(prev.totalSeconds / 60));
          void lifeosApi.notify(
            'LifeOS Focus Session Complete',
            `Completed ${completedMinutes}m: ${prev.label}`
          );
          if (data) {
            void lifeosApi
              .updateSettings({
                weeklyStudyMinutes: data.settings.weeklyStudyMinutes + completedMinutes,
              })
              .then((settings) => {
                setData((d) => (d ? { ...d, settings } : d));
              });
          }
          setNotifications((list) => [
            {
              id: `focus-${Date.now()}`,
              title: 'Focus Block Complete',
              body: `Logged ${completedMinutes} minutes for ${prev.label}`,
              timeLabel: 'Now',
              read: false,
            },
            ...list,
          ]);
          return { ...prev, running: false, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [focusTimer.running, data]);

  const startFocusTimer = useCallback(
    (minutes: number, label: string, mode: 'focus' | 'study', subjectCode?: string) => {
      const secs = Math.max(60, minutes * 60);
      setFocusTimer({
        running: true,
        mode,
        label,
        totalSeconds: secs,
        remainingSeconds: secs,
        subjectCode,
      });
    },
    []
  );

  const toggleFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({
      ...prev,
      running: prev.remainingSeconds === 0 ? true : !prev.running,
      remainingSeconds: prev.remainingSeconds === 0 ? prev.totalSeconds : prev.remainingSeconds,
    }));
  }, []);

  const resetFocusTimer = useCallback((minutes?: number) => {
    setFocusTimer((prev) => {
      const secs = minutes ? minutes * 60 : prev.totalSeconds;
      return {
        ...prev,
        running: false,
        totalSeconds: secs,
        remainingSeconds: secs,
      };
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const createProject = useCallback(async (input: CreateProjectInput) => {
    const created = await lifeosApi.createProject(input);
    setData((d) => (d ? { ...d, projects: [...d.projects, created] } : d));
    return created;
  }, []);

  const updateProject = useCallback(async (input: UpdateProjectInput) => {
    const updated = await lifeosApi.updateProject(input);
    setData((d) =>
      d ? { ...d, projects: d.projects.map((p) => (p.id === updated.id ? updated : p)) } : d
    );
    return updated;
  }, []);

  const deleteProject = useCallback(async (id: number) => {
    await lifeosApi.deleteProject(id);
    setData((d) => (d ? { ...d, projects: d.projects.filter((p) => p.id !== id) } : d));
  }, []);

  const createTask = useCallback(async (input: CreateTaskInput) => {
    const created = await lifeosApi.createTask(input);
    setData((d) => (d ? { ...d, tasks: [...d.tasks, created] } : d));
    return created;
  }, []);

  const updateTask = useCallback(async (input: UpdateTaskInput) => {
    const updated = await lifeosApi.updateTask(input);
    setData((d) =>
      d ? { ...d, tasks: d.tasks.map((t) => (t.id === updated.id ? updated : t)) } : d
    );
    return updated;
  }, []);

  const deleteTask = useCallback(async (id: number) => {
    await lifeosApi.deleteTask(id);
    setData((d) => (d ? { ...d, tasks: d.tasks.filter((t) => t.id !== id) } : d));
  }, []);

  const breakdownTask = useCallback(async (taskId: number) => {
    const res = await lifeosApi.breakdownTask(taskId);
    if (res.ok && res.data) {
      setData((d) => (d ? { ...d, tasks: [...d.tasks, ...res.data!] } : d));
      return { ok: true };
    }
    return { ok: false, error: res.error };
  }, []);

  const createGoal = useCallback(async (input: CreateGoalInput) => {
    const created = await lifeosApi.createGoal(input);
    setData((d) => (d ? { ...d, goals: [...d.goals, created] } : d));
    return created;
  }, []);

  const updateGoal = useCallback(async (input: UpdateGoalInput) => {
    const updated = await lifeosApi.updateGoal(input);
    setData((d) =>
      d ? { ...d, goals: d.goals.map((g) => (g.id === updated.id ? updated : g)) } : d
    );
    return updated;
  }, []);

  const deleteGoal = useCallback(async (id: number) => {
    await lifeosApi.deleteGoal(id);
    setData((d) => (d ? { ...d, goals: d.goals.filter((g) => g.id !== id) } : d));
  }, []);

  const createHabit = useCallback(async (input: CreateHabitInput) => {
    const created = await lifeosApi.createHabit(input);
    setData((d) => (d ? { ...d, habits: [...d.habits, created] } : d));
    return created;
  }, []);

  const updateHabit = useCallback(async (input: UpdateHabitInput) => {
    const updated = await lifeosApi.updateHabit(input);
    setData((d) =>
      d ? { ...d, habits: d.habits.map((h) => (h.id === updated.id ? updated : h)) } : d
    );
    return updated;
  }, []);

  const logHabitToday = useCallback(async (id: number) => {
    const updated = await lifeosApi.logHabitToday(id);
    setData((d) =>
      d ? { ...d, habits: d.habits.map((h) => (h.id === updated.id ? updated : h)) } : d
    );
    return updated;
  }, []);

  const deleteHabit = useCallback(async (id: number) => {
    await lifeosApi.deleteHabit(id);
    setData((d) => (d ? { ...d, habits: d.habits.filter((h) => h.id !== id) } : d));
  }, []);

  const createEvent = useCallback(async (input: CreateEventInput) => {
    const created = await lifeosApi.createEvent(input);
    setData((d) =>
      d
        ? {
            ...d,
            events: [...d.events, created].sort((a, b) =>
              `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`)
            ),
          }
        : d
    );
    return created;
  }, []);

  const updateEvent = useCallback(async (input: UpdateEventInput) => {
    const updated = await lifeosApi.updateEvent(input);
    setData((d) =>
      d
        ? {
            ...d,
            events: d.events
              .map((e) => (e.id === updated.id ? updated : e))
              .sort((a, b) => `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`)),
          }
        : d
    );
    return updated;
  }, []);

  const deleteEvent = useCallback(async (id: number) => {
    await lifeosApi.deleteEvent(id);
    setData((d) => (d ? { ...d, events: d.events.filter((e) => e.id !== id) } : d));
  }, []);

  const autoScheduleDay = useCallback(async (dateIso: string) => {
    const res = await lifeosApi.autoScheduleDay(dateIso);
    if (res.ok && res.data) {
      setData((d) =>
        d
          ? {
              ...d,
              events: [...d.events, ...res.data!].sort((a, b) =>
                `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`)
              ),
            }
          : d
      );
      return { ok: true, count: res.data.length };
    }
    return { ok: false, error: res.error };
  }, []);

  const createSubject = useCallback(async (input: CreateSubjectInput) => {
    const created = await lifeosApi.createSubject(input);
    setData((d) => (d ? { ...d, subjects: [...d.subjects, created] } : d));
    return created;
  }, []);

  const updateSubject = useCallback(async (input: UpdateSubjectInput) => {
    const updated = await lifeosApi.updateSubject(input);
    setData((d) =>
      d ? { ...d, subjects: d.subjects.map((s) => (s.id === updated.id ? updated : s)) } : d
    );
    return updated;
  }, []);

  const deleteSubject = useCallback(async (id: number) => {
    await lifeosApi.deleteSubject(id);
    setData((d) =>
      d
        ? {
            ...d,
            subjects: d.subjects.filter((s) => s.id !== id),
            attendance: d.attendance.filter((a) => a.subjectId !== id),
            assignments: d.assignments.filter((a) => a.subjectId !== id),
          }
        : d
    );
  }, []);

  const createAttendance = useCallback(async (input: CreateAttendanceInput) => {
    const created = await lifeosApi.createAttendance(input);
    setData((d) => (d ? { ...d, attendance: [created, ...d.attendance] } : d));
    return created;
  }, []);

  const deleteAttendance = useCallback(async (id: number) => {
    await lifeosApi.deleteAttendance(id);
    setData((d) => (d ? { ...d, attendance: d.attendance.filter((a) => a.id !== id) } : d));
  }, []);

  const createAssignment = useCallback(async (input: CreateAssignmentInput) => {
    const created = await lifeosApi.createAssignment(input);
    setData((d) => (d ? { ...d, assignments: [...d.assignments, created] } : d));
    return created;
  }, []);

  const updateAssignment = useCallback(async (input: UpdateAssignmentInput) => {
    const updated = await lifeosApi.updateAssignment(input);
    setData((d) =>
      d ? { ...d, assignments: d.assignments.map((a) => (a.id === updated.id ? updated : a)) } : d
    );
    return updated;
  }, []);

  const deleteAssignment = useCallback(async (id: number) => {
    await lifeosApi.deleteAssignment(id);
    setData((d) => (d ? { ...d, assignments: d.assignments.filter((a) => a.id !== id) } : d));
  }, []);

  const createNote = useCallback(async (input: CreateNoteInput) => {
    const created = await lifeosApi.createNote(input);
    setData((d) => (d ? { ...d, notes: [created, ...d.notes] } : d));
    return created;
  }, []);

  const updateNote = useCallback(async (input: UpdateNoteInput) => {
    const updated = await lifeosApi.updateNote(input);
    setData((d) =>
      d
        ? {
            ...d,
            notes: [updated, ...d.notes.filter((n) => n.id !== updated.id)],
          }
        : d
    );
    return updated;
  }, []);

  const saveNoteBlocks = useCallback(async (input: SaveNoteBlocksInput) => {
    const updated = await lifeosApi.saveNoteBlocks(input);
    // Reload note list cleanly or merge updated note + backlinks
    const all = await lifeosApi.bootstrap();
    setData((d) => (d ? { ...d, notes: all.notes } : all));
    return updated;
  }, []);

  const deleteNote = useCallback(async (id: number) => {
    await lifeosApi.deleteNote(id);
    setData((d) =>
      d
        ? {
            ...d,
            notes: d.notes
              .filter((n) => n.id !== id)
              .map((n) => (n.parentId === id ? { ...n, parentId: null } : n)),
          }
        : d
    );
  }, []);

  const pickAndSaveAttachment = useCallback(
    async (noteId: number | null, filterMode: 'media' | 'any') => {
      const saved = await lifeosApi.pickAndSaveAttachment(noteId, filterMode);
      if (saved) {
        setData((d) => (d ? { ...d, attachments: [saved, ...d.attachments] } : d));
      }
      return saved;
    },
    []
  );

  const syncWorkspaceDb = useCallback((updated: WorkspaceDatabaseDTO) => {
    setData((d) => {
      if (!d) return d;
      const exists = d.workspaceDatabases.some((db) => db.id === updated.id);
      return {
        ...d,
        workspaceDatabases: exists
          ? d.workspaceDatabases.map((db) => (db.id === updated.id ? updated : db))
          : [...d.workspaceDatabases, updated],
      };
    });
  }, []);

  const createWorkspaceDatabase = useCallback(
    async (input: CreateWorkspaceDatabaseInput) => {
      const created = await lifeosApi.createWorkspaceDatabase(input);
      syncWorkspaceDb(created);
      return created;
    },
    [syncWorkspaceDb]
  );

  const updateWorkspaceDatabase = useCallback(
    async (input: UpdateWorkspaceDatabaseInput) => {
      const updated = await lifeosApi.updateWorkspaceDatabase(input);
      syncWorkspaceDb(updated);
      return updated;
    },
    [syncWorkspaceDb]
  );

  const deleteWorkspaceDatabase = useCallback(async (id: number) => {
    await lifeosApi.deleteWorkspaceDatabase(id);
    setData((d) =>
      d
        ? { ...d, workspaceDatabases: d.workspaceDatabases.filter((db) => db.id !== id) }
        : d
    );
  }, []);

  const addWorkspaceDbProperty = useCallback(
    async (input: AddWorkspaceDbPropertyInput) => {
      const updated = await lifeosApi.addWorkspaceDbProperty(input);
      syncWorkspaceDb(updated);
      return updated;
    },
    [syncWorkspaceDb]
  );

  const deleteWorkspaceDbProperty = useCallback(
    async (databaseId: number, propertyId: number) => {
      const updated = await lifeosApi.deleteWorkspaceDbProperty(databaseId, propertyId);
      syncWorkspaceDb(updated);
      return updated;
    },
    [syncWorkspaceDb]
  );

  const createWorkspaceDbRow = useCallback(
    async (input: CreateWorkspaceDbRowInput) => {
      const updated = await lifeosApi.createWorkspaceDbRow(input);
      if (input.createLinkedNote) {
        await reload();
      } else {
        syncWorkspaceDb(updated);
      }
      return updated;
    },
    [syncWorkspaceDb, reload]
  );

  const updateWorkspaceDbRow = useCallback(
    async (input: UpdateWorkspaceDbRowInput) => {
      const updated = await lifeosApi.updateWorkspaceDbRow(input);
      syncWorkspaceDb(updated);
      return updated;
    },
    [syncWorkspaceDb]
  );

  const deleteWorkspaceDbRow = useCallback(
    async (databaseId: number, rowId: number) => {
      const updated = await lifeosApi.deleteWorkspaceDbRow(databaseId, rowId);
      syncWorkspaceDb(updated);
      return updated;
    },
    [syncWorkspaceDb]
  );

  const createConversation = useCallback(async (title?: string) => {
    const created = await lifeosApi.createConversation(title);
    setData((d) => (d ? { ...d, conversations: [created, ...d.conversations] } : d));
    return created;
  }, []);

  const updateConversationContext = useCallback(
    async (id: number, contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>) => {
      const updated = await lifeosApi.updateConversationContext(id, contextModules);
      setData((d) =>
        d
          ? {
              ...d,
              conversations: d.conversations.map((c) => (c.id === updated.id ? updated : c)),
            }
          : d
      );
      return updated;
    },
    []
  );

  const deleteConversation = useCallback(async (id: number) => {
    await lifeosApi.deleteConversation(id);
    setData((d) =>
      d ? { ...d, conversations: d.conversations.filter((c) => c.id !== id) } : d
    );
  }, []);

  const sendAiMessage = useCallback(
    async (input: SendAiMessageInput) => {
      const res = await lifeosApi.sendAiMessage(input);
      if (res.ok && res.data) {
        const latest = res.data.messages[res.data.messages.length - 1];
        if (latest?.proposalStatus === 'applied') {
          await reload();
        } else {
          setData((d) =>
            d
              ? {
                  ...d,
                  conversations: d.conversations.map((c) =>
                    c.id === res.data!.id ? res.data! : c
                  ),
                }
              : d
          );
        }
        return { ok: true, conversation: res.data };
      }
      return { ok: false, error: res.error };
    },
    [reload]
  );

  const sendVoiceMessage = useCallback(
    async (input: SendVoiceMessageInput) => {
      const res = await lifeosApi.sendVoiceMessage(input);
      if (res.ok && res.data) {
        const latest = res.data.messages[res.data.messages.length - 1];
        if (latest?.proposalStatus === 'applied') {
          await reload();
        } else {
          setData((d) =>
            d
              ? {
                  ...d,
                  conversations: d.conversations.map((c) =>
                    c.id === res.data!.id ? res.data! : c
                  ),
                }
              : d
          );
        }
        return { ok: true, conversation: res.data };
      }
      return { ok: false, error: res.error };
    },
    [reload]
  );

  const applyAiProposal = useCallback(async (messageId: number) => {
    const res = await lifeosApi.applyAiProposal(messageId);
    if (res.ok && res.data) {
      setData((d) =>
        d
          ? {
              ...d,
              events: [...d.events, ...res.data!.events].sort((a, b) =>
                `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`)
              ),
              conversations: d.conversations.map((c) =>
                c.id === res.data!.conversation.id ? res.data!.conversation : c
              ),
            }
          : d
      );
      return { ok: true };
    }
    return { ok: false, error: res.error };
  }, []);

  const discardAiProposal = useCallback(async (messageId: number) => {
    const conv = await lifeosApi.discardAiProposal(messageId);
    setData((d) =>
      d
        ? {
            ...d,
            conversations: d.conversations.map((c) => (c.id === conv.id ? conv : c)),
          }
        : d
    );
  }, []);

  const addAiMemory = useCallback(async (input: CreateAiMemoryInput) => {
    const saved = await lifeosApi.addAiMemory(input);
    setData((d) => {
      if (!d) return d;
      const existing = d.aiMemories.filter((m) => m.id !== saved.id);
      return { ...d, aiMemories: [saved, ...existing] };
    });
    return saved;
  }, []);

  const deleteAiMemory = useCallback(async (id: number) => {
    await lifeosApi.deleteAiMemory(id);
    setData((d) =>
      d ? { ...d, aiMemories: d.aiMemories.filter((m) => m.id !== id) } : d
    );
  }, []);

  const clearAiMemories = useCallback(async () => {
    await lifeosApi.clearAiMemories();
    setData((d) => (d ? { ...d, aiMemories: [] } : d));
  }, []);

  const learnFromPastChats = useCallback(async () => {
    const res = await lifeosApi.learnFromPastChats();
    if (res.ok && res.data) {
      setData((d) => (d ? { ...d, aiMemories: res.data!.memories } : d));
      return { ok: true, addedCount: res.data.addedCount };
    }
    return { ok: false, error: res.error };
  }, []);

  const syncLiveVoiceSession = useCallback((session: LiveVoiceSessionDTO) => {
    setData((d) => {
      if (!d) return d;
      const exists = d.liveVoiceSessions.some((s) => s.id === session.id);
      const nextSessions = exists
        ? d.liveVoiceSessions.map((s) => (s.id === session.id ? session : s))
        : [session, ...d.liveVoiceSessions];
      return { ...d, liveVoiceSessions: nextSessions };
    });
  }, []);

  const startLiveVoiceSession = useCallback(
    async (title?: string) => {
      const created = await lifeosApi.startLiveVoiceSession(title);
      syncLiveVoiceSession(created);
      return created;
    },
    [syncLiveVoiceSession]
  );

  const pauseLiveVoiceSession = useCallback(
    async (sessionId: number) => {
      const updated = await lifeosApi.pauseLiveVoiceSession(sessionId);
      syncLiveVoiceSession(updated);
      return updated;
    },
    [syncLiveVoiceSession]
  );

  const resumeLiveVoiceSession = useCallback(
    async (sessionId: number) => {
      const updated = await lifeosApi.resumeLiveVoiceSession(sessionId);
      syncLiveVoiceSession(updated);
      return updated;
    },
    [syncLiveVoiceSession]
  );

  const endLiveVoiceSession = useCallback(
    async (sessionId: number) => {
      const updated = await lifeosApi.endLiveVoiceSession(sessionId);
      syncLiveVoiceSession(updated);
      return updated;
    },
    [syncLiveVoiceSession]
  );

  const deleteLiveVoiceSession = useCallback(async (sessionId: number) => {
    await lifeosApi.deleteLiveVoiceSession(sessionId);
    setData((d) =>
      d
        ? {
            ...d,
            liveVoiceSessions: d.liveVoiceSessions.filter((s) => s.id !== sessionId),
          }
        : d
    );
  }, []);

  const updateSettings = useCallback(async (input: UpdateSettingsInput) => {
    const updated = await lifeosApi.updateSettings(input);
    setData((d) => (d ? { ...d, settings: updated } : d));
    return updated;
  }, []);

  return (
    <LifeOSContext.Provider
      value={{
        loading,
        route,
        setRoute,
        quickAddOpen,
        setQuickAddOpen,
        data,
        notifications,
        markAllNotificationsRead,
        focusTimer,
        startFocusTimer,
        toggleFocusTimer,
        resetFocusTimer,
        reload,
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
        updateHabit,
        logHabitToday,
        deleteHabit,
        createEvent,
        updateEvent,
        deleteEvent,
        autoScheduleDay,
        createSubject,
        updateSubject,
        deleteSubject,
        createAttendance,
        deleteAttendance,
        createAssignment,
        updateAssignment,
        deleteAssignment,
        createNote,
        updateNote,
        saveNoteBlocks,
        deleteNote,
        pickAndSaveAttachment,
        createWorkspaceDatabase,
        updateWorkspaceDatabase,
        deleteWorkspaceDatabase,
        addWorkspaceDbProperty,
        deleteWorkspaceDbProperty,
        createWorkspaceDbRow,
        updateWorkspaceDbRow,
        deleteWorkspaceDbRow,
        createConversation,
        updateConversationContext,
        deleteConversation,
        sendAiMessage,
        sendVoiceMessage,
        applyAiProposal,
        discardAiProposal,
        addAiMemory,
        deleteAiMemory,
        clearAiMemories,
        learnFromPastChats,
        startLiveVoiceSession,
        pauseLiveVoiceSession,
        resumeLiveVoiceSession,
        endLiveVoiceSession,
        deleteLiveVoiceSession,
        syncLiveVoiceSession,
        updateSettings,
      }}
    >
      {children}
    </LifeOSContext.Provider>
  );
};

export function useLifeOS(): LifeOSContextValue {
  const ctx = useContext(LifeOSContext);
  if (!ctx) throw new Error('useLifeOS must be used within LifeOSProvider');
  return ctx;
}
