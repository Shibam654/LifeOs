"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const api = {
    bootstrap: () => electron_1.ipcRenderer.invoke('lifeos:bootstrap'),
    createProject: (input) => electron_1.ipcRenderer.invoke('projects:create', input),
    updateProject: (input) => electron_1.ipcRenderer.invoke('projects:update', input),
    deleteProject: (id) => electron_1.ipcRenderer.invoke('projects:delete', id),
    createTask: (input) => electron_1.ipcRenderer.invoke('tasks:create', input),
    updateTask: (input) => electron_1.ipcRenderer.invoke('tasks:update', input),
    deleteTask: (id) => electron_1.ipcRenderer.invoke('tasks:delete', id),
    createGoal: (input) => electron_1.ipcRenderer.invoke('goals:create', input),
    updateGoal: (input) => electron_1.ipcRenderer.invoke('goals:update', input),
    deleteGoal: (id) => electron_1.ipcRenderer.invoke('goals:delete', id),
    createHabit: (input) => electron_1.ipcRenderer.invoke('habits:create', input),
    updateHabit: (input) => electron_1.ipcRenderer.invoke('habits:update', input),
    logHabitToday: (id) => electron_1.ipcRenderer.invoke('habits:logToday', id),
    deleteHabit: (id) => electron_1.ipcRenderer.invoke('habits:delete', id),
    createEvent: (input) => electron_1.ipcRenderer.invoke('events:create', input),
    updateEvent: (input) => electron_1.ipcRenderer.invoke('events:update', input),
    deleteEvent: (id) => electron_1.ipcRenderer.invoke('events:delete', id),
    autoScheduleDay: (dateIso) => electron_1.ipcRenderer.invoke('events:autoSchedule', dateIso),
    createSubject: (input) => electron_1.ipcRenderer.invoke('subjects:create', input),
    updateSubject: (input) => electron_1.ipcRenderer.invoke('subjects:update', input),
    deleteSubject: (id) => electron_1.ipcRenderer.invoke('subjects:delete', id),
    createAttendance: (input) => electron_1.ipcRenderer.invoke('attendance:create', input),
    deleteAttendance: (id) => electron_1.ipcRenderer.invoke('attendance:delete', id),
    createAssignment: (input) => electron_1.ipcRenderer.invoke('assignments:create', input),
    updateAssignment: (input) => electron_1.ipcRenderer.invoke('assignments:update', input),
    deleteAssignment: (id) => electron_1.ipcRenderer.invoke('assignments:delete', id),
    createNote: (input) => electron_1.ipcRenderer.invoke('notes:create', input),
    updateNote: (input) => electron_1.ipcRenderer.invoke('notes:update', input),
    saveNoteBlocks: (input) => electron_1.ipcRenderer.invoke('notes:saveBlocks', input),
    deleteNote: (id) => electron_1.ipcRenderer.invoke('notes:delete', id),
    pickAndSaveAttachment: (noteId, filterMode) => electron_1.ipcRenderer.invoke('attachments:pick', { noteId, filterMode }),
    readAttachmentDataUrl: (attachmentId) => electron_1.ipcRenderer.invoke('attachments:readDataUrl', attachmentId),
    openAttachmentInOs: (attachmentId) => electron_1.ipcRenderer.invoke('attachments:openOs', attachmentId),
    createWorkspaceDatabase: (input) => electron_1.ipcRenderer.invoke('workspaceDb:create', input),
    updateWorkspaceDatabase: (input) => electron_1.ipcRenderer.invoke('workspaceDb:update', input),
    deleteWorkspaceDatabase: (id) => electron_1.ipcRenderer.invoke('workspaceDb:delete', id),
    addWorkspaceDbProperty: (input) => electron_1.ipcRenderer.invoke('workspaceDb:addProperty', input),
    deleteWorkspaceDbProperty: (databaseId, propertyId) => electron_1.ipcRenderer.invoke('workspaceDb:deleteProperty', { databaseId, propertyId }),
    createWorkspaceDbRow: (input) => electron_1.ipcRenderer.invoke('workspaceDb:createRow', input),
    updateWorkspaceDbRow: (input) => electron_1.ipcRenderer.invoke('workspaceDb:updateRow', input),
    deleteWorkspaceDbRow: (databaseId, rowId) => electron_1.ipcRenderer.invoke('workspaceDb:deleteRow', { databaseId, rowId }),
    createConversation: (title) => electron_1.ipcRenderer.invoke('ai:createConversation', title),
    updateConversationContext: (id, contextModules) => electron_1.ipcRenderer.invoke('ai:updateConversationContext', id, contextModules),
    deleteConversation: (id) => electron_1.ipcRenderer.invoke('ai:deleteConversation', id),
    sendAiMessage: (input) => electron_1.ipcRenderer.invoke('ai:sendMessage', input),
    sendVoiceMessage: (input) => electron_1.ipcRenderer.invoke('ai:sendVoiceMessage', input),
    synthesizeSpeech: (text, voiceIdOverride) => electron_1.ipcRenderer.invoke('voice:synthesize', { text, voiceIdOverride }),
    listElevenLabsVoices: () => electron_1.ipcRenderer.invoke('voice:listVoices'),
    applyAiProposal: (messageId) => electron_1.ipcRenderer.invoke('ai:applyProposal', messageId),
    discardAiProposal: (messageId) => electron_1.ipcRenderer.invoke('ai:discardProposal', messageId),
    summarizeNote: (noteId) => electron_1.ipcRenderer.invoke('ai:summarizeNote', noteId),
    breakdownTask: (taskId) => electron_1.ipcRenderer.invoke('ai:breakdownTask', taskId),
    generateDailyBrief: () => electron_1.ipcRenderer.invoke('ai:dailyBrief'),
    testGeminiKey: (apiKey, model) => electron_1.ipcRenderer.invoke('ai:testKey', { apiKey, model }),
    testElevenLabsKey: (apiKey) => electron_1.ipcRenderer.invoke('voice:testKey', { apiKey }),
    addAiMemory: (input) => electron_1.ipcRenderer.invoke('ai:addMemory', input),
    deleteAiMemory: (id) => electron_1.ipcRenderer.invoke('ai:deleteMemory', id),
    clearAiMemories: () => electron_1.ipcRenderer.invoke('ai:clearMemories'),
    learnFromPastChats: () => electron_1.ipcRenderer.invoke('ai:learnFromPastChats'),
    startLiveVoiceSession: (title) => electron_1.ipcRenderer.invoke('liveVoice:startSession', title),
    pauseLiveVoiceSession: (sessionId) => electron_1.ipcRenderer.invoke('liveVoice:pauseSession', sessionId),
    resumeLiveVoiceSession: (sessionId) => electron_1.ipcRenderer.invoke('liveVoice:resumeSession', sessionId),
    endLiveVoiceSession: (sessionId) => electron_1.ipcRenderer.invoke('liveVoice:endSession', sessionId),
    deleteLiveVoiceSession: (sessionId) => electron_1.ipcRenderer.invoke('liveVoice:deleteSession', sessionId),
    sendLiveVoiceAudioTurn: (input) => electron_1.ipcRenderer.invoke('liveVoice:sendAudioTurn', input),
    sendLiveVoiceTextTurn: (input) => electron_1.ipcRenderer.invoke('liveVoice:sendTextTurn', input),
    cancelLiveVoiceTurn: (turnId) => electron_1.ipcRenderer.invoke('liveVoice:cancelTurn', turnId),
    confirmLiveVoiceAction: (sessionId, turnId, approved) => electron_1.ipcRenderer.invoke('liveVoice:confirmAction', { sessionId, turnId, approved }),
    retryElevenLabsVoice: () => electron_1.ipcRenderer.invoke('liveVoice:retryElevenLabs'),
    onLiveVoiceTextDelta: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:textDelta', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:textDelta', listener);
    },
    onLiveVoiceAudioChunk: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:audioChunk', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:audioChunk', listener);
    },
    onLiveVoiceSpeakWindows: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:speakWindows', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:speakWindows', listener);
    },
    onLiveVoiceStatus: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:status', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:status', listener);
    },
    onLiveVoicePendingAction: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:pendingAction', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:pendingAction', listener);
    },
    onLiveVoiceComplete: (callback) => {
        const listener = (_e, ev) => callback(ev);
        electron_1.ipcRenderer.on('liveVoice:complete', listener);
        return () => electron_1.ipcRenderer.removeListener('liveVoice:complete', listener);
    },
    updateSettings: (input) => electron_1.ipcRenderer.invoke('settings:update', input),
    getSystemStatus: () => electron_1.ipcRenderer.invoke('settings:systemStatus'),
    triggerQuickAdd: () => electron_1.ipcRenderer.invoke('desktop:triggerQuickAdd'),
    notify: (title, body) => electron_1.ipcRenderer.invoke('desktop:notify', { title, body }),
    openExternalUrl: (url) => electron_1.ipcRenderer.invoke('desktop:openExternal', url),
    onQuickAddShortcut: (callback) => {
        const listener = () => callback();
        electron_1.ipcRenderer.on('desktop:quickAdd', listener);
        return () => electron_1.ipcRenderer.removeListener('desktop:quickAdd', listener);
    },
};
electron_1.contextBridge.exposeInMainWorld('lifeos', api);
