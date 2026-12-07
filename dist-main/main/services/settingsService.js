"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSettings = getSettings;
exports.getGeminiApiKey = getGeminiApiKey;
exports.getElevenLabsApiKey = getElevenLabsApiKey;
exports.updateSettings = updateSettings;
const electron_1 = require("electron");
const electron_store_1 = __importDefault(require("electron-store"));
const drizzle_orm_1 = require("drizzle-orm");
const client_1 = require("../database/client");
const schema_1 = require("../database/schema");
const DEFAULT_SETTINGS = {
    displayName: 'Christian Mercer',
    email: 'christian@lifeos.app',
    planLabel: 'Pro Plan',
    quickAddShortcut: 'Ctrl + Shift + Space',
    aiDailyFocusBrief: true,
    launchAtStartup: false,
    obsidianDarkModeLock: true,
    onboardingCompleted: false,
    geminiModel: 'gemini-3.5-flash-lite',
    encryptedGeminiApiKey: null,
    encryptedElevenLabsApiKey: null,
    elevenLabsEnabled: true,
    preferredVoiceEngine: 'elevenlabs',
    voiceFallbackEnabled: true,
    elevenLabsVoiceId: '21m00Tcm4TlvDq8ikWAM',
    elevenLabsModel: 'eleven_flash_v2_5',
    voiceStability: 0.45,
    voiceSimilarityBoost: 0.78,
    voiceStyle: 0.25,
    voiceSpeed: 1.0,
    vadSensitivity: 0.5,
    preferredMicDeviceId: '',
    liveVoiceRetentionDays: 30,
    windowsVoiceName: '',
    voiceAutoSpeak: true,
    weeklyStudyMinutes: 870, // 14.5 hrs
    focusSessionMinutes: 90,
};
const DEPRECATED_MODELS = new Set([
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
]);
let storeInstance = null;
function getStore() {
    if (!storeInstance) {
        storeInstance = new electron_store_1.default({
            name: 'lifeos-settings',
            defaults: DEFAULT_SETTINGS,
        });
        const currentModel = storeInstance.get('geminiModel');
        if (!currentModel || DEPRECATED_MODELS.has(currentModel)) {
            storeInstance.set('geminiModel', 'gemini-3.5-flash-lite');
        }
    }
    return storeInstance;
}
function getSettings() {
    const s = getStore();
    return {
        displayName: s.get('displayName'),
        email: s.get('email'),
        planLabel: s.get('planLabel'),
        quickAddShortcut: s.get('quickAddShortcut'),
        aiDailyFocusBrief: s.get('aiDailyFocusBrief'),
        launchAtStartup: s.get('launchAtStartup'),
        obsidianDarkModeLock: s.get('obsidianDarkModeLock'),
        onboardingCompleted: s.get('onboardingCompleted'),
        geminiModel: s.get('geminiModel'),
        hasGeminiApiKey: Boolean(s.get('encryptedGeminiApiKey')),
        hasElevenLabsApiKey: Boolean(s.get('encryptedElevenLabsApiKey')),
        elevenLabsEnabled: s.get('elevenLabsEnabled') ?? true,
        preferredVoiceEngine: s.get('preferredVoiceEngine') ?? 'elevenlabs',
        voiceFallbackEnabled: s.get('voiceFallbackEnabled') ?? true,
        elevenLabsVoiceId: s.get('elevenLabsVoiceId'),
        elevenLabsModel: s.get('elevenLabsModel'),
        voiceStability: s.get('voiceStability') ?? 0.45,
        voiceSimilarityBoost: s.get('voiceSimilarityBoost') ?? 0.78,
        voiceStyle: s.get('voiceStyle') ?? 0.25,
        voiceSpeed: s.get('voiceSpeed') ?? 1.0,
        vadSensitivity: s.get('vadSensitivity') ?? 0.5,
        preferredMicDeviceId: s.get('preferredMicDeviceId') ?? '',
        liveVoiceRetentionDays: s.get('liveVoiceRetentionDays') ?? 30,
        windowsVoiceName: s.get('windowsVoiceName'),
        voiceAutoSpeak: s.get('voiceAutoSpeak'),
        weeklyStudyMinutes: s.get('weeklyStudyMinutes'),
        focusSessionMinutes: s.get('focusSessionMinutes'),
    };
}
function decryptStoredSecret(encoded) {
    if (!encoded)
        return null;
    try {
        const buffer = Buffer.from(encoded, 'base64');
        if (electron_1.safeStorage.isEncryptionAvailable()) {
            return electron_1.safeStorage.decryptString(buffer);
        }
        return buffer.toString('utf8');
    }
    catch {
        return null;
    }
}
function encryptSecret(secret) {
    const trimmed = secret.trim();
    return electron_1.safeStorage.isEncryptionAvailable()
        ? electron_1.safeStorage.encryptString(trimmed).toString('base64')
        : Buffer.from(trimmed, 'utf8').toString('base64');
}
function getGeminiApiKey() {
    return decryptStoredSecret(getStore().get('encryptedGeminiApiKey'));
}
function getElevenLabsApiKey() {
    return decryptStoredSecret(getStore().get('encryptedElevenLabsApiKey'));
}
function updateSettings(input, onShortcutChanged) {
    const s = getStore();
    if (input.displayName !== undefined)
        s.set('displayName', input.displayName);
    if (input.email !== undefined)
        s.set('email', input.email);
    if (input.planLabel !== undefined)
        s.set('planLabel', input.planLabel);
    if (input.aiDailyFocusBrief !== undefined)
        s.set('aiDailyFocusBrief', input.aiDailyFocusBrief);
    if (input.obsidianDarkModeLock !== undefined)
        s.set('obsidianDarkModeLock', input.obsidianDarkModeLock);
    if (input.onboardingCompleted !== undefined)
        s.set('onboardingCompleted', input.onboardingCompleted);
    if (input.geminiModel !== undefined)
        s.set('geminiModel', input.geminiModel);
    if (input.elevenLabsEnabled !== undefined)
        s.set('elevenLabsEnabled', input.elevenLabsEnabled);
    if (input.preferredVoiceEngine !== undefined)
        s.set('preferredVoiceEngine', input.preferredVoiceEngine);
    if (input.voiceFallbackEnabled !== undefined)
        s.set('voiceFallbackEnabled', input.voiceFallbackEnabled);
    if (input.elevenLabsVoiceId !== undefined)
        s.set('elevenLabsVoiceId', input.elevenLabsVoiceId);
    if (input.elevenLabsModel !== undefined)
        s.set('elevenLabsModel', input.elevenLabsModel);
    if (input.voiceStability !== undefined)
        s.set('voiceStability', input.voiceStability);
    if (input.voiceSimilarityBoost !== undefined)
        s.set('voiceSimilarityBoost', input.voiceSimilarityBoost);
    if (input.voiceStyle !== undefined)
        s.set('voiceStyle', input.voiceStyle);
    if (input.voiceSpeed !== undefined)
        s.set('voiceSpeed', input.voiceSpeed);
    if (input.vadSensitivity !== undefined)
        s.set('vadSensitivity', input.vadSensitivity);
    if (input.preferredMicDeviceId !== undefined)
        s.set('preferredMicDeviceId', input.preferredMicDeviceId);
    if (input.liveVoiceRetentionDays !== undefined)
        s.set('liveVoiceRetentionDays', input.liveVoiceRetentionDays);
    if (input.windowsVoiceName !== undefined)
        s.set('windowsVoiceName', input.windowsVoiceName);
    if (input.voiceAutoSpeak !== undefined)
        s.set('voiceAutoSpeak', input.voiceAutoSpeak);
    if (input.weeklyStudyMinutes !== undefined)
        s.set('weeklyStudyMinutes', input.weeklyStudyMinutes);
    if (input.focusSessionMinutes !== undefined)
        s.set('focusSessionMinutes', input.focusSessionMinutes);
    if (input.quickAddShortcut !== undefined && input.quickAddShortcut !== s.get('quickAddShortcut')) {
        s.set('quickAddShortcut', input.quickAddShortcut);
        onShortcutChanged?.(input.quickAddShortcut);
    }
    if (input.launchAtStartup !== undefined) {
        s.set('launchAtStartup', input.launchAtStartup);
        if (electron_1.app.isPackaged) {
            electron_1.app.setLoginItemSettings({
                openAtLogin: input.launchAtStartup,
            });
        }
    }
    if (input.geminiApiKey !== undefined) {
        if (input.geminiApiKey === null || input.geminiApiKey.trim() === '') {
            s.set('encryptedGeminiApiKey', null);
        }
        else {
            s.set('encryptedGeminiApiKey', encryptSecret(input.geminiApiKey));
        }
    }
    if (input.elevenLabsApiKey !== undefined) {
        if (input.elevenLabsApiKey === null || input.elevenLabsApiKey.trim() === '') {
            s.set('encryptedElevenLabsApiKey', null);
        }
        else {
            s.set('encryptedElevenLabsApiKey', encryptSecret(input.elevenLabsApiKey));
        }
    }
    // Mirror core preferences into SQLite app_settings table
    try {
        const db = (0, client_1.getDb)();
        const current = getSettings();
        const nowIso = new Date().toISOString();
        const existing = db.select().from(schema_1.appSettings).where((0, drizzle_orm_1.eq)(schema_1.appSettings.key, 'desktop_preferences')).get();
        const payload = JSON.stringify({
            displayName: current.displayName,
            email: current.email,
            planLabel: current.planLabel,
            quickAddShortcut: current.quickAddShortcut,
            aiDailyFocusBrief: current.aiDailyFocusBrief,
            launchAtStartup: current.launchAtStartup,
            obsidianDarkModeLock: current.obsidianDarkModeLock,
            onboardingCompleted: current.onboardingCompleted,
            geminiModel: current.geminiModel,
        });
        if (existing) {
            db.update(schema_1.appSettings)
                .set({ valueJson: payload, updatedAt: nowIso })
                .where((0, drizzle_orm_1.eq)(schema_1.appSettings.key, 'desktop_preferences'))
                .run();
        }
        else {
            db.insert(schema_1.appSettings)
                .values({ key: 'desktop_preferences', valueJson: payload, updatedAt: nowIso })
                .run();
        }
    }
    catch {
        // Non-fatal if DB is not initialized yet
    }
    return getSettings();
}
