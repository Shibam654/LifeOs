import { contextBridge, ipcRenderer } from 'electron';
import type { LifeOSApi } from '../shared/ipc';

const api: LifeOSApi = {
  bootstrap: () => ipcRenderer.invoke('lifeos:bootstrap'),

  createProject: (input) => ipcRenderer.invoke('projects:create', input),
  updateProject: (input) => ipcRenderer.invoke('projects:update', input),
  deleteProject: (id) => ipcRenderer.invoke('projects:delete', id),

  createTask: (input) => ipcRenderer.invoke('tasks:create', input),
  updateTask: (input) => ipcRenderer.invoke('tasks:update', input),
  deleteTask: (id) => ipcRenderer.invoke('tasks:delete', id),

  createGoal: (input) => ipcRenderer.invoke('goals:create', input),
  updateGoal: (input) => ipcRenderer.invoke('goals:update', input),
  deleteGoal: (id) => ipcRenderer.invoke('goals:delete', id),

  createHabit: (input) => ipcRenderer.invoke('habits:create', input),
  updateHabit: (input) => ipcRenderer.invoke('habits:update', input),
  logHabitToday: (id) => ipcRenderer.invoke('habits:logToday', id),
  deleteHabit: (id) => ipcRenderer.invoke('habits:delete', id),

  createEvent: (input) => ipcRenderer.invoke('events:create', input),
  updateEvent: (input) => ipcRenderer.invoke('events:update', input),
  deleteEvent: (id) => ipcRenderer.invoke('events:delete', id),
  autoScheduleDay: (dateIso) => ipcRenderer.invoke('events:autoSchedule', dateIso),

  createSubject: (input) => ipcRenderer.invoke('subjects:create', input),
  updateSubject: (input) => ipcRenderer.invoke('subjects:update', input),
  deleteSubject: (id) => ipcRenderer.invoke('subjects:delete', id),
  createAttendance: (input) => ipcRenderer.invoke('attendance:create', input),
  deleteAttendance: (id) => ipcRenderer.invoke('attendance:delete', id),
  createAssignment: (input) => ipcRenderer.invoke('assignments:create', input),
  updateAssignment: (input) => ipcRenderer.invoke('assignments:update', input),
  deleteAssignment: (id) => ipcRenderer.invoke('assignments:delete', id),

  createNote: (input) => ipcRenderer.invoke('notes:create', input),
  updateNote: (input) => ipcRenderer.invoke('notes:update', input),
  saveNoteBlocks: (input) => ipcRenderer.invoke('notes:saveBlocks', input),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),
  pickAndSaveAttachment: (noteId, filterMode) =>
    ipcRenderer.invoke('attachments:pick', { noteId, filterMode }),
  readAttachmentDataUrl: (attachmentId) =>
    ipcRenderer.invoke('attachments:readDataUrl', attachmentId),
  openAttachmentInOs: (attachmentId) => ipcRenderer.invoke('attachments:openOs', attachmentId),
  createWorkspaceDatabase: (input) => ipcRenderer.invoke('workspaceDb:create', input),
  updateWorkspaceDatabase: (input) => ipcRenderer.invoke('workspaceDb:update', input),
  deleteWorkspaceDatabase: (id) => ipcRenderer.invoke('workspaceDb:delete', id),
  addWorkspaceDbProperty: (input) => ipcRenderer.invoke('workspaceDb:addProperty', input),
  deleteWorkspaceDbProperty: (databaseId, propertyId) =>
    ipcRenderer.invoke('workspaceDb:deleteProperty', { databaseId, propertyId }),
  createWorkspaceDbRow: (input) => ipcRenderer.invoke('workspaceDb:createRow', input),
  updateWorkspaceDbRow: (input) => ipcRenderer.invoke('workspaceDb:updateRow', input),
  deleteWorkspaceDbRow: (databaseId, rowId) =>
    ipcRenderer.invoke('workspaceDb:deleteRow', { databaseId, rowId }),

  createConversation: (title) => ipcRenderer.invoke('ai:createConversation', title),
  updateConversationContext: (id, contextModules) =>
    ipcRenderer.invoke('ai:updateConversationContext', id, contextModules),
  deleteConversation: (id) => ipcRenderer.invoke('ai:deleteConversation', id),
  sendAiMessage: (input) => ipcRenderer.invoke('ai:sendMessage', input),
  sendVoiceMessage: (input) => ipcRenderer.invoke('ai:sendVoiceMessage', input),
  synthesizeSpeech: (text, voiceIdOverride) =>
    ipcRenderer.invoke('voice:synthesize', { text, voiceIdOverride }),
  listElevenLabsVoices: () => ipcRenderer.invoke('voice:listVoices'),
  applyAiProposal: (messageId) => ipcRenderer.invoke('ai:applyProposal', messageId),
  discardAiProposal: (messageId) => ipcRenderer.invoke('ai:discardProposal', messageId),
  summarizeNote: (noteId) => ipcRenderer.invoke('ai:summarizeNote', noteId),
  breakdownTask: (taskId) => ipcRenderer.invoke('ai:breakdownTask', taskId),
  generateDailyBrief: () => ipcRenderer.invoke('ai:dailyBrief'),
  testGeminiKey: (apiKey, model) => ipcRenderer.invoke('ai:testKey', { apiKey, model }),
  testElevenLabsKey: (apiKey) => ipcRenderer.invoke('voice:testKey', { apiKey }),
  addAiMemory: (input) => ipcRenderer.invoke('ai:addMemory', input),
  deleteAiMemory: (id) => ipcRenderer.invoke('ai:deleteMemory', id),
  clearAiMemories: () => ipcRenderer.invoke('ai:clearMemories'),
  learnFromPastChats: () => ipcRenderer.invoke('ai:learnFromPastChats'),

  startLiveVoiceSession: (title) => ipcRenderer.invoke('liveVoice:startSession', title),
  pauseLiveVoiceSession: (sessionId) => ipcRenderer.invoke('liveVoice:pauseSession', sessionId),
  resumeLiveVoiceSession: (sessionId) => ipcRenderer.invoke('liveVoice:resumeSession', sessionId),
  endLiveVoiceSession: (sessionId) => ipcRenderer.invoke('liveVoice:endSession', sessionId),
  deleteLiveVoiceSession: (sessionId) => ipcRenderer.invoke('liveVoice:deleteSession', sessionId),
  sendLiveVoiceAudioTurn: (input) => ipcRenderer.invoke('liveVoice:sendAudioTurn', input),
  sendLiveVoiceTextTurn: (input) => ipcRenderer.invoke('liveVoice:sendTextTurn', input),
  cancelLiveVoiceTurn: (turnId) => ipcRenderer.invoke('liveVoice:cancelTurn', turnId),
  confirmLiveVoiceAction: (sessionId, turnId, approved) =>
    ipcRenderer.invoke('liveVoice:confirmAction', { sessionId, turnId, approved }),
  retryElevenLabsVoice: () => ipcRenderer.invoke('liveVoice:retryElevenLabs'),
  onLiveVoiceTextDelta: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:textDelta', listener);
    return () => ipcRenderer.removeListener('liveVoice:textDelta', listener);
  },
  onLiveVoiceAudioChunk: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:audioChunk', listener);
    return () => ipcRenderer.removeListener('liveVoice:audioChunk', listener);
  },
  onLiveVoiceSpeakWindows: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:speakWindows', listener);
    return () => ipcRenderer.removeListener('liveVoice:speakWindows', listener);
  },
  onLiveVoiceStatus: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:status', listener);
    return () => ipcRenderer.removeListener('liveVoice:status', listener);
  },
  onLiveVoicePendingAction: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:pendingAction', listener);
    return () => ipcRenderer.removeListener('liveVoice:pendingAction', listener);
  },
  onLiveVoiceComplete: (callback) => {
    const listener = (_e: unknown, ev: Parameters<typeof callback>[0]) => callback(ev);
    ipcRenderer.on('liveVoice:complete', listener);
    return () => ipcRenderer.removeListener('liveVoice:complete', listener);
  },

  updateSettings: (input) => ipcRenderer.invoke('settings:update', input),
  getSystemStatus: () => ipcRenderer.invoke('settings:systemStatus'),
  triggerQuickAdd: () => ipcRenderer.invoke('desktop:triggerQuickAdd'),
  notify: (title, body) => ipcRenderer.invoke('desktop:notify', { title, body }),
  openExternalUrl: (url) => ipcRenderer.invoke('desktop:openExternal', url),
  onQuickAddShortcut: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('desktop:quickAdd', listener);
    return () => ipcRenderer.removeListener('desktop:quickAdd', listener);
  },

  showWidget: () => ipcRenderer.invoke('widget:show'),
  hideWidget: () => ipcRenderer.invoke('widget:hide'),
  minimizeWidget: () => ipcRenderer.invoke('widget:minimize'),
  expandWidget: (section) => ipcRenderer.invoke('widget:expand', section),
  collapseWidget: () => ipcRenderer.invoke('widget:collapse'),
  toggleWidgetAlwaysOnTop: () => ipcRenderer.invoke('widget:toggleAlwaysOnTop'),
  openMainApp: (route) => ipcRenderer.invoke('widget:openMainApp', route),
  onWidgetState: (callback) => {
    const listener = (_e: unknown, state: Parameters<typeof callback>[0]) => callback(state);
    ipcRenderer.on('widget:state', listener);
    return () => ipcRenderer.removeListener('widget:state', listener);
  },
  onDataChanged: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('desktop:dataChanged', listener);
    return () => ipcRenderer.removeListener('desktop:dataChanged', listener);
  },
  onNavigateRoute: (callback) => {
    const listener = (_e: unknown, route: Parameters<typeof callback>[0]) => callback(route);
    ipcRenderer.on('desktop:navigate', listener);
    return () => ipcRenderer.removeListener('desktop:navigate', listener);
  },
};

contextBridge.exposeInMainWorld('lifeos', api);
