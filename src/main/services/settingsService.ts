import { app, safeStorage } from 'electron';
import Store from 'electron-store';
import { eq } from 'drizzle-orm';
import type { AppSettingsDTO } from '../../shared/types';
import type { UpdateSettingsInput } from '../../shared/ipc';
import { getDb } from '../database/client';
import { appSettings } from '../database/schema';

interface StoredDesktopSettings {
  displayName: string;
  email: string;
  planLabel: string;
  quickAddShortcut: string;
  aiDailyFocusBrief: boolean;
  launchAtStartup: boolean;
  obsidianDarkModeLock: boolean;
  onboardingCompleted: boolean;
  geminiModel: string;
  encryptedGeminiApiKey: string | null;
  encryptedElevenLabsApiKey: string | null;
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

const DEFAULT_SETTINGS: StoredDesktopSettings = {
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
  widgetEnabled: true,
  widgetAlwaysOnTop: true,
  widgetStartWithApp: true,
  widgetRememberPosition: true,
  widgetX: null,
  widgetY: null,
};

const DEPRECATED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
]);

let storeInstance: Store<StoredDesktopSettings> | null = null;

function getStore(): Store<StoredDesktopSettings> {
  if (!storeInstance) {
    storeInstance = new Store<StoredDesktopSettings>({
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

export function getSettings(): AppSettingsDTO {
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
    widgetEnabled: s.get('widgetEnabled') ?? true,
    widgetAlwaysOnTop: s.get('widgetAlwaysOnTop') ?? true,
    widgetStartWithApp: s.get('widgetStartWithApp') ?? true,
    widgetRememberPosition: s.get('widgetRememberPosition') ?? true,
    widgetX: s.get('widgetX') ?? null,
    widgetY: s.get('widgetY') ?? null,
  };
}

function decryptStoredSecret(encoded: string | null): string | null {
  if (!encoded) return null;
  try {
    const buffer = Buffer.from(encoded, 'base64');
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(buffer);
    }
    return buffer.toString('utf8');
  } catch {
    return null;
  }
}

function encryptSecret(secret: string): string {
  const trimmed = secret.trim();
  return safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(trimmed).toString('base64')
    : Buffer.from(trimmed, 'utf8').toString('base64');
}

export function getGeminiApiKey(): string | null {
  return decryptStoredSecret(getStore().get('encryptedGeminiApiKey'));
}

export function getElevenLabsApiKey(): string | null {
  return decryptStoredSecret(getStore().get('encryptedElevenLabsApiKey'));
}

export function updateSettings(
  input: UpdateSettingsInput,
  onShortcutChanged?: (shortcut: string) => void
): AppSettingsDTO {
  const s = getStore();

  if (input.displayName !== undefined) s.set('displayName', input.displayName);
  if (input.email !== undefined) s.set('email', input.email);
  if (input.planLabel !== undefined) s.set('planLabel', input.planLabel);
  if (input.aiDailyFocusBrief !== undefined) s.set('aiDailyFocusBrief', input.aiDailyFocusBrief);
  if (input.obsidianDarkModeLock !== undefined) s.set('obsidianDarkModeLock', input.obsidianDarkModeLock);
  if (input.onboardingCompleted !== undefined) s.set('onboardingCompleted', input.onboardingCompleted);
  if (input.geminiModel !== undefined) s.set('geminiModel', input.geminiModel);
  if (input.elevenLabsEnabled !== undefined) s.set('elevenLabsEnabled', input.elevenLabsEnabled);
  if (input.preferredVoiceEngine !== undefined) s.set('preferredVoiceEngine', input.preferredVoiceEngine);
  if (input.voiceFallbackEnabled !== undefined) s.set('voiceFallbackEnabled', input.voiceFallbackEnabled);
  if (input.elevenLabsVoiceId !== undefined) s.set('elevenLabsVoiceId', input.elevenLabsVoiceId);
  if (input.elevenLabsModel !== undefined) s.set('elevenLabsModel', input.elevenLabsModel);
  if (input.voiceStability !== undefined) s.set('voiceStability', input.voiceStability);
  if (input.voiceSimilarityBoost !== undefined) s.set('voiceSimilarityBoost', input.voiceSimilarityBoost);
  if (input.voiceStyle !== undefined) s.set('voiceStyle', input.voiceStyle);
  if (input.voiceSpeed !== undefined) s.set('voiceSpeed', input.voiceSpeed);
  if (input.vadSensitivity !== undefined) s.set('vadSensitivity', input.vadSensitivity);
  if (input.preferredMicDeviceId !== undefined) s.set('preferredMicDeviceId', input.preferredMicDeviceId);
  if (input.liveVoiceRetentionDays !== undefined) s.set('liveVoiceRetentionDays', input.liveVoiceRetentionDays);
  if (input.windowsVoiceName !== undefined) s.set('windowsVoiceName', input.windowsVoiceName);
  if (input.voiceAutoSpeak !== undefined) s.set('voiceAutoSpeak', input.voiceAutoSpeak);
  if (input.weeklyStudyMinutes !== undefined) s.set('weeklyStudyMinutes', input.weeklyStudyMinutes);
  if (input.focusSessionMinutes !== undefined) s.set('focusSessionMinutes', input.focusSessionMinutes);
  if (input.widgetEnabled !== undefined) s.set('widgetEnabled', input.widgetEnabled);
  if (input.widgetAlwaysOnTop !== undefined) s.set('widgetAlwaysOnTop', input.widgetAlwaysOnTop);
  if (input.widgetStartWithApp !== undefined) s.set('widgetStartWithApp', input.widgetStartWithApp);
  if (input.widgetRememberPosition !== undefined) {
    s.set('widgetRememberPosition', input.widgetRememberPosition);
  }
  if (input.widgetX !== undefined) s.set('widgetX', input.widgetX);
  if (input.widgetY !== undefined) s.set('widgetY', input.widgetY);

  if (input.quickAddShortcut !== undefined && input.quickAddShortcut !== s.get('quickAddShortcut')) {
    s.set('quickAddShortcut', input.quickAddShortcut);
    onShortcutChanged?.(input.quickAddShortcut);
  }

  if (input.launchAtStartup !== undefined) {
    s.set('launchAtStartup', input.launchAtStartup);
    if (app.isPackaged) {
      app.setLoginItemSettings({
        openAtLogin: input.launchAtStartup,
      });
    }
  }

  if (input.geminiApiKey !== undefined) {
    if (input.geminiApiKey === null || input.geminiApiKey.trim() === '') {
      s.set('encryptedGeminiApiKey', null);
    } else {
      s.set('encryptedGeminiApiKey', encryptSecret(input.geminiApiKey));
    }
  }

  if (input.elevenLabsApiKey !== undefined) {
    if (input.elevenLabsApiKey === null || input.elevenLabsApiKey.trim() === '') {
      s.set('encryptedElevenLabsApiKey', null);
    } else {
      s.set('encryptedElevenLabsApiKey', encryptSecret(input.elevenLabsApiKey));
    }
  }

  // Mirror core preferences into SQLite app_settings table
  try {
    const db = getDb();
    const current = getSettings();
    const nowIso = new Date().toISOString();
    const existing = db.select().from(appSettings).where(eq(appSettings.key, 'desktop_preferences')).get();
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
      db.update(appSettings)
        .set({ valueJson: payload, updatedAt: nowIso })
        .where(eq(appSettings.key, 'desktop_preferences'))
        .run();
    } else {
      db.insert(appSettings)
        .values({ key: 'desktop_preferences', valueJson: payload, updatedAt: nowIso })
        .run();
    }
  } catch {
    // Non-fatal if DB is not initialized yet
  }

  return getSettings();
}
