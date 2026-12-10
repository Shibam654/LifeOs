import type {
  AiConversationDTO,
  AiMemoryCategory,
  AiMemoryDTO,
  AppSettingsDTO,
  AssignmentDTO,
  AttachmentDTO,
  AttendanceDTO,
  BlockType,
  ElevenLabsVoiceDTO,
  EventDTO,
  GoalDTO,
  HabitDTO,
  LifeOSBootstrapData,
  LiveVoiceConnectionState,
  LiveVoicePendingAction,
  LiveVoiceSessionDTO,
  NavRoute,
  NoteBlockProps,
  NoteDTO,
  ProjectDTO,
  RichTextSegment,
  SubjectDTO,
  TaskDTO,
  WidgetSection,
  WidgetWindowState,
  WorkspaceDatabaseDTO,
  WorkspaceDatabaseViewType,
  WorkspacePropType,
} from './types';

export interface CreateProjectInput {
  category: string;
  title: string;
  description: string;
  progress?: number;
  isFeatured?: boolean;
}

export interface UpdateProjectInput {
  id: number;
  category?: string;
  title?: string;
  description?: string;
  progress?: number;
  isFeatured?: boolean;
}

export interface CreateTaskInput {
  projectId?: number | null;
  title: string;
  status?: 'todo' | 'in_progress' | 'done';
  priority?: 'high_impact' | 'normal' | 'low';
  tag?: string;
  dueLabel?: string;
  dueTime?: string | null;
  inDailyFocus?: boolean;
}

export interface UpdateTaskInput {
  id: number;
  projectId?: number | null;
  title?: string;
  status?: 'todo' | 'in_progress' | 'done';
  priority?: 'high_impact' | 'normal' | 'low';
  tag?: string;
  dueLabel?: string;
  dueTime?: string | null;
  inDailyFocus?: boolean;
}

export interface CreateGoalInput {
  title: string;
  quarter?: string;
  progress?: number;
  targetValue?: number;
  currentValue?: number;
}

export interface UpdateGoalInput {
  id: number;
  title?: string;
  quarter?: string;
  progress?: number;
  targetValue?: number;
  currentValue?: number;
}

export interface CreateHabitInput {
  title: string;
  streakDays?: number;
  weeklyTarget?: number;
  weeklyCompleted?: number;
}

export interface UpdateHabitInput {
  id: number;
  title?: string;
  streakDays?: number;
  weeklyTarget?: number;
  weeklyCompleted?: number;
  lastCompletedDate?: string | null;
}

export interface CreateEventInput {
  category: string;
  title: string;
  description?: string;
  agenda?: string[];
  dateIso: string;
  startTime: string;
  endTime: string;
  meetingUrl?: string | null;
  isHighlighted?: boolean;
}

export interface UpdateEventInput {
  id: number;
  category?: string;
  title?: string;
  description?: string;
  agenda?: string[];
  dateIso?: string;
  startTime?: string;
  endTime?: string;
  meetingUrl?: string | null;
  isHighlighted?: boolean;
}

export interface CreateSubjectInput {
  code: string;
  name: string;
  semester?: string;
  gradePercent?: number;
  credits?: number;
  isFeatured?: boolean;
}

export interface UpdateSubjectInput {
  id: number;
  code?: string;
  name?: string;
  semester?: string;
  gradePercent?: number;
  credits?: number;
  isFeatured?: boolean;
}

export interface CreateAttendanceInput {
  subjectId: number;
  dateIso: string;
  status: 'present' | 'absent' | 'excused';
  notes?: string | null;
}

export interface CreateAssignmentInput {
  subjectId: number;
  title: string;
  submissionType?: string;
  dueLabel: string;
  dueAt: string;
  status?: 'pending' | 'submitted' | 'graded';
  score?: number | null;
}

export interface UpdateAssignmentInput {
  id: number;
  title?: string;
  submissionType?: string;
  dueLabel?: string;
  dueAt?: string;
  status?: 'pending' | 'submitted' | 'graded';
  score?: number | null;
}

export interface CreateNoteInput {
  parentId?: number | null;
  title: string;
  icon?: string;
  category?: string;
  tags?: string[];
  isFavorite?: boolean;
  content?: string;
}

export interface UpdateNoteInput {
  id: number;
  parentId?: number | null;
  title?: string;
  icon?: string;
  category?: string;
  tags?: string[];
  isFavorite?: boolean;
  content?: string;
}

export interface SaveNoteBlocksInput {
  noteId: number;
  blocks: Array<{
    type: BlockType;
    indent?: number;
    richText: RichTextSegment[];
    props?: NoteBlockProps;
  }>;
}

export interface CreateWorkspaceDatabaseInput {
  title: string;
  description?: string;
  icon?: string;
  defaultView?: WorkspaceDatabaseViewType;
}

export interface UpdateWorkspaceDatabaseInput {
  id: number;
  title?: string;
  description?: string;
  icon?: string;
  defaultView?: WorkspaceDatabaseViewType;
}

export interface AddWorkspaceDbPropertyInput {
  databaseId: number;
  name: string;
  propType: WorkspacePropType;
  options?: string[];
}

export interface CreateWorkspaceDbRowInput {
  databaseId: number;
  title: string;
  values?: Record<string, string | number | boolean | null>;
  createLinkedNote?: boolean;
}

export interface UpdateWorkspaceDbRowInput {
  databaseId: number;
  rowId: number;
  title?: string;
  values?: Record<string, string | number | boolean | null>;
  linkedNoteId?: number | null;
}

export interface UpdateSettingsInput {
  displayName?: string;
  email?: string;
  planLabel?: string;
  quickAddShortcut?: string;
  aiDailyFocusBrief?: boolean;
  launchAtStartup?: boolean;
  obsidianDarkModeLock?: boolean;
  onboardingCompleted?: boolean;
  geminiModel?: string;
  geminiApiKey?: string | null;
  elevenLabsApiKey?: string | null;
  elevenLabsEnabled?: boolean;
  preferredVoiceEngine?: 'elevenlabs' | 'windows';
  voiceFallbackEnabled?: boolean;
  elevenLabsVoiceId?: string;
  elevenLabsModel?: string;
  voiceStability?: number;
  voiceSimilarityBoost?: number;
  voiceStyle?: number;
  voiceSpeed?: number;
  vadSensitivity?: number;
  preferredMicDeviceId?: string;
  liveVoiceRetentionDays?: number;
  windowsVoiceName?: string;
  voiceAutoSpeak?: boolean;
  weeklyStudyMinutes?: number;
  focusSessionMinutes?: number;
  widgetEnabled?: boolean;
  widgetAlwaysOnTop?: boolean;
  widgetStartWithApp?: boolean;
  widgetRememberPosition?: boolean;
  widgetX?: number | null;
  widgetY?: number | null;
}

export interface SendAiMessageInput {
  conversationId: number;
  prompt: string;
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>;
}

export interface SendVoiceMessageInput {
  conversationId: number;
  audioBase64: string;
  mimeType: string;
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>;
}

export interface SynthesizedSpeechResult {
  audioBase64: string;
  mimeType: string;
}

export interface SystemStatusDTO {
  shortcutRegistered: boolean;
  shortcutAccelerator: string;
  shortcutError?: string;
  isPackaged: boolean;
  openAtLogin: boolean;
}

export interface GeminiTestResult {
  modelUsed: string;
  latencyMs: number;
  replyPreview: string;
}

export interface ElevenLabsTestResult {
  voiceCount: number;
  sampleNames: string[];
  voices: ElevenLabsVoiceDTO[];
}

export interface CreateAiMemoryInput {
  category: AiMemoryCategory;
  fact: string;
}

export interface LiveVoiceAudioTurnInput {
  sessionId: number;
  turnId: number;
  audioBase64: string;
  mimeType: string;
  isInterrupt?: boolean;
}

export interface LiveVoiceTextTurnInput {
  sessionId: number;
  turnId: number;
  text: string;
}

export interface LiveVoiceTextDeltaEvent {
  sessionId: number;
  turnId: number;
  userTranscript?: string;
  delta: string;
  fullText: string;
  firstResponseMs: number;
}

export interface LiveVoiceAudioChunkEvent {
  sessionId: number;
  turnId: number;
  sentenceIndex: number;
  audioBase64: string;
  mimeType: string;
  isLast: boolean;
  firstAudioMs?: number;
}

export interface LiveVoiceSpeakWindowsEvent {
  sessionId: number;
  turnId: number;
  sentenceIndex: number;
  text: string;
  isLast: boolean;
  fallbackReason?: string;
  firstAudioMs?: number;
}

export interface LiveVoiceStatusEvent {
  sessionId: number;
  turnId?: number;
  state: LiveVoiceConnectionState;
  engine: 'elevenlabs' | 'windows' | 'error';
  fallbackActive?: boolean;
  canRetryElevenLabs?: boolean;
  message?: string;
}

export interface LiveVoiceCompleteEvent {
  sessionId: number;
  turnId: number;
  session: LiveVoiceSessionDTO;
  firstResponseMs: number | null;
  firstAudioMs: number | null;
  mutatedWorkspace?: boolean;
}

export interface AiActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface LifeOSApi {
  bootstrap(): Promise<LifeOSBootstrapData>;

  // Projects
  createProject(input: CreateProjectInput): Promise<ProjectDTO>;
  updateProject(input: UpdateProjectInput): Promise<ProjectDTO>;
  deleteProject(id: number): Promise<void>;

  // Tasks
  createTask(input: CreateTaskInput): Promise<TaskDTO>;
  updateTask(input: UpdateTaskInput): Promise<TaskDTO>;
  deleteTask(id: number): Promise<void>;

  // Goals
  createGoal(input: CreateGoalInput): Promise<GoalDTO>;
  updateGoal(input: UpdateGoalInput): Promise<GoalDTO>;
  deleteGoal(id: number): Promise<void>;

  // Habits
  createHabit(input: CreateHabitInput): Promise<HabitDTO>;
  updateHabit(input: UpdateHabitInput): Promise<HabitDTO>;
  logHabitToday(id: number): Promise<HabitDTO>;
  deleteHabit(id: number): Promise<void>;

  // Events
  createEvent(input: CreateEventInput): Promise<EventDTO>;
  updateEvent(input: UpdateEventInput): Promise<EventDTO>;
  deleteEvent(id: number): Promise<void>;
  autoScheduleDay(dateIso: string): Promise<AiActionResult<EventDTO[]>>;

  // Student Center
  createSubject(input: CreateSubjectInput): Promise<SubjectDTO>;
  updateSubject(input: UpdateSubjectInput): Promise<SubjectDTO>;
  deleteSubject(id: number): Promise<void>;
  createAttendance(input: CreateAttendanceInput): Promise<AttendanceDTO>;
  deleteAttendance(id: number): Promise<void>;
  createAssignment(input: CreateAssignmentInput): Promise<AssignmentDTO>;
  updateAssignment(input: UpdateAssignmentInput): Promise<AssignmentDTO>;
  deleteAssignment(id: number): Promise<void>;

  // Notes & Notion Blocks / Attachments / Databases
  createNote(input: CreateNoteInput): Promise<NoteDTO>;
  updateNote(input: UpdateNoteInput): Promise<NoteDTO>;
  saveNoteBlocks(input: SaveNoteBlocksInput): Promise<NoteDTO>;
  deleteNote(id: number): Promise<void>;
  pickAndSaveAttachment(
    noteId: number | null,
    filterMode: 'media' | 'any'
  ): Promise<AttachmentDTO | null>;
  readAttachmentDataUrl(
    attachmentId: number
  ): Promise<AiActionResult<{ dataUrl: string; fileName: string; mimeType: string; byteSize: number }>>;
  openAttachmentInOs(attachmentId: number): Promise<AiActionResult<void>>;
  createWorkspaceDatabase(input: CreateWorkspaceDatabaseInput): Promise<WorkspaceDatabaseDTO>;
  updateWorkspaceDatabase(input: UpdateWorkspaceDatabaseInput): Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDatabase(id: number): Promise<void>;
  addWorkspaceDbProperty(input: AddWorkspaceDbPropertyInput): Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDbProperty(databaseId: number, propertyId: number): Promise<WorkspaceDatabaseDTO>;
  createWorkspaceDbRow(input: CreateWorkspaceDbRowInput): Promise<WorkspaceDatabaseDTO>;
  updateWorkspaceDbRow(input: UpdateWorkspaceDbRowInput): Promise<WorkspaceDatabaseDTO>;
  deleteWorkspaceDbRow(databaseId: number, rowId: number): Promise<WorkspaceDatabaseDTO>;

  // AI Assistant
  createConversation(title?: string): Promise<AiConversationDTO>;
  updateConversationContext(
    id: number,
    contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>
  ): Promise<AiConversationDTO>;
  deleteConversation(id: number): Promise<void>;
  sendAiMessage(input: SendAiMessageInput): Promise<AiActionResult<AiConversationDTO>>;
  sendVoiceMessage(input: SendVoiceMessageInput): Promise<AiActionResult<AiConversationDTO>>;
  synthesizeSpeech(
    text: string,
    voiceIdOverride?: string
  ): Promise<AiActionResult<SynthesizedSpeechResult>>;
  listElevenLabsVoices(): Promise<AiActionResult<ElevenLabsVoiceDTO[]>>;
  applyAiProposal(messageId: number): Promise<AiActionResult<{ events: EventDTO[]; conversation: AiConversationDTO }>>;
  discardAiProposal(messageId: number): Promise<AiConversationDTO>;
  summarizeNote(noteId: number): Promise<AiActionResult<string>>;
  breakdownTask(taskId: number): Promise<AiActionResult<TaskDTO[]>>;
  generateDailyBrief(): Promise<AiActionResult<string>>;
  testGeminiKey(apiKey?: string, model?: string): Promise<AiActionResult<GeminiTestResult>>;
  testElevenLabsKey(apiKey?: string): Promise<AiActionResult<ElevenLabsTestResult>>;
  addAiMemory(input: CreateAiMemoryInput): Promise<AiMemoryDTO>;
  deleteAiMemory(id: number): Promise<void>;
  clearAiMemories(): Promise<void>;
  learnFromPastChats(): Promise<AiActionResult<{ addedCount: number; memories: AiMemoryDTO[] }>>;

  // Live Voice
  startLiveVoiceSession(title?: string): Promise<LiveVoiceSessionDTO>;
  pauseLiveVoiceSession(sessionId: number): Promise<LiveVoiceSessionDTO>;
  resumeLiveVoiceSession(sessionId: number): Promise<LiveVoiceSessionDTO>;
  endLiveVoiceSession(sessionId: number): Promise<LiveVoiceSessionDTO>;
  deleteLiveVoiceSession(sessionId: number): Promise<void>;
  sendLiveVoiceAudioTurn(input: LiveVoiceAudioTurnInput): Promise<AiActionResult<void>>;
  sendLiveVoiceTextTurn(input: LiveVoiceTextTurnInput): Promise<AiActionResult<void>>;
  cancelLiveVoiceTurn(turnId?: number): Promise<void>;
  confirmLiveVoiceAction(
    sessionId: number,
    turnId: number,
    approved: boolean
  ): Promise<AiActionResult<LiveVoiceSessionDTO>>;
  retryElevenLabsVoice(): Promise<AiActionResult<{ voiceCount: number }>>;
  onLiveVoiceTextDelta(callback: (ev: LiveVoiceTextDeltaEvent) => void): () => void;
  onLiveVoiceAudioChunk(callback: (ev: LiveVoiceAudioChunkEvent) => void): () => void;
  onLiveVoiceSpeakWindows(callback: (ev: LiveVoiceSpeakWindowsEvent) => void): () => void;
  onLiveVoiceStatus(callback: (ev: LiveVoiceStatusEvent) => void): () => void;
  onLiveVoicePendingAction(callback: (ev: LiveVoicePendingAction) => void): () => void;
  onLiveVoiceComplete(callback: (ev: LiveVoiceCompleteEvent) => void): () => void;

  // Settings & Desktop OS
  updateSettings(input: UpdateSettingsInput): Promise<AppSettingsDTO>;
  getSystemStatus(): Promise<SystemStatusDTO>;
  triggerQuickAdd(): Promise<void>;
  notify(title: string, body: string): Promise<void>;
  openExternalUrl(url: string): Promise<void>;
  onQuickAddShortcut(callback: () => void): () => void;

  // Desktop Companion Widget & Cross-Window Sync
  showWidget(): Promise<void>;
  hideWidget(): Promise<void>;
  minimizeWidget(): Promise<void>;
  expandWidget(section?: WidgetSection): Promise<void>;
  collapseWidget(): Promise<void>;
  toggleWidgetAlwaysOnTop(): Promise<boolean>;
  openMainApp(route?: NavRoute): Promise<void>;
  onWidgetState(callback: (state: WidgetWindowState) => void): () => void;
  onDataChanged(callback: () => void): () => void;
  onNavigateRoute(callback: (route: NavRoute) => void): () => void;
}
