import React, { useEffect, useState } from 'react';
import type { SystemStatusDTO } from '../../shared/ipc';
import type { ElevenLabsVoiceDTO } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { UserAvatar } from '../components/UserAvatar';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';
import { listMicrophoneDevices } from '../services/liveAudioEngine';
import {
  CURATED_ELEVENLABS_VOICES,
  getWindowsVoices,
  speakText,
  stopSpeaking,
} from '../services/voicePlayback';

type FeedbackTone = 'success' | 'error' | 'info';

interface FeedbackMessage {
  tone: FeedbackTone;
  text: string;
}

const TONE_CLASS: Record<FeedbackTone, string> = {
  success: 'text-success',
  error: 'text-error',
  info: 'text-on-surface-muted',
};

const BANNER_CLASS: Record<FeedbackTone, string> = {
  success: 'border-success/50 text-success',
  error: 'border-error/50 text-error',
  info: 'border-outline-purple text-primary-bright',
};

function formatRecordedCombo(e: React.KeyboardEvent<HTMLInputElement>): string | null {
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push('Ctrl');
  if (e.shiftKey) mods.push('Shift');
  if (e.altKey) mods.push('Alt');

  const rawKey = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(rawKey)) {
    return null;
  }

  let keyLabel = rawKey;
  if (e.code === 'Space' || rawKey === ' ') keyLabel = 'Space';
  else if (rawKey === 'Escape') keyLabel = 'Esc';
  else if (rawKey.length === 1) keyLabel = rawKey.toUpperCase();
  else keyLabel = rawKey[0].toUpperCase() + rawKey.slice(1);

  if (mods.length === 0) return null;
  return [...mods, keyLabel].join(' + ');
}

export const ProfileSettingsPage: React.FC = () => {
  const { data, updateSettings, learnFromPastChats, clearAiMemories } = useLifeOS();
  const settings = data?.settings;
  const tasks = data?.tasks ?? [];
  const habits = data?.habits ?? [];
  const notes = data?.notes ?? [];
  const memories = data?.aiMemories ?? [];

  const [displayName, setDisplayName] = useState(settings?.displayName ?? 'Christian Mercer');
  const [email, setEmail] = useState(settings?.email ?? 'christian@lifeos.app');
  const [quickAddShortcut, setQuickAddShortcut] = useState(
    settings?.quickAddShortcut ?? 'Ctrl + Shift + Space'
  );
  const [aiDailyFocusBrief, setAiDailyFocusBrief] = useState(
    settings?.aiDailyFocusBrief ?? true
  );
  const [launchAtStartup, setLaunchAtStartup] = useState(settings?.launchAtStartup ?? false);
  const [obsidianDarkModeLock, setObsidianDarkModeLock] = useState(
    settings?.obsidianDarkModeLock ?? true
  );
  const [widgetEnabled, setWidgetEnabled] = useState(settings?.widgetEnabled ?? true);
  const [widgetAlwaysOnTop, setWidgetAlwaysOnTop] = useState(settings?.widgetAlwaysOnTop ?? true);
  const [widgetStartWithApp, setWidgetStartWithApp] = useState(
    settings?.widgetStartWithApp ?? true
  );
  const [widgetRememberPosition, setWidgetRememberPosition] = useState(
    settings?.widgetRememberPosition ?? true
  );
  const [geminiModel, setGeminiModel] = useState(
    settings?.geminiModel ?? 'gemini-3.5-flash-lite'
  );
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  // ElevenLabs & Windows Voice AI state
  const [elevenKeyInput, setElevenKeyInput] = useState('');
  const [showElevenKey, setShowElevenKey] = useState(false);
  const [elevenVoiceId, setElevenVoiceId] = useState(
    settings?.elevenLabsVoiceId ?? '21m00Tcm4TlvDq8ikWAM'
  );
  const [elevenModel, setElevenModel] = useState(
    settings?.elevenLabsModel ?? 'eleven_multilingual_v2'
  );
  const [windowsVoiceName, setWindowsVoiceName] = useState(settings?.windowsVoiceName ?? '');
  const [voiceAutoSpeak, setVoiceAutoSpeak] = useState(settings?.voiceAutoSpeak ?? true);
  const [voices, setVoices] = useState<ElevenLabsVoiceDTO[]>(CURATED_ELEVENLABS_VOICES);
  const [winVoices, setWinVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [mics, setMics] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);

  // Action states & live outputs
  const [saving, setSaving] = useState(false);
  const [recordingShortcut, setRecordingShortcut] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [testingEleven, setTestingEleven] = useState(false);
  const [runningBrief, setRunningBrief] = useState(false);

  const [profileNotice, setProfileNotice] = useState<FeedbackMessage | null>(null);
  const [shortcutNotice, setShortcutNotice] = useState<FeedbackMessage | null>(null);
  const [geminiNotice, setGeminiNotice] = useState<FeedbackMessage | null>(null);
  const [elevenNotice, setElevenNotice] = useState<FeedbackMessage | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<FeedbackMessage | null>(null);
  const [toggleNotice, setToggleNotice] = useState<FeedbackMessage | null>(null);
  const [dailyBriefOutput, setDailyBriefOutput] = useState<string | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusDTO | null>(null);

  const refreshSystemStatus = async () => {
    try {
      const status = await lifeosApi.getSystemStatus();
      setSystemStatus(status);
      return status;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!settings) return;
    setDisplayName(settings.displayName);
    setEmail(settings.email);
    setQuickAddShortcut(settings.quickAddShortcut);
    setAiDailyFocusBrief(settings.aiDailyFocusBrief);
    setLaunchAtStartup(settings.launchAtStartup);
    setObsidianDarkModeLock(settings.obsidianDarkModeLock);
    setGeminiModel(settings.geminiModel);
    setElevenVoiceId(settings.elevenLabsVoiceId);
    setElevenModel(settings.elevenLabsModel);
    setWindowsVoiceName(settings.windowsVoiceName ?? '');
    setVoiceAutoSpeak(settings.voiceAutoSpeak);
    setWidgetEnabled(settings.widgetEnabled ?? true);
    setWidgetAlwaysOnTop(settings.widgetAlwaysOnTop ?? true);
    setWidgetStartWithApp(settings.widgetStartWithApp ?? true);
    setWidgetRememberPosition(settings.widgetRememberPosition ?? true);
  }, [settings]);

  useEffect(() => {
    void getWindowsVoices().then((loaded) => setWinVoices(loaded));
    void listMicrophoneDevices().then((loaded) => setMics(loaded));
    void refreshSystemStatus();
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (!settings?.hasElevenLabsApiKey) {
      setVoices(CURATED_ELEVENLABS_VOICES);
      return;
    }
    void lifeosApi.listElevenLabsVoices().then((res) => {
      if (res.ok && res.data && res.data.length > 0) {
        setVoices(res.data);
      }
    });
  }, [settings?.hasElevenLabsApiKey]);

  const completedCount = tasks.filter((t) => t.status === 'done').length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const studyHours = ((settings?.weeklyStudyMinutes ?? 870) / 60).toFixed(1);
  const topStreak = habits.reduce((max, h) => Math.max(max, h.streakDays), 0);

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSaveIdentity = async () => {
    const cleanName = displayName.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setProfileNotice({ tone: 'error', text: 'Display name cannot be empty.' });
      return false;
    }
    if (!isValidEmail(cleanEmail)) {
      setProfileNotice({
        tone: 'error',
        text: 'Enter a valid email address (for example, name@domain.com).',
      });
      return false;
    }

    await updateSettings({ displayName: cleanName, email: cleanEmail });
    setProfileNotice({
      tone: 'success',
      text: `Profile updated: ${cleanName} (${cleanEmail}) synced to Dashboard, Sidebar & SQLite.`,
    });
    return true;
  };

  const handleApplyShortcut = async (candidate?: string) => {
    const clean = (candidate ?? quickAddShortcut).trim();
    if (clean.length < 3 || !clean.includes('+')) {
      setShortcutNotice({
        tone: 'error',
        text: 'Include a modifier and key (e.g. Ctrl + Shift + Space or Ctrl + Alt + N).',
      });
      return;
    }

    setQuickAddShortcut(clean);
    await updateSettings({ quickAddShortcut: clean });
    const status = await refreshSystemStatus();
    if (status?.shortcutRegistered) {
      setShortcutNotice({
        tone: 'success',
        text: `Active globally in Windows (${status.shortcutAccelerator}) & inside LifeOS. Press "Test" to open Quick Capture.`,
      });
    } else {
      setShortcutNotice({
        tone: 'error',
        text:
          status?.shortcutError ??
          `Could not register global hotkey "${clean}". It still works inside the LifeOS window.`,
      });
    }
  };

  const handleTestShortcut = async () => {
    await lifeosApi.triggerQuickAdd();
    setShortcutNotice({
      tone: 'info',
      text: `Triggered Quick Capture using "${quickAddShortcut}".`,
    });
  };

  const handleModelSelect = async (nextModel: string) => {
    setGeminiModel(nextModel);
    await updateSettings({ geminiModel: nextModel });
    setGeminiNotice({
      tone: 'success',
      text: `Active Gemini model switched to ${nextModel}.`,
    });
  };

  const handleSaveAndVerifyGeminiKey = async () => {
    if (testingGemini) return;
    const candidate = apiKeyInput.trim();
    if (!candidate && !settings?.hasGeminiApiKey) {
      setGeminiNotice({ tone: 'error', text: 'Paste a Google Gemini API key first.' });
      return;
    }

    setTestingGemini(true);
    setGeminiNotice({
      tone: 'info',
      text: candidate
        ? 'Testing Gemini API key live before saving...'
        : 'Testing stored Gemini API connection...',
    });

    try {
      const res = await lifeosApi.testGeminiKey(candidate || undefined, geminiModel);
      if (res.ok && res.data) {
        if (candidate) {
          await updateSettings({ geminiApiKey: candidate, geminiModel });
          setApiKeyInput('');
        }
        setGeminiNotice({
          tone: 'success',
          text: `${candidate ? 'Verified & encrypted! ' : 'Connected! '}Model: ${res.data.modelUsed} (${res.data.latencyMs}ms) — "${res.data.replyPreview}"`,
        });
      } else {
        setGeminiNotice({
          tone: 'error',
          text: res.error ?? 'Gemini verification failed. Key was not saved.',
        });
      }
    } finally {
      setTestingGemini(false);
    }
  };

  const handleClearKey = async () => {
    await updateSettings({ geminiApiKey: null });
    setApiKeyInput('');
    setGeminiNotice({
      tone: 'info',
      text: 'Gemini API key cleared from Windows safeStorage.',
    });
  };

  const handleSaveAndVerifyElevenKey = async () => {
    if (testingEleven) return;
    const candidate = elevenKeyInput.trim();
    if (!candidate && !settings?.hasElevenLabsApiKey) {
      setElevenNotice({
        tone: 'error',
        text: 'Paste an ElevenLabs API key (sk_...) first, or use Windows Voice fallback below.',
      });
      return;
    }

    setTestingEleven(true);
    setElevenNotice({
      tone: 'info',
      text: candidate
        ? 'Verifying ElevenLabs key & fetching voices...'
        : 'Checking stored ElevenLabs API key...',
    });

    try {
      const res = await lifeosApi.testElevenLabsKey(candidate || undefined);
      if (res.ok && res.data) {
        if (candidate) {
          await updateSettings({ elevenLabsApiKey: candidate });
          setElevenKeyInput('');
        }
        setVoices(res.data.voices);
        setElevenNotice({
          tone: 'success',
          text: `${candidate ? 'Verified & encrypted! ' : 'Connected! '}Loaded ${res.data.voiceCount} voices (${res.data.sampleNames.join(', ')}).`,
        });
      } else {
        setElevenNotice({
          tone: 'error',
          text: res.error ?? 'ElevenLabs verification failed. Key was not saved.',
        });
      }
    } finally {
      setTestingEleven(false);
    }
  };

  const handleClearElevenKey = async () => {
    await updateSettings({ elevenLabsApiKey: null });
    setElevenKeyInput('');
    setVoices(CURATED_ELEVENLABS_VOICES);
    setElevenNotice({
      tone: 'info',
      text: 'ElevenLabs key cleared. Switched to Windows System Voice fallback.',
    });
  };

  const handleRefreshVoices = async () => {
    setLoadingVoices(true);
    setVoiceNotice(null);
    try {
      const res = await lifeosApi.listElevenLabsVoices();
      if (res.ok && res.data && res.data.length > 0) {
        setVoices(res.data);
        setVoiceNotice({
          tone: 'success',
          text: `Loaded ${res.data.length} ${settings?.hasElevenLabsApiKey ? 'ElevenLabs' : 'curated'} voices.`,
        });
      } else {
        setVoiceNotice({
          tone: 'error',
          text: res.error ?? 'Could not fetch voices.',
        });
      }
    } finally {
      setLoadingVoices(false);
    }
  };

  const handleVoiceChange = async (nextVoiceId: string) => {
    setElevenVoiceId(nextVoiceId);
    await updateSettings({ elevenLabsVoiceId: nextVoiceId });
    const label = voices.find((v) => v.voiceId === nextVoiceId)?.name ?? nextVoiceId;
    setVoiceNotice({ tone: 'success', text: `Voice persona saved: ${label}` });
  };

  const handleApplyCustomVoiceId = async () => {
    const clean = elevenVoiceId.trim();
    if (clean.length < 2) {
      setVoiceNotice({ tone: 'error', text: 'Enter a valid ElevenLabs Voice ID.' });
      return;
    }
    await updateSettings({ elevenLabsVoiceId: clean });
    setVoiceNotice({
      tone: 'success',
      text: `Custom Voice ID applied: ${clean}. Click "Test Voice" to preview.`,
    });
  };

  const handleModelChange = async (nextModel: string) => {
    setElevenModel(nextModel);
    await updateSettings({ elevenLabsModel: nextModel });
    setVoiceNotice({ tone: 'success', text: `ElevenLabs voice model saved: ${nextModel}` });
  };

  const handleWindowsVoiceChange = async (nextWinVoice: string) => {
    setWindowsVoiceName(nextWinVoice);
    await updateSettings({ windowsVoiceName: nextWinVoice });
    setVoiceNotice({
      tone: 'success',
      text: nextWinVoice
        ? `Windows voice saved: ${nextWinVoice}`
        : 'Windows voice set to automatic persona matching.',
    });
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    setVoiceNotice(null);
    try {
      const cleanVoice = elevenVoiceId.trim() || '21m00Tcm4TlvDq8ikWAM';
      await updateSettings({
        elevenLabsVoiceId: cleanVoice,
        elevenLabsModel: elevenModel,
        windowsVoiceName: windowsVoiceName.trim(),
      });
      const useEleven = Boolean(settings?.hasElevenLabsApiKey);
      const res = await speakText({
        text: `Hey ${(displayName || 'Christian').split(' ')[0]}, I'm your LifeOS personal assistant. Everything on your schedule is synced and ready whenever you want to begin.`,
        useElevenLabs: useEleven,
        voiceIdOverride: cleanVoice,
        windowsVoiceName: windowsVoiceName.trim() || undefined,
        onEnd: () => setTestingVoice(false),
      });
      if (res.error) {
        setVoiceNotice({
          tone: 'error',
          text: `ElevenLabs unavailable (${res.error}) — played Windows voice fallback.`,
        });
      } else {
        setVoiceNotice({
          tone: 'success',
          text:
            res.engine === 'elevenlabs'
              ? 'Playing live ElevenLabs studio voice sample.'
              : 'Playing Windows speech synthesis voice sample.',
        });
      }
    } catch {
      setTestingVoice(false);
    }
  };

  const handleToggleAutoSpeak = async (checked: boolean) => {
    setVoiceAutoSpeak(checked);
    await updateSettings({ voiceAutoSpeak: checked });
    setToggleNotice({
      tone: 'success',
      text: checked
        ? 'Auto-speak enabled for AI Assistant replies.'
        : 'Auto-speak turned off (use Speak button manually on replies).',
    });
  };

  const handleToggleDailyBrief = async (checked: boolean) => {
    setAiDailyFocusBrief(checked);
    await updateSettings({ aiDailyFocusBrief: checked });
    setToggleNotice({
      tone: 'success',
      text: checked
        ? 'AI Daily Focus Brief enabled on Dashboard.'
        : 'AI Daily Focus Brief paused on Dashboard.',
    });
  };

  const handleRunBriefNow = async () => {
    if (runningBrief) return;
    setRunningBrief(true);
    setToggleNotice(null);
    try {
      const res = await lifeosApi.generateDailyBrief();
      if (res.ok && res.data) {
        setDailyBriefOutput(res.data);
        setToggleNotice({
          tone: 'success',
          text: 'Generated live Daily Focus Brief from your current schedule and tasks.',
        });
      } else {
        setToggleNotice({
          tone: 'error',
          text: res.error ?? 'Could not generate Daily Focus Brief.',
        });
      }
    } finally {
      setRunningBrief(false);
    }
  };

  const handleToggleStartup = async (checked: boolean) => {
    setLaunchAtStartup(checked);
    await updateSettings({ launchAtStartup: checked });
    const status = await refreshSystemStatus();
    setToggleNotice({
      tone: 'success',
      text: status?.isPackaged
        ? `Windows startup registration ${status.openAtLogin ? 'enabled' : 'disabled'}.`
        : `Startup preference saved (${checked ? 'On' : 'Off'}). Windows login item activates in installed LifeOS.exe.`,
    });
  };

  const handleToggleObsidianLock = async (checked: boolean) => {
    setObsidianDarkModeLock(checked);
    await updateSettings({ obsidianDarkModeLock: checked });
    setToggleNotice({
      tone: 'success',
      text: checked
        ? 'Obsidian Dark Mode locked (#080809 pure black canvas).'
        : 'Switched to Midnight Slate palette (#121422 deep slate canvas).',
    });
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const okIdentity = await handleSaveIdentity();
      if (!okIdentity) return;

      const cleanShortcut = quickAddShortcut.trim() || 'Ctrl + Shift + Space';
      await updateSettings({
        quickAddShortcut: cleanShortcut,
        aiDailyFocusBrief,
        launchAtStartup,
        obsidianDarkModeLock,
        geminiModel,
        elevenLabsVoiceId: elevenVoiceId.trim() || '21m00Tcm4TlvDq8ikWAM',
        elevenLabsModel: elevenModel,
        windowsVoiceName: windowsVoiceName.trim(),
        voiceAutoSpeak,
        widgetEnabled,
        widgetAlwaysOnTop,
        widgetStartWithApp,
        widgetRememberPosition,
      });
      await refreshSystemStatus();

      if (apiKeyInput.trim()) {
        await handleSaveAndVerifyGeminiKey();
      }
      if (elevenKeyInput.trim()) {
        await handleSaveAndVerifyElevenKey();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <DesktopShell
      title="Profile & Settings"
      subtitle="Account, live integrations, and Windows desktop preferences"
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Settings & Preferences */}
        <div className="col-span-8 flex flex-col gap-6">
          {/* Identity Card */}
          <section className="rounded-lg bg-surface-card border border-outline-purple p-6 shadow-[0_0_24px_rgba(115,46,228,0.16)] flex items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <UserAvatar
                name={displayName}
                sizeClass="w-16 h-16"
                borderClass="border-2 border-primary"
              />
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-on-surface">
                  {displayName || 'Christian Mercer'}
                </h2>
                <span className="font-body text-body-sm text-on-surface-muted">
                  {email || 'christian@lifeos.app'} · Windows Desktop
                </span>
              </div>
            </div>
            <Button variant="primary" onClick={() => void handleSaveAll()} disabled={saving}>
              <span className="font-label text-label-lg">
                {saving ? 'Saving...' : 'Save All Changes'}
              </span>
            </Button>
          </section>

          {profileNotice && (
            <div
              className={`rounded-md bg-surface-card border px-4 py-3 text-body-sm ${BANNER_CLASS[profileNotice.tone]}`}
            >
              {profileNotice.text}
            </div>
          )}

          {/* Workspace Preferences */}
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-on-surface">
                Profile &amp; Shortcut Controls
              </h3>
              <Button variant="secondary" className="!py-1.5" onClick={() => void handleSaveIdentity()}>
                Apply Profile
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveIdentity();
                  }
                }}
              />
              <InputField
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveIdentity();
                  }
                }}
              />
            </div>

            {/* Global Shortcut Control with Key Recorder + Apply + Test */}
            <div className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-on-surface">
                  Global Quick-Add Shortcut
                </span>
                <span
                  className={`font-mono text-mono-sm ${
                    systemStatus?.shortcutRegistered ? 'text-success' : 'text-on-surface-muted'
                  }`}
                >
                  {systemStatus?.shortcutRegistered
                    ? `Active (${systemStatus.shortcutAccelerator})`
                    : 'Not registered globally'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  aria-label="Global Quick-Add Shortcut"
                  value={recordingShortcut ? 'Press modifier + key (e.g. Ctrl + Shift + Space)...' : quickAddShortcut}
                  readOnly={recordingShortcut}
                  onChange={(e) => setQuickAddShortcut(e.target.value)}
                  onKeyDown={(e) => {
                    if (recordingShortcut) {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.key === 'Escape') {
                        setRecordingShortcut(false);
                        return;
                      }
                      const combo = formatRecordedCombo(e);
                      if (combo) {
                        setRecordingShortcut(false);
                        void handleApplyShortcut(combo);
                      }
                      return;
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleApplyShortcut();
                    }
                  }}
                  onBlur={() => {
                    if (recordingShortcut) setRecordingShortcut(false);
                  }}
                  className={`flex-1 min-w-[220px] rounded bg-surface border px-4 py-2 font-mono text-mono-sm text-on-surface focus:outline-none ${
                    recordingShortcut
                      ? 'border-primary-bright ring-1 ring-primary-bright text-primary-bright'
                      : 'border-outline focus:border-primary-bright'
                  }`}
                />
                <Button
                  variant={recordingShortcut ? 'primary' : 'secondary'}
                  onClick={() => setRecordingShortcut((prev) => !prev)}
                >
                  {recordingShortcut ? 'Cancel' : 'Record Keys'}
                </Button>
                <Button variant="secondary" onClick={() => void handleApplyShortcut()}>
                  Apply
                </Button>
                <Button variant="with-icon" onClick={() => void handleTestShortcut()}>
                  <AppIcon name="add" size={15} className="text-primary-bright" />
                  <span>Test</span>
                </Button>
              </div>
              {shortcutNotice && (
                <p className={`font-body text-body-sm ${TONE_CLASS[shortcutNotice.tone]}`}>
                  {shortcutNotice.text}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4">
              <label className="flex flex-col gap-2">
                <span className="font-label text-label-md text-on-surface-subtle">
                  Gemini Model
                </span>
                <select
                  aria-label="Gemini Model"
                  value={geminiModel}
                  onChange={(e) => void handleModelSelect(e.target.value)}
                  className="w-full rounded bg-surface border border-outline px-4 py-2.5 text-body-md text-on-surface focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
                >
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Recommended)</option>
                  <option value="gemini-3.6-flash">gemini-3.6-flash</option>
                </select>
              </label>
            </div>

            {/* Secure Main-Process Gemini API Key */}
            <div className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AppIcon name="key" size={16} className="text-primary-bright" />
                  <span className="font-label text-label-md text-on-surface">
                    Google Gemini API Key (Encrypted in Main Process)
                  </span>
                </div>
                <span
                  className={`font-mono text-mono-sm ${
                    settings?.hasGeminiApiKey ? 'text-success' : 'text-on-surface-muted'
                  }`}
                >
                  {settings?.hasGeminiApiKey ? 'Configured' : 'Not set'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type={showGeminiKey ? 'text' : 'password'}
                  aria-label="Google Gemini API Key"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveAndVerifyGeminiKey();
                    }
                  }}
                  placeholder={
                    settings?.hasGeminiApiKey
                      ? '•••••••••••••••••••••••• (enter new key to replace)'
                      : 'AIza... or AQ.... (stored securely via Electron safeStorage)'
                  }
                  className="flex-1 min-w-[220px] rounded bg-surface border border-outline px-4 py-2 font-mono text-mono-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
                />
                <Button
                  variant="secondary"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="!px-3"
                >
                  {showGeminiKey ? 'Hide' : 'Show'}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => void handleSaveAndVerifyGeminiKey()}
                  disabled={testingGemini || (!apiKeyInput.trim() && !settings?.hasGeminiApiKey)}
                  className="!px-4 !py-2"
                >
                  {testingGemini
                    ? 'Verifying...'
                    : apiKeyInput.trim()
                    ? 'Save & Verify'
                    : 'Test Connection'}
                </Button>
                {settings?.hasGeminiApiKey && (
                  <Button variant="secondary" onClick={() => void handleClearKey()}>
                    Clear Key
                  </Button>
                )}
              </div>
              {geminiNotice && (
                <p className={`font-body text-body-sm ${TONE_CLASS[geminiNotice.tone]}`}>
                  {geminiNotice.text}
                </p>
              )}
            </div>

            {/* ElevenLabs Talking AI Configuration */}
            <div className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AppIcon name="volume_up" size={16} className="text-primary-bright" />
                  <span className="font-label text-label-md text-on-surface">
                    ElevenLabs Voice AI (Encrypted in Main Process)
                  </span>
                </div>
                <span
                  className={`font-mono text-mono-sm ${
                    settings?.hasElevenLabsApiKey ? 'text-success' : 'text-on-surface-muted'
                  }`}
                >
                  {settings?.hasElevenLabsApiKey ? 'ElevenLabs Active' : 'Windows Fallback'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type={showElevenKey ? 'text' : 'password'}
                  aria-label="ElevenLabs API Key"
                  value={elevenKeyInput}
                  onChange={(e) => setElevenKeyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveAndVerifyElevenKey();
                    }
                  }}
                  placeholder={
                    settings?.hasElevenLabsApiKey
                      ? '•••••••••••••••••••••••• (enter new key to replace)'
                      : 'sk_... ElevenLabs API key (optional — falls back to Windows voice)'
                  }
                  className="flex-1 min-w-[220px] rounded bg-surface border border-outline px-4 py-2 font-mono text-mono-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:ring-1 focus:ring-primary-bright focus:outline-none"
                />
                <Button
                  variant="secondary"
                  onClick={() => setShowElevenKey((v) => !v)}
                  className="!px-3"
                >
                  {showElevenKey ? 'Hide' : 'Show'}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => void handleSaveAndVerifyElevenKey()}
                  disabled={
                    testingEleven || (!elevenKeyInput.trim() && !settings?.hasElevenLabsApiKey)
                  }
                  className="!px-4 !py-2"
                >
                  {testingEleven
                    ? 'Verifying...'
                    : elevenKeyInput.trim()
                    ? 'Save & Verify'
                    : 'Verify Key'}
                </Button>
                {settings?.hasElevenLabsApiKey && (
                  <Button variant="secondary" onClick={() => void handleClearElevenKey()}>
                    Clear Key
                  </Button>
                )}
              </div>

              {elevenNotice && (
                <p className={`font-body text-body-sm ${TONE_CLASS[elevenNotice.tone]}`}>
                  {elevenNotice.text}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface-subtle">
                    AI Voice Persona (Rachel, Sarah, Adam, Aria...)
                  </span>
                  <select
                    aria-label="AI Voice Persona"
                    value={voices.some((v) => v.voiceId === elevenVoiceId) ? elevenVoiceId : ''}
                    onChange={(e) => {
                      if (e.target.value) void handleVoiceChange(e.target.value);
                    }}
                    className="w-full rounded bg-surface border border-outline px-3 py-2 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                  >
                    {voices.map((v) => (
                      <option key={v.voiceId} value={v.voiceId}>
                        {v.name}
                      </option>
                    ))}
                    {!voices.some((v) => v.voiceId === elevenVoiceId) && (
                      <option value="">Custom Voice ID</option>
                    )}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface-subtle">
                    ElevenLabs Voice Model
                  </span>
                  <select
                    aria-label="ElevenLabs Voice Model"
                    value={elevenModel}
                    onChange={(e) => void handleModelChange(e.target.value)}
                    className="w-full rounded bg-surface border border-outline px-3 py-2 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                  >
                    <option value="eleven_multilingual_v2">
                      eleven_multilingual_v2 (Most Expressive &amp; Humanised)
                    </option>
                    <option value="eleven_flash_v2_5">eleven_flash_v2_5 (Ultra-Fast)</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-subtle">
                  Windows System Voice (Used when ElevenLabs key is not set or offline)
                </span>
                <select
                  aria-label="Windows System Voice"
                  value={windowsVoiceName}
                  onChange={(e) => void handleWindowsVoiceChange(e.target.value)}
                  className="w-full rounded bg-surface border border-outline px-3 py-2 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                >
                  <option value="">Auto-match selected persona (Natural/Neural preferred)</option>
                  {winVoices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>

              {/* Live Voice Engine, Parameters, Mic & Privacy Controls */}
              <div className="rounded bg-surface border border-outline p-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-label text-label-sm text-on-surface">
                    Live Voice Engine &amp; Fallback Policy
                  </span>
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-body-sm text-on-surface-subtle cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings?.elevenLabsEnabled ?? true}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          void updateSettings({ elevenLabsEnabled: enabled });
                          setVoiceNotice({
                            tone: 'info',
                            text: enabled ? 'ElevenLabs engine enabled.' : 'ElevenLabs engine disabled.',
                          });
                        }}
                        className="rounded bg-surface-card border-outline-purple text-primary focus:ring-primary-bright"
                      />
                      <span>Enable ElevenLabs</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-body-sm text-on-surface-subtle cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings?.voiceFallbackEnabled ?? true}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          void updateSettings({ voiceFallbackEnabled: enabled });
                          setVoiceNotice({
                            tone: 'info',
                            text: enabled
                              ? 'Automatic Windows fallback enabled.'
                              : 'Automatic fallback disabled (errors prompt to retry ElevenLabs).',
                          });
                        }}
                        className="rounded bg-surface-card border-outline-purple text-primary focus:ring-primary-bright"
                      />
                      <span>Auto Fallback to Windows</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-subtle">
                      Preferred Voice Engine
                    </span>
                    <select
                      aria-label="Preferred Voice Engine"
                      value={settings?.preferredVoiceEngine ?? 'elevenlabs'}
                      onChange={(e) =>
                        void updateSettings({
                          preferredVoiceEngine: e.target.value as 'elevenlabs' | 'windows',
                        })
                      }
                      className="rounded bg-surface-card border border-outline px-3 py-1.5 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                    >
                      <option value="elevenlabs">ElevenLabs (Primary)</option>
                      <option value="windows">Windows System Voice</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-subtle">
                      Microphone Input Device
                    </span>
                    <select
                      aria-label="Microphone Input Device"
                      value={settings?.preferredMicDeviceId ?? ''}
                      onChange={(e) =>
                        void updateSettings({ preferredMicDeviceId: e.target.value })
                      }
                      className="rounded bg-surface-card border border-outline px-3 py-1.5 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                    >
                      <option value="">System Default Mic</option>
                      {mics.map((m) => (
                        <option key={m.deviceId} value={m.deviceId}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-subtle">
                      Transcript Retention
                    </span>
                    <select
                      aria-label="Transcript Retention"
                      value={String(settings?.liveVoiceRetentionDays ?? 30)}
                      onChange={(e) =>
                        void updateSettings({ liveVoiceRetentionDays: Number(e.target.value) })
                      }
                      className="rounded bg-surface-card border border-outline px-3 py-1.5 text-body-sm text-on-surface focus:border-primary-bright focus:outline-none"
                    >
                      <option value="30">Keep 30 Days</option>
                      <option value="365">Keep 1 Year</option>
                      <option value="0">Session Only (No Saved Transcripts)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between font-label text-label-sm text-on-surface-subtle">
                      <span>Voice Stability</span>
                      <span className="font-mono">{(settings?.voiceStability ?? 0.45).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings?.voiceStability ?? 0.45}
                      onChange={(e) =>
                        void updateSettings({ voiceStability: parseFloat(e.target.value) })
                      }
                      className="accent-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between font-label text-label-sm text-on-surface-subtle">
                      <span>Similarity Boost</span>
                      <span className="font-mono">
                        {(settings?.voiceSimilarityBoost ?? 0.78).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings?.voiceSimilarityBoost ?? 0.78}
                      onChange={(e) =>
                        void updateSettings({ voiceSimilarityBoost: parseFloat(e.target.value) })
                      }
                      className="accent-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between font-label text-label-sm text-on-surface-subtle">
                      <span>Speaking Speed (0.7x–1.2x)</span>
                      <span className="font-mono">{(settings?.voiceSpeed ?? 1.0).toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.2}
                      step={0.05}
                      value={settings?.voiceSpeed ?? 1.0}
                      onChange={(e) =>
                        void updateSettings({ voiceSpeed: parseFloat(e.target.value) })
                      }
                      className="accent-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between font-label text-label-sm text-on-surface-subtle">
                      <span>Expressiveness / Style (v2)</span>
                      <span className="font-mono">{(settings?.voiceStyle ?? 0.25).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings?.voiceStyle ?? 0.25}
                      onChange={(e) =>
                        void updateSettings({ voiceStyle: parseFloat(e.target.value) })
                      }
                      className="accent-primary"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between font-label text-label-sm text-on-surface-subtle">
                    <span>Voice Activity Detection Sensitivity (Live Barge-In)</span>
                    <span className="font-mono">
                      {Math.round((settings?.vadSensitivity ?? 0.5) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    value={settings?.vadSensitivity ?? 0.5}
                    onChange={(e) =>
                      void updateSettings({ vadSensitivity: parseFloat(e.target.value) })
                    }
                    className="accent-primary"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                <div className="flex items-end gap-2 flex-1 min-w-[240px]">
                  <div className="flex-1">
                    <InputField
                      label="Custom Voice ID"
                      value={elevenVoiceId}
                      onChange={(e) => setElevenVoiceId(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleApplyCustomVoiceId();
                        }
                      }}
                      className="!py-1.5 font-mono text-mono-sm"
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => void handleApplyCustomVoiceId()}
                    className="!py-1.5"
                  >
                    Apply ID
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => void handleRefreshVoices()}
                    disabled={loadingVoices}
                  >
                    <span>{loadingVoices ? 'Loading...' : 'Refresh Voices'}</span>
                  </Button>
                  <Button
                    variant="with-icon"
                    onClick={() => void handleTestVoice()}
                    disabled={testingVoice}
                  >
                    <AppIcon name="volume_up" size={16} className="text-primary-bright" />
                    <span>{testingVoice ? 'Speaking...' : 'Test Voice'}</span>
                  </Button>
                </div>
              </div>

              {voiceNotice && (
                <p className={`font-body text-body-sm ${TONE_CLASS[voiceNotice.tone]}`}>
                  {voiceNotice.text}
                </p>
              )}
            </div>

            {/* Interactive System Toggles */}
            <div className="flex flex-col divide-y divide-outline pt-2">
              <label className="py-3.5 flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-title text-title-md text-on-surface">
                    Auto-speak AI Replies
                  </span>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Read AI Assistant replies aloud automatically
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={voiceAutoSpeak}
                  onChange={(e) => void handleToggleAutoSpeak(e.target.checked)}
                  className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                />
              </label>

              <div className="py-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-4">
                  <label className="flex-1 cursor-pointer">
                    <span className="font-title text-title-md text-on-surface">
                      AI Daily Focus Brief
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Enable morning priority summary on Dashboard
                    </p>
                  </label>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="secondary"
                      className="!px-3 !py-1 text-label-sm"
                      disabled={runningBrief}
                      onClick={() => void handleRunBriefNow()}
                    >
                      {runningBrief ? 'Generating...' : 'Generate Brief Now'}
                    </Button>
                    <input
                      type="checkbox"
                      aria-label="AI Daily Focus Brief"
                      checked={aiDailyFocusBrief}
                      onChange={(e) => void handleToggleDailyBrief(e.target.checked)}
                      className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                    />
                  </div>
                </div>
                {dailyBriefOutput && (
                  <div className="rounded-md bg-surface-elevated border border-outline-purple p-3.5 text-body-sm text-on-surface flex flex-col gap-1">
                    <span className="font-label text-label-sm text-primary-bright">
                      Live Daily Focus Brief
                    </span>
                    <p>{dailyBriefOutput}</p>
                  </div>
                )}
              </div>

              <label className="py-3.5 flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-title text-title-md text-on-surface">
                    Launch LifeOS at Windows Startup
                  </span>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Keep quick-capture tray icon active on login
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={launchAtStartup}
                  onChange={(e) => void handleToggleStartup(e.target.checked)}
                  className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                />
              </label>

              <label className="py-3.5 flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-title text-title-md text-on-surface">
                    Obsidian Dark Mode Lock
                  </span>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    On: Pure Obsidian (#080809) · Off: Soft Midnight Slate (#121422)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={obsidianDarkModeLock}
                  onChange={(e) => void handleToggleObsidianLock(e.target.checked)}
                  className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                />
              </label>

              {/* Desktop Companion Widget Controls */}
              <div className="pt-4 pb-2 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-title text-title-md text-on-surface">
                      Desktop Companion Widget
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Floating Windows desktop task &amp; progress widget synced live with LifeOS
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      className="!px-3 !py-1 text-label-sm"
                      disabled={!widgetEnabled}
                      onClick={() => void lifeosApi.showWidget()}
                    >
                      Show Widget
                    </Button>
                    <Button
                      variant="secondary"
                      className="!px-3 !py-1 text-label-sm"
                      onClick={() => void lifeosApi.hideWidget()}
                    >
                      Hide
                    </Button>
                  </div>
                </div>

                <label className="py-2 flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-body text-body-sm text-on-surface">
                      Enable Desktop Widget
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Allow the floating LifeOS widget window on your Windows desktop
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Enable Desktop Widget"
                    checked={widgetEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setWidgetEnabled(next);
                      void updateSettings({ widgetEnabled: next }).then(() => {
                        if (next) void lifeosApi.showWidget();
                        setToggleNotice({
                          tone: 'success',
                          text: next
                            ? 'Desktop Companion Widget enabled.'
                            : 'Desktop Companion Widget disabled and hidden.',
                        });
                      });
                    }}
                    className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                  />
                </label>

                <label className="py-2 flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-body text-body-sm text-on-surface">
                      Always on Top
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Keep the floating widget visible above other desktop windows
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Widget Always on Top"
                    checked={widgetAlwaysOnTop}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setWidgetAlwaysOnTop(next);
                      void updateSettings({ widgetAlwaysOnTop: next }).then(() => {
                        setToggleNotice({
                          tone: 'success',
                          text: next
                            ? 'Widget pinned always-on-top.'
                            : 'Widget always-on-top unpinned.',
                        });
                      });
                    }}
                    className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                  />
                </label>

                <label className="py-2 flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-body text-body-sm text-on-surface">
                      Start Widget When LifeOS Launches
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Automatically open the floating widget whenever LifeOS starts
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Start Widget When LifeOS Launches"
                    checked={widgetStartWithApp}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setWidgetStartWithApp(next);
                      void updateSettings({ widgetStartWithApp: next }).then(() => {
                        setToggleNotice({
                          tone: 'success',
                          text: next
                            ? 'Widget will start automatically with LifeOS.'
                            : 'Widget will stay hidden until opened manually.',
                        });
                      });
                    }}
                    className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                  />
                </label>

                <label className="py-2 flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-body text-body-sm text-on-surface">
                      Remember Widget Position
                    </span>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Restore the widget to its last dragged screen coordinates
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Remember Widget Position"
                    checked={widgetRememberPosition}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setWidgetRememberPosition(next);
                      void updateSettings({ widgetRememberPosition: next }).then(() => {
                        setToggleNotice({
                          tone: 'success',
                          text: next
                            ? 'Widget position memory enabled.'
                            : 'Widget position memory disabled (uses top-right default).',
                        });
                      });
                    }}
                    className="rounded bg-surface border-outline-purple text-primary focus:ring-primary-bright"
                  />
                </label>
              </div>
            </div>

            {toggleNotice && (
              <p className={`font-body text-body-sm ${TONE_CLASS[toggleNotice.tone]}`}>
                {toggleNotice.text}
              </p>
            )}
          </section>
        </div>

        {/* Contextual Right Panel: Live Analytics & System Check */}
        <aside className="col-span-4 flex flex-col gap-5">
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-on-surface">Workspace Analytics</h2>
            <div className="flex flex-col gap-3">
              <div className="rounded-md bg-surface-elevated border border-outline p-4 flex items-center justify-between">
                <div>
                  <span className="font-label text-label-md text-on-surface-muted">
                    Tasks Completed
                  </span>
                  <p className="font-headline text-headline-md text-on-surface tabular-nums mt-0.5">
                    {completedCount} / {tasks.length}
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-secondary tabular-nums">
                  {completionPct}%
                </span>
              </div>
              <div className="rounded-md bg-surface-elevated border border-outline p-4 flex items-center justify-between">
                <div>
                  <span className="font-label text-label-md text-on-surface-muted">
                    Deep Focus Hours
                  </span>
                  <p className="font-headline text-headline-md text-on-surface tabular-nums mt-0.5">
                    {studyHours}h
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-secondary tabular-nums">
                  {settings?.focusSessionMinutes ?? 90}m target
                </span>
              </div>
              <div className="rounded-md bg-surface-elevated border border-outline p-4 flex items-center justify-between">
                <div>
                  <span className="font-label text-label-md text-on-surface-muted">
                    Top Habit Streak
                  </span>
                  <p className="font-headline text-headline-md text-on-surface tabular-nums mt-0.5">
                    {topStreak} days
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-secondary tabular-nums">
                  {notes.length} notes
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-on-surface">Live System Status</h2>
            <div className="flex flex-col gap-2 text-body-sm">
              <div className="flex items-center justify-between py-1.5 border-b border-outline">
                <span className="text-on-surface-muted">Gemini Engine</span>
                <span className={settings?.hasGeminiApiKey ? 'text-success' : 'text-on-surface-muted'}>
                  {settings?.hasGeminiApiKey ? geminiModel : 'Key not configured'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-outline">
                <span className="text-on-surface-muted">Speech Output</span>
                <span className={settings?.hasElevenLabsApiKey ? 'text-success' : 'text-on-surface-subtle'}>
                  {settings?.hasElevenLabsApiKey ? 'ElevenLabs Studio' : 'Windows Speech'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-outline">
                <span className="text-on-surface-muted">Quick-Add Hotkey</span>
                <span className={systemStatus?.shortcutRegistered ? 'text-success font-mono text-mono-sm' : 'text-on-surface-subtle font-mono text-mono-sm'}>
                  {quickAddShortcut}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-outline">
                <span className="text-on-surface-muted">Canvas Theme</span>
                <span className="text-primary-bright">
                  {obsidianDarkModeLock ? 'Obsidian Lock' : 'Midnight Slate'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-on-surface-muted">Learned AI Memory</span>
                <span className="text-primary-bright font-mono text-mono-sm">
                  {memories.length} insights
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-outline">
              <Button
                variant="secondary"
                className="flex-1 !py-1.5 text-label-sm"
                onClick={async () => {
                  const res = await learnFromPastChats();
                  setToggleNotice(
                    res.ok
                      ? {
                          tone: 'success',
                          text: res.addedCount
                            ? `Learned ${res.addedCount} new personal insights from your past chats.`
                            : 'AI memory is already synced with your chats.',
                        }
                      : { tone: 'error', text: res.error ?? 'Could not scan chats.' }
                  );
                }}
              >
                Train on Past Chats
              </Button>
              {memories.length > 0 && (
                <Button
                  variant="secondary"
                  className="!py-1.5 text-label-sm"
                  onClick={async () => {
                    await clearAiMemories();
                    setToggleNotice({
                      tone: 'info',
                      text: 'Cleared learned AI memories.',
                    });
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </section>
        </aside>
      </main>
    </DesktopShell>
  );
};
