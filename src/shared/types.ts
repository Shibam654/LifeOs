export type NavRoute =
  | 'onboarding'
  | 'dashboard'
  | 'planner'
  | 'projects'
  | 'ai-assistant'
  | 'live-voice'
  | 'student-center'
  | 'notes'
  | 'profile';

export type WidgetSection = 'overview' | 'tasks' | 'add' | 'event';

export interface WidgetWindowState {
  expanded: boolean;
  section: WidgetSection | null;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'high_impact' | 'normal' | 'low';

export interface ProjectDTO {
  id: number;
  category: string;
  title: string;
  description: string;
  progress: number;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDTO {
  id: number;
  projectId: number | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  tag: string;
  dueLabel: string;
  dueTime: string | null;
  inDailyFocus: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface GoalDTO {
  id: number;
  title: string;
  quarter: string;
  progress: number;
  targetValue: number;
  currentValue: number;
  createdAt: string;
}

export interface HabitDTO {
  id: number;
  title: string;
  streakDays: number;
  weeklyTarget: number;
  weeklyCompleted: number;
  lastCompletedDate: string | null;
  createdAt: string;
}

export interface EventDTO {
  id: number;
  category: string;
  title: string;
  description: string;
  agenda: string[];
  dateIso: string;
  startTime: string;
  endTime: string;
  meetingUrl: string | null;
  isHighlighted: boolean;
  createdAt: string;
}

export interface SubjectDTO {
  id: number;
  code: string;
  name: string;
  semester: string;
  gradePercent: number;
  credits: number;
  isFeatured: boolean;
  createdAt: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export interface AttendanceDTO {
  id: number;
  subjectId: number;
  dateIso: string;
  status: AttendanceStatus;
  notes: string | null;
  createdAt: string;
}

export type AssignmentStatus = 'pending' | 'submitted' | 'graded';

export interface AssignmentDTO {
  id: number;
  subjectId: number;
  title: string;
  submissionType: string;
  dueLabel: string;
  dueAt: string;
  status: AssignmentStatus;
  score: number | null;
  createdAt: string;
}

export type BlockType =
  | 'paragraph'
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'bulleted_list'
  | 'numbered_list'
  | 'todo'
  | 'toggle'
  | 'quote'
  | 'callout'
  | 'code'
  | 'divider'
  | 'table'
  | 'media'
  | 'file'
  | 'database_view';

export interface RichTextSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  highlight?: boolean;
  href?: string;
  pageLinkId?: number;
}

export interface NoteBlockProps {
  checked?: boolean;
  syncedTaskId?: number;
  isOpen?: boolean;
  details?: RichTextSegment[];
  icon?: string;
  tone?: 'purple' | 'info' | 'tip' | 'warning';
  language?: string;
  hasHeader?: boolean;
  rows?: string[][];
  attachmentId?: number;
  url?: string;
  mediaType?: 'image' | 'video' | 'audio';
  caption?: string;
  widthPercent?: number;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  databaseId?: number;
  sourceType?: 'custom' | 'tasks' | 'projects' | 'events' | 'assignments';
  viewType?: WorkspaceDatabaseViewType;
}

export interface NoteBlockDTO {
  id: number;
  noteId: number;
  type: BlockType;
  sortOrder: number;
  indent: number;
  richText: RichTextSegment[];
  props: NoteBlockProps;
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentDTO {
  id: number;
  noteId: number | null;
  fileName: string;
  mimeType: string;
  byteSize: number;
  kind: 'image' | 'video' | 'audio' | 'file';
  createdAt: string;
}

export type WorkspaceDatabaseViewType = 'table' | 'board' | 'list' | 'calendar' | 'gallery';
export type WorkspacePropType = 'text' | 'number' | 'select' | 'status' | 'date' | 'checkbox' | 'url';

export interface WorkspaceDbPropertyDTO {
  id: number;
  databaseId: number;
  name: string;
  propType: WorkspacePropType;
  options: string[];
  sortOrder: number;
}

export interface WorkspaceDbRowDTO {
  id: number;
  databaseId: number;
  title: string;
  values: Record<string, string | number | boolean | null>;
  linkedNoteId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDatabaseDTO {
  id: number;
  title: string;
  description: string;
  icon: string;
  defaultView: WorkspaceDatabaseViewType;
  properties: WorkspaceDbPropertyDTO[];
  rows: WorkspaceDbRowDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteBacklinkDTO {
  sourceNoteId: number;
  sourceTitle: string;
  sourceIcon: string;
}

export interface NoteDTO {
  id: number;
  parentId: number | null;
  title: string;
  icon: string;
  category: string;
  tags: string[];
  isFavorite: boolean;
  sortOrder: number;
  content: string;
  blocks: NoteBlockDTO[];
  backlinks: NoteBacklinkDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AiProposal {
  label: string;
  summary: string;
  events: Array<{
    category: string;
    title: string;
    description: string;
    dateIso: string;
    startTime: string;
    endTime: string;
  }>;
  executedSummary?: string[];
  learnedMemories?: string[];
}

export type AiMemoryCategory =
  | 'preference'
  | 'habit'
  | 'goal'
  | 'study'
  | 'schedule'
  | 'context';

export interface AiMemoryDTO {
  id: number;
  category: AiMemoryCategory;
  fact: string;
  confidence: number;
  source: 'chat' | 'voice' | 'manual';
  mentions: number;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessageDTO {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  proposal: AiProposal | null;
  proposalStatus: 'pending' | 'applied' | 'discarded' | null;
  createdAt: string;
}

export interface AiConversationDTO {
  id: number;
  title: string;
  contextModules: Array<'planner' | 'projects' | 'student-center' | 'notes'>;
  createdAt: string;
  updatedAt: string;
  messages: AiMessageDTO[];
}

export interface ElevenLabsVoiceDTO {
  voiceId: string;
  name: string;
  category: string;
}

export interface AppSettingsDTO {
  displayName: string;
  email: string;
  planLabel: string;
  quickAddShortcut: string;
  aiDailyFocusBrief: boolean;
  launchAtStartup: boolean;
  obsidianDarkModeLock: boolean;
  onboardingCompleted: boolean;
  geminiModel: string;
  hasGeminiApiKey: boolean;
  hasElevenLabsApiKey: boolean;
  elevenLabsEnabled: boolean;
  preferredVoiceEngine: 'elevenlabs' | 'windows';
  voiceFallbackEnabled: boolean;
  elevenLabsVoiceId: string;
  elevenLabsModel: string;
  voiceStability: number;
  voiceSimilarityBoost: number;
  voiceStyle: number;
  voiceSpeed: number;
  vadSensitivity: number;
  preferredMicDeviceId: string;
  liveVoiceRetentionDays: number;
  windowsVoiceName: string;
  voiceAutoSpeak: boolean;
  weeklyStudyMinutes: number;
  focusSessionMinutes: number;
  widgetEnabled: boolean;
  widgetAlwaysOnTop: boolean;
  widgetStartWithApp: boolean;
  widgetRememberPosition: boolean;
  widgetX: number | null;
  widgetY: number | null;
}

export type LiveVoiceConnectionState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'paused'
  | 'processing'
  | 'generating_speech'
  | 'speaking'
  | 'interrupted'
  | 'reconnecting'
  | 'error'
  | 'disconnected';

export interface LiveVoicePendingAction {
  turnId: number;
  actionType: 'delete_event' | 'delete_task' | 'update_event';
  targetId: number;
  summary: string;
  params: Record<string, unknown>;
}

export interface LiveVoiceTurnDTO {
  id: number;
  sessionId: number;
  role: 'user' | 'assistant';
  content: string;
  interrupted: boolean;
  voiceEngine: 'elevenlabs' | 'windows' | 'none';
  firstResponseMs: number | null;
  firstAudioMs: number | null;
  pendingAction: LiveVoicePendingAction | null;
  createdAt: string;
}

export interface LiveVoiceSessionDTO {
  id: number;
  title: string;
  summary: string;
  status: 'active' | 'paused' | 'ended';
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
  turns: LiveVoiceTurnDTO[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  read: boolean;
}

export interface LifeOSBootstrapData {
  settings: AppSettingsDTO;
  projects: ProjectDTO[];
  tasks: TaskDTO[];
  goals: GoalDTO[];
  habits: HabitDTO[];
  events: EventDTO[];
  subjects: SubjectDTO[];
  attendance: AttendanceDTO[];
  assignments: AssignmentDTO[];
  notes: NoteDTO[];
  workspaceDatabases: WorkspaceDatabaseDTO[];
  attachments: AttachmentDTO[];
  conversations: AiConversationDTO[];
  aiMemories: AiMemoryDTO[];
  liveVoiceSessions: LiveVoiceSessionDTO[];
}
