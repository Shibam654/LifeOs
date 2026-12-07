import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ElevenLabsVoiceDTO,
  LiveVoiceConnectionState,
  LiveVoicePendingAction,
  LiveVoiceSessionDTO,
} from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';
import {
  listMicrophoneDevices,
  LiveMicVadEngine,
  LivePlaybackQueue,
} from '../services/liveAudioEngine';
import { blobToBase64, CURATED_ELEVENLABS_VOICES } from '../services/voicePlayback';

const STATE_LABELS: Record<LiveVoiceConnectionState, string> = {
  idle: 'Idle',
  connecting: 'Connecting',
  listening: 'Listening',
  paused: 'Paused',
  processing: 'Processing',
  generating_speech: 'Generating Speech',
  speaking: 'Speaking',
  interrupted: 'Interrupted',
  reconnecting: 'Reconnecting',
  error: 'Error',
  disconnected: 'Disconnected',
};

const STATE_ACCENT: Record<LiveVoiceConnectionState, string> = {
  idle: 'border-outline text-on-surface-muted',
  connecting: 'border-outline-purple text-primary-bright',
  listening: 'border-primary-bright text-primary-bright shadow-[0_0_14px_rgba(157,92,255,0.35)]',
  paused: 'border-warning/60 text-warning',
  processing: 'border-outline-purple text-secondary',
  generating_speech: 'border-outline-purple text-primary-bright',
  speaking: 'border-primary-bright text-primary-bright shadow-[0_0_18px_rgba(115,46,228,0.5)]',
  interrupted: 'border-warning/70 text-warning',
  reconnecting: 'border-warning/70 text-warning',
  error: 'border-error/70 text-error',
  disconnected: 'border-outline text-on-surface-muted',
};

export const LiveVoicePage: React.FC = () => {
  const {
    data,
    setRoute,
    reload,
    updateSettings,
    startLiveVoiceSession,
    pauseLiveVoiceSession,
    resumeLiveVoiceSession,
    endLiveVoiceSession,
    deleteLiveVoiceSession,
    syncLiveVoiceSession,
  } = useLifeOS();

  const settings = data?.settings;
  const sessions = data?.liveVoiceSessions ?? [];

  const [connState, setConnState] = useState<LiveVoiceConnectionState>('idle');
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [textInput, setTextInput] = useState('');

  const [micLevel, setMicLevel] = useState(0);
  const [speakerLevel, setSpeakerLevel] = useState(0);
  const [speechDetected, setSpeechDetected] = useState(false);

  const [streamingUserText, setStreamingUserText] = useState('');
  const [streamingAssistantText, setStreamingAssistantText] = useState('');
  const [pendingAction, setPendingAction] = useState<LiveVoicePendingAction | null>(null);

  const [voiceEngineStatus, setVoiceEngineStatus] = useState<{
    engine: 'elevenlabs' | 'windows' | 'error';
    fallbackActive: boolean;
    canRetryElevenLabs: boolean;
    message?: string;
  }>({
    engine:
      settings?.elevenLabsEnabled &&
      settings?.preferredVoiceEngine === 'elevenlabs' &&
      settings?.hasElevenLabsApiKey
        ? 'elevenlabs'
        : 'windows',
    fallbackActive: false,
    canRetryElevenLabs: false,
  });

  const [latencyMetrics, setLatencyMetrics] = useState<{
    firstResponseMs: number | null;
    firstAudioMs: number | null;
    interruptMs: number | null;
  }>({ firstResponseMs: null, firstAudioMs: null, interruptMs: null });

  const [voices, setVoices] = useState<ElevenLabsVoiceDTO[]>(CURATED_ELEVENLABS_VOICES);
  const [mics, setMics] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const playbackRef = useRef<LivePlaybackQueue | null>(null);
  const micEngineRef = useRef<LiveMicVadEngine | null>(null);
  const sessionIdRef = useRef<number | null>(null);
  const turnCounterRef = useRef<number>(1);
  const connStateRef = useRef<LiveVoiceConnectionState>('idle');
  const pausedRef = useRef(false);

  useEffect(() => {
    connStateRef.current = connState;
  }, [connState]);

  useEffect(() => {
    void listMicrophoneDevices().then(setMics);
  }, []);

  useEffect(() => {
    if (!settings?.hasElevenLabsApiKey) {
      setVoices(CURATED_ELEVENLABS_VOICES);
      return;
    }
    void lifeosApi.listElevenLabsVoices().then((res) => {
      if (res.ok && res.data && res.data.length > 0) setVoices(res.data);
    });
  }, [settings?.hasElevenLabsApiKey]);

  const activeSession: LiveVoiceSessionDTO | null = useMemo(() => {
    if (activeSessionId !== null) {
      return sessions.find((s) => s.id === activeSessionId) ?? null;
    }
    if (selectedHistoryId !== null) {
      return sessions.find((s) => s.id === selectedHistoryId) ?? null;
    }
    return sessions[0] ?? null;
  }, [sessions, activeSessionId, selectedHistoryId]);

  const activeVoiceLabel = useMemo(() => {
    const found = voices.find((v) => v.voiceId === settings?.elevenLabsVoiceId);
    if (found) return found.name;
    return settings?.elevenLabsVoiceId ? `Voice (${settings.elevenLabsVoiceId.slice(0, 8)})` : 'Rachel';
  }, [voices, settings?.elevenLabsVoiceId]);

  // Configure voice settings whenever settings change
  useEffect(() => {
    playbackRef.current?.configureVoice({
      windowsVoiceName: settings?.windowsVoiceName,
      elevenVoiceId: settings?.elevenLabsVoiceId,
      voiceSpeed: settings?.voiceSpeed,
    });
    micEngineRef.current?.setSensitivity(settings?.vadSensitivity ?? 0.5);
  }, [
    settings?.windowsVoiceName,
    settings?.elevenLabsVoiceId,
    settings?.voiceSpeed,
    settings?.vadSensitivity,
  ]);

  // Poll speaker level gently only when actively speaking for orb animation
  useEffect(() => {
    if (connState !== 'speaking') {
      setSpeakerLevel(0);
      return;
    }
    const id = window.setInterval(() => {
      const lvl = playbackRef.current?.getOutputLevel() ?? 0;
      setSpeakerLevel(lvl);
    }, 45);
    return () => window.clearInterval(id);
  }, [connState]);

  const beginNextTurnId = useCallback((): number => {
    turnCounterRef.current += 1;
    return turnCounterRef.current;
  }, []);

  const interruptAiImmediately = useCallback(
    (reasonState: LiveVoiceConnectionState = 'interrupted') => {
      const nextTurn = beginNextTurnId();
      const interruptMs = playbackRef.current?.interrupt(nextTurn) ?? 0;
      micEngineRef.current?.setAiSpeaking(false);
      void lifeosApi.cancelLiveVoiceTurn();
      setLatencyMetrics((prev) => ({ ...prev, interruptMs }));
      setConnState(reasonState);
    },
    [beginNextTurnId]
  );

  // Initialize Audio Playback Queue & IPC Stream Listeners
  useEffect(() => {
    const playback = new LivePlaybackQueue({
      onSpeakingStart: () => {
        micEngineRef.current?.setAiSpeaking(true);
        setConnState('speaking');
      },
      onDrain: () => {
        micEngineRef.current?.setAiSpeaking(false);
        setSpeakerLevel(0);
        if (sessionIdRef.current !== null && !pausedRef.current) {
          setConnState('listening');
        }
      },
    });
    playback.configureVoice({
      windowsVoiceName: settings?.windowsVoiceName,
      elevenVoiceId: settings?.elevenLabsVoiceId,
      voiceSpeed: settings?.voiceSpeed,
    });
    playbackRef.current = playback;

    const unsubDelta = lifeosApi.onLiveVoiceTextDelta((ev) => {
      if (ev.sessionId !== sessionIdRef.current) return;
      if (ev.turnId !== playbackRef.current?.getActiveTurnId()) return;
      if (ev.userTranscript) setStreamingUserText(ev.userTranscript);
      setStreamingAssistantText(ev.fullText);
      setLatencyMetrics((prev) => ({ ...prev, firstResponseMs: ev.firstResponseMs }));
    });

    const unsubAudio = lifeosApi.onLiveVoiceAudioChunk((ev) => {
      if (ev.sessionId !== sessionIdRef.current) return;
      if (ev.turnId !== playbackRef.current?.getActiveTurnId()) return;
      if (ev.firstAudioMs) {
        setLatencyMetrics((prev) => ({ ...prev, firstAudioMs: ev.firstAudioMs ?? prev.firstAudioMs }));
      }
      playbackRef.current?.enqueueAudioBase64(ev.turnId, ev.audioBase64, ev.isLast);
    });

    const unsubWin = lifeosApi.onLiveVoiceSpeakWindows((ev) => {
      if (ev.sessionId !== sessionIdRef.current) return;
      if (ev.turnId !== playbackRef.current?.getActiveTurnId()) return;
      if (ev.firstAudioMs) {
        setLatencyMetrics((prev) => ({ ...prev, firstAudioMs: ev.firstAudioMs ?? prev.firstAudioMs }));
      }
      playbackRef.current?.enqueueWindowsSpeech(ev.turnId, ev.text, ev.isLast);
    });

    const unsubStatus = lifeosApi.onLiveVoiceStatus((ev) => {
      if (ev.sessionId !== sessionIdRef.current) return;
      setVoiceEngineStatus({
        engine: ev.engine,
        fallbackActive: Boolean(ev.fallbackActive),
        canRetryElevenLabs: Boolean(ev.canRetryElevenLabs),
        message: ev.message,
      });
      if (ev.state === 'error' && ev.message) {
        setErrorBanner(ev.message);
      }
      if (
        ev.state === 'processing' ||
        ev.state === 'generating_speech' ||
        ev.state === 'speaking' ||
        ev.state === 'error'
      ) {
        setConnState(ev.state);
      }
    });

    const unsubPending = lifeosApi.onLiveVoicePendingAction((ev) => {
      setPendingAction(ev);
    });

    const unsubComplete = lifeosApi.onLiveVoiceComplete((ev) => {
      if (ev.sessionId !== sessionIdRef.current) return;
      syncLiveVoiceSession(ev.session);
      setStreamingUserText('');
      setStreamingAssistantText('');
      setLatencyMetrics((prev) => ({
        ...prev,
        firstResponseMs: ev.firstResponseMs ?? prev.firstResponseMs,
        firstAudioMs: ev.firstAudioMs ?? prev.firstAudioMs,
      }));
      if (ev.mutatedWorkspace) {
        void reload();
      }
    });

    const onOffline = () => {
      if (sessionIdRef.current !== null) {
        setConnState('reconnecting');
        setErrorBanner('Internet connection lost. Waiting to reconnect...');
      }
    };
    const onOnline = () => {
      if (sessionIdRef.current !== null && !pausedRef.current) {
        setErrorBanner(null);
        setConnState('listening');
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      unsubDelta();
      unsubAudio();
      unsubWin();
      unsubStatus();
      unsubPending();
      unsubComplete();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      micEngineRef.current?.stop();
      playbackRef.current?.dispose();
      void lifeosApi.cancelLiveVoiceTurn();
    };
  }, []);

  const submitVoiceTurn = useCallback(
    async (audioBlob: Blob) => {
      const sid = sessionIdRef.current;
      if (sid === null || pausedRef.current) return;
      if (!navigator.onLine) {
        setConnState('reconnecting');
        setErrorBanner('Offline — waiting for internet connection before sending turn.');
        return;
      }

      const turnId = beginNextTurnId();
      playbackRef.current?.startTurn(turnId);
      micEngineRef.current?.setAiSpeaking(false);
      setErrorBanner(null);
      setStreamingUserText('Listening & transcribing...');
      setStreamingAssistantText('');
      setConnState('processing');

      try {
        const audioBase64 = await blobToBase64(audioBlob);
        const res = await lifeosApi.sendLiveVoiceAudioTurn({
          sessionId: sid,
          turnId,
          audioBase64,
          mimeType: (audioBlob.type as 'audio/webm') || 'audio/webm',
        });
        if (!res.ok) {
          setErrorBanner(res.error ?? 'Voice request failed.');
          setConnState('error');
        }
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Audio turn failed.');
        setConnState('error');
      }
    },
    [beginNextTurnId]
  );

  const handleStartConversation = async () => {
    if (connState !== 'idle' && connState !== 'disconnected' && connState !== 'error') {
      return;
    }
    setErrorBanner(null);
    setPendingAction(null);
    setConnState('connecting');

    try {
      const session = await startLiveVoiceSession('Live Voice Conversation');
      sessionIdRef.current = session.id;
      setActiveSessionId(session.id);
      setSelectedHistoryId(session.id);
      pausedRef.current = false;
      setMicMuted(false);

      const engine = new LiveMicVadEngine({
        onLevel: (lvl, active) => {
          setMicLevel(lvl);
          setSpeechDetected(active);
        },
        onSpeechStart: (whileAiSpeaking) => {
          if (whileAiSpeaking) {
            interruptAiImmediately('interrupted');
          }
        },
        onUtteranceComplete: (blob) => {
          void submitVoiceTurn(blob);
        },
        onMicDisconnect: (reason) => {
          setErrorBanner(`${reason} You can continue via text input or reconnect your mic.`);
          setConnState('error');
        },
      });
      micEngineRef.current = engine;
      await engine.start(settings?.preferredMicDeviceId, settings?.vadSensitivity ?? 0.5);

      const freshTurn = beginNextTurnId();
      playbackRef.current?.startTurn(freshTurn);
      setConnState('listening');
    } catch (err) {
      sessionIdRef.current = null;
      setActiveSessionId(null);
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Could not access microphone. Check Windows microphone permissions.'
      );
      setConnState('error');
    }
  };

  const handlePauseResume = async () => {
    const sid = sessionIdRef.current;
    if (sid === null) return;
    if (!pausedRef.current) {
      pausedRef.current = true;
      interruptAiImmediately('paused');
      micEngineRef.current?.setPaused(true);
      await pauseLiveVoiceSession(sid);
      setConnState('paused');
    } else {
      pausedRef.current = false;
      micEngineRef.current?.setPaused(false);
      await resumeLiveVoiceSession(sid);
      setConnState('listening');
    }
  };

  const handleToggleMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    micEngineRef.current?.setMuted(next);
    if (next) {
      setMicLevel(0);
      setSpeechDetected(false);
    }
  };

  const handleEndConversation = async () => {
    const sid = sessionIdRef.current;
    interruptAiImmediately('disconnected');
    micEngineRef.current?.stop();
    micEngineRef.current = null;
    pausedRef.current = false;
    sessionIdRef.current = null;
    setActiveSessionId(null);
    setStreamingUserText('');
    setStreamingAssistantText('');
    setPendingAction(null);
    setMicLevel(0);
    setSpeechDetected(false);
    setConnState('disconnected');

    if (sid !== null) {
      await endLiveVoiceSession(sid);
      setSelectedHistoryId(sid);
    }
  };

  const handleSendTextFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = textInput.trim();
    if (!text) return;
    setTextInput('');
    setErrorBanner(null);

    let sid = sessionIdRef.current;
    if (sid === null) {
      const session = await startLiveVoiceSession(text.slice(0, 48));
      sid = session.id;
      sessionIdRef.current = sid;
      setActiveSessionId(sid);
      setSelectedHistoryId(sid);
    }

    const turnId = beginNextTurnId();
    playbackRef.current?.startTurn(turnId);
    micEngineRef.current?.setAiSpeaking(false);
    setStreamingUserText(text);
    setStreamingAssistantText('');
    setConnState('processing');

    const res = await lifeosApi.sendLiveVoiceTextTurn({ sessionId: sid, turnId, text });
    if (!res.ok) {
      setErrorBanner(res.error ?? 'Text turn failed.');
      setConnState('error');
    }
  };

  const handleConfirmPending = async (approved: boolean) => {
    if (!pendingAction) return;
    const sid = sessionIdRef.current ?? activeSession?.id;
    if (!sid) return;
    const res = await lifeosApi.confirmLiveVoiceAction(sid, pendingAction.turnId, approved);
    setPendingAction(null);
    if (res.ok && res.data) {
      syncLiveVoiceSession(res.data);
      if (approved) void reload();
    }
  };

  const handleRetryElevenLabs = async () => {
    const res = await lifeosApi.retryElevenLabsVoice();
    if (res.ok) {
      await updateSettings({ elevenLabsEnabled: true, preferredVoiceEngine: 'elevenlabs' });
      setVoiceEngineStatus({
        engine: 'elevenlabs',
        fallbackActive: false,
        canRetryElevenLabs: false,
        message: 'ElevenLabs reconnected.',
      });
      setErrorBanner(null);
    } else {
      setErrorBanner(res.error ?? 'ElevenLabs is still unavailable.');
    }
  };

  const isSessionLive = activeSessionId !== null;
  const orbEnergy =
    connState === 'speaking'
      ? Math.max(0.25, speakerLevel)
      : speechDetected
      ? Math.max(0.3, micLevel)
      : connState === 'listening'
      ? Math.max(0.08, micLevel * 0.65)
      : 0;

  return (
    <DesktopShell
      title="LifeOS Live Voice"
      subtitle="Real-time human-like conversational assistant · Hands-free barge-in"
      headerRight={
        <div className="flex items-center gap-2.5">
          <span
            className={`px-3 py-1 rounded-full bg-surface-card border font-label text-label-sm transition-colors ${STATE_ACCENT[connState]}`}
          >
            {STATE_LABELS[connState]}
          </span>
          <select
            aria-label="Live Voice Persona"
            value={
              voices.some((v) => v.voiceId === settings?.elevenLabsVoiceId)
                ? settings?.elevenLabsVoiceId
                : CURATED_ELEVENLABS_VOICES[0].voiceId
            }
            onChange={(e) => void updateSettings({ elevenLabsVoiceId: e.target.value })}
            className="rounded-full bg-surface-card border border-outline-purple px-3 py-1.5 font-label text-label-sm text-on-surface focus:border-primary-bright focus:outline-none"
          >
            {voices.map((v) => (
              <option key={v.voiceId} value={v.voiceId}>
                {v.name}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={() => setShowHistoryDrawer((v) => !v)}>
            History ({sessions.length})
          </Button>
          <Button variant="secondary" onClick={() => setRoute('profile')}>
            Voice Settings
          </Button>
        </div>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Main Live Voice Stage */}
        <section
          className={`${
            showHistoryDrawer ? 'col-span-8' : 'col-span-12'
          } flex flex-col gap-5`}
        >
          {/* Voice Engine & Telemetry Strip */}
          <div className="rounded-lg bg-surface-card border border-outline px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-2 font-label text-label-sm text-on-surface">
                <span
                  className={`w-2 h-2 rounded-full ${
                    voiceEngineStatus.engine === 'elevenlabs'
                      ? 'bg-success shadow-[0_0_8px_#34D399]'
                      : voiceEngineStatus.engine === 'error'
                      ? 'bg-error'
                      : 'bg-warning'
                  }`}
                />
                {voiceEngineStatus.engine === 'elevenlabs'
                  ? 'Primary Voice: ElevenLabs Streaming'
                  : voiceEngineStatus.fallbackActive
                  ? 'Fallback Active: Windows System Voice'
                  : 'Windows System Voice'}
              </span>
              <span className="text-on-surface-muted font-mono text-mono-sm">
                · {activeVoiceLabel}
              </span>
              {(voiceEngineStatus.fallbackActive || voiceEngineStatus.canRetryElevenLabs) && (
                <button
                  type="button"
                  onClick={() => void handleRetryElevenLabs()}
                  className="px-2.5 py-0.5 rounded-full bg-primary-container border border-outline-purple font-label text-label-sm text-on-primary-container hover:bg-primary transition-colors"
                >
                  Retry ElevenLabs
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 font-mono text-mono-sm text-on-surface-muted tabular-nums">
              {latencyMetrics.firstResponseMs !== null && (
                <span>AI first token: {latencyMetrics.firstResponseMs}ms</span>
              )}
              {latencyMetrics.firstAudioMs !== null && (
                <span>First speech: {latencyMetrics.firstAudioMs}ms</span>
              )}
              {latencyMetrics.interruptMs !== null && (
                <span>Barge-in stop: {latencyMetrics.interruptMs}ms</span>
              )}
              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="font-label text-label-sm text-primary-bright hover:underline"
              >
                {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
              </button>
            </div>
          </div>

          {errorBanner && (
            <div className="rounded-md bg-surface-card border border-error/50 px-4 py-3 flex items-center justify-between gap-4 text-body-sm text-error">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="font-label text-label-sm underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Immersive Voice Orb Stage */}
          <div className="rounded-xl bg-gradient-to-b from-surface-card via-surface-card to-primary-container/35 border border-outline-purple p-8 shadow-[0_0_40px_rgba(115,46,228,0.16)] flex flex-col items-center justify-center gap-6 min-h-[340px] relative overflow-hidden">
            {/* Ambient Pulse Rings */}
            <div className="relative flex items-center justify-center w-52 h-52">
              <div
                style={{
                  transform: `scale(${1 + orbEnergy * 0.45})`,
                  opacity: isSessionLive ? 0.28 + orbEnergy * 0.45 : 0.12,
                }}
                className="absolute inset-0 rounded-full border border-primary-bright/50 bg-primary/10 transition-transform duration-75"
              />
              <div
                style={{
                  transform: `scale(${0.82 + orbEnergy * 0.3})`,
                  opacity: isSessionLive ? 0.4 + orbEnergy * 0.5 : 0.2,
                }}
                className="absolute inset-4 rounded-full border border-secondary/60 bg-primary/20 transition-transform duration-75"
              />
              <button
                type="button"
                onClick={() =>
                  isSessionLive
                    ? interruptAiImmediately('listening')
                    : void handleStartConversation()
                }
                aria-label={isSessionLive ? 'Voice Orb (click to interrupt)' : 'Start Live Voice'}
                style={{
                  transform: `scale(${1 + orbEnergy * 0.14})`,
                }}
                className={`relative w-28 h-28 rounded-full flex flex-col items-center justify-center gap-1 border-2 transition-all duration-150 ${
                  connState === 'speaking'
                    ? 'bg-primary border-primary-bright text-on-primary shadow-[0_0_48px_rgba(157,92,255,0.8)]'
                    : connState === 'listening'
                    ? 'bg-primary-container border-primary-bright text-on-surface shadow-[0_0_36px_rgba(115,46,228,0.55)]'
                    : 'bg-surface-elevated border-outline-purple text-on-surface hover:border-primary-bright'
                }`}
              >
                <AppIcon
                  name={
                    connState === 'speaking'
                      ? 'volume_up'
                      : connState === 'processing' || connState === 'connecting' || connState === 'generating_speech'
                      ? 'spinner'
                      : 'mic'
                  }
                  size={28}
                  className={connState === 'speaking' ? 'text-on-primary' : 'text-primary-bright'}
                />
                <span className="font-label text-label-sm">
                  {!isSessionLive
                    ? 'Start'
                    : connState === 'speaking'
                    ? 'Interrupt'
                    : STATE_LABELS[connState]}
                </span>
              </button>
            </div>

            <div className="text-center max-w-lg flex flex-col gap-1">
              <p className="font-body text-body-md text-on-surface">
                {!isSessionLive
                  ? 'Start a hands-free conversation. Talk naturally — interrupt anytime.'
                  : connState === 'speaking'
                  ? 'AI is speaking. Start talking anytime to interrupt naturally.'
                  : micMuted
                  ? 'Microphone is muted.'
                  : connState === 'paused'
                  ? 'Conversation paused.'
                  : speechDetected
                  ? 'Hearing you...'
                  : 'Listening — speak whenever you are ready.'}
              </p>
              {voiceEngineStatus.message && (
                <p className="font-body text-body-sm text-on-surface-muted">
                  {voiceEngineStatus.message}
                </p>
              )}
            </div>

            {/* Session Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!isSessionLive ? (
                <Button
                  variant="primary"
                  onClick={() => void handleStartConversation()}
                  disabled={connState === 'connecting'}
                >
                  <AppIcon name="mic" size={18} />
                  <span>
                    {connState === 'connecting' ? 'Connecting...' : 'Start Voice Conversation'}
                  </span>
                </Button>
              ) : (
                <>
                  <Button variant="with-icon" onClick={handleToggleMute}>
                    <AppIcon
                      name={micMuted ? 'volume_off' : 'mic'}
                      size={16}
                      className={micMuted ? 'text-error' : 'text-primary-bright'}
                    />
                    <span>{micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                  </Button>
                  <Button variant="secondary" onClick={() => void handlePauseResume()}>
                    <AppIcon
                      name={connState === 'paused' ? 'play_arrow' : 'pause'}
                      size={15}
                    />
                    <span>{connState === 'paused' ? 'Resume' : 'Pause'}</span>
                  </Button>
                  {connState === 'speaking' && (
                    <Button
                      variant="secondary"
                      onClick={() => interruptAiImmediately('listening')}
                    >
                      <AppIcon name="stop" size={14} />
                      <span>Stop Speaking</span>
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => void handleEndConversation()}
                    className="hover:!border-error hover:!text-error"
                  >
                    <AppIcon name="close" size={15} />
                    <span>End Conversation</span>
                  </Button>
                </>
              )}
            </div>

            {/* Inline Quick Sensitivity Control */}
            <div className="flex items-center gap-3 text-label-sm text-on-surface-muted pt-1">
              <span>Mic Sensitivity</span>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={settings?.vadSensitivity ?? 0.5}
                onChange={(e) =>
                  void updateSettings({ vadSensitivity: parseFloat(e.target.value) })
                }
                aria-label="Voice Activity Detection Sensitivity"
                className="w-32 accent-primary"
              />
              <span className="font-mono tabular-nums">
                {Math.round((settings?.vadSensitivity ?? 0.5) * 100)}%
              </span>
              {mics.length > 0 && (
                <select
                  aria-label="Active Microphone"
                  value={settings?.preferredMicDeviceId ?? ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    void updateSettings({ preferredMicDeviceId: nextId });
                    if (isSessionLive && micEngineRef.current) {
                      void micEngineRef.current.start(nextId, settings?.vadSensitivity ?? 0.5);
                    }
                  }}
                  className="max-w-[180px] rounded-full bg-surface border border-outline px-2.5 py-0.5 text-label-sm text-on-surface-muted focus:outline-none"
                >
                  <option value="">Default Mic</option>
                  {mics.map((m) => (
                    <option key={m.deviceId} value={m.deviceId}>
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Consequential Action Confirmation Banner */}
          {pendingAction && (
            <div className="rounded-lg bg-surface-card border border-warning/60 p-4 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-warning">
                  Confirmation Required
                </span>
                <span className="font-body text-body-md text-on-surface">
                  {pendingAction.summary}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="primary" onClick={() => void handleConfirmPending(true)}>
                  Confirm
                </Button>
                <Button variant="secondary" onClick={() => void handleConfirmPending(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Optional Live Transcript */}
          {showTranscript && (
            <div className="rounded-lg bg-surface-card border border-outline p-5 flex flex-col gap-3 max-h-[280px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">
                  Live Conversation Transcript
                </span>
                {settings?.liveVoiceRetentionDays === 0 && (
                  <span className="font-mono text-mono-sm text-on-surface-muted">
                    Ephemeral privacy mode (not saved after end)
                  </span>
                )}
              </div>

              {activeSession?.turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-md px-4 py-2.5 text-body-sm ${
                      turn.role === 'user'
                        ? 'bg-surface-elevated border border-outline text-on-surface'
                        : 'bg-surface border border-outline-purple/60 text-on-surface-subtle'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{turn.content}</p>
                  </div>
                </div>
              ))}

              {streamingUserText && (
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-md px-4 py-2.5 text-body-sm bg-surface-elevated border border-outline text-on-surface">
                    {streamingUserText}
                  </div>
                </div>
              )}

              {streamingAssistantText && (
                <div className="flex justify-start">
                  <div className="max-w-[82%] rounded-md px-4 py-2.5 text-body-sm bg-surface border border-primary-bright/70 text-on-surface">
                    {streamingAssistantText}
                  </div>
                </div>
              )}

              {(!activeSession || activeSession.turns.length === 0) &&
                !streamingUserText &&
                !streamingAssistantText && (
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Transcript turns will stream here in real time while you talk.
                  </p>
                )}
            </div>
          )}

          {/* Text Input Alternative */}
          <form
            onSubmit={(e) => void handleSendTextFallback(e)}
            className="rounded-lg bg-surface-card border border-outline px-4 py-2.5 flex items-center gap-3"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Or type a message cleanly in this live session..."
              className="flex-1 bg-transparent border-0 text-body-md text-on-surface placeholder:text-on-surface-muted focus:ring-0 focus:outline-none"
            />
            <Button variant="primary" type="submit" disabled={!textInput.trim()} className="!py-1.5">
              Send
            </Button>
          </form>
        </section>

        {/* Session History Drawer */}
        {showHistoryDrawer && (
          <aside className="col-span-4 rounded-lg bg-surface-card border border-outline p-5 flex flex-col gap-3 max-h-[680px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Past Live Sessions
              </h2>
              <button
                type="button"
                onClick={() => setShowHistoryDrawer(false)}
                className="font-label text-label-sm text-on-surface-muted hover:text-on-surface"
              >
                Close
              </button>
            </div>
            {sessions.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-muted">
                No previous live voice sessions yet.
              </p>
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className={`rounded-md border p-3 flex flex-col gap-1.5 ${
                    activeSession?.id === s.id
                      ? 'bg-surface-elevated border-outline-purple'
                      : 'bg-surface border-outline'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedHistoryId(s.id)}
                      className="text-left font-label text-label-md text-on-surface truncate flex-1 hover:text-primary-bright"
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete session"
                      onClick={() => void deleteLiveVoiceSession(s.id)}
                      className="text-on-surface-muted hover:text-error"
                    >
                      <AppIcon name="trash" size={14} />
                    </button>
                  </div>
                  {s.summary && (
                    <p className="font-body text-body-sm text-on-surface-muted line-clamp-2">
                      {s.summary}
                    </p>
                  )}
                  <span className="font-mono text-mono-sm text-on-surface-muted">
                    {s.turns.length} turns · {s.status}
                  </span>
                </div>
              ))
            )}
          </aside>
        )}
      </main>
    </DesktopShell>
  );
};
