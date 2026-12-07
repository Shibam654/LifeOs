import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AiConversationDTO, ElevenLabsVoiceDTO } from '../../shared/types';
import { AppIcon } from '../components/AppIcon';
import { Button } from '../components/Button';
import { useLifeOS } from '../hooks/useLifeOSStore';
import { DesktopShell } from '../layouts/DesktopShell';
import { lifeosApi } from '../services/api';
import {
  blobToBase64,
  CURATED_ELEVENLABS_VOICES,
  getWindowsVoices,
  speakText,
  stopSpeaking,
} from '../services/voicePlayback';

type ContextMod = 'planner' | 'projects' | 'student-center' | 'notes';

const CONTEXT_OPTIONS: Array<{ id: ContextMod; label: string }> = [
  { id: 'planner', label: 'Planner · Today' },
  { id: 'projects', label: 'Projects & Tasks' },
  { id: 'student-center', label: 'Student Center' },
  { id: 'notes', label: 'Notes' },
];

export const AiAssistantPage: React.FC = () => {
  const {
    data,
    setRoute,
    createConversation,
    updateConversationContext,
    deleteConversation,
    sendAiMessage,
    sendVoiceMessage,
    applyAiProposal,
    discardAiProposal,
    addAiMemory,
    deleteAiMemory,
    learnFromPastChats,
    updateSettings,
  } = useLifeOS();

  const conversations = data?.conversations ?? [];
  const memories = data?.aiMemories ?? [];
  const [selectedConvId, setSelectedConvId] = useState<number | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);
  const [voices, setVoices] = useState<ElevenLabsVoiceDTO[]>(CURATED_ELEVENLABS_VOICES);
  const [winVoices, setWinVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [memoryInput, setMemoryInput] = useState('');
  const [learningHistory, setLearningHistory] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const activeConversation =
    conversations.find((c) => c.id === selectedConvId) ?? conversations[0] ?? null;

  const activeContextModules: ContextMod[] = activeConversation?.contextModules ?? [
    'planner',
    'projects',
    'student-center',
  ];

  const settings = data?.settings;
  const tasks = data?.tasks ?? [];
  const activeCount = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);

  useEffect(() => {
    void getWindowsVoices().then((loaded) => setWinVoices(loaded));
    return () => {
      stopSpeaking();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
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

  const speakMessage = async (
    messageId: number,
    text: string,
    overrideVoiceId?: string,
    overrideWinVoice?: string
  ) => {
    if (speakingMessageId === messageId && !overrideVoiceId && !overrideWinVoice) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }

    const result = await speakText({
      text,
      useElevenLabs: Boolean(settings?.hasElevenLabsApiKey),
      voiceIdOverride: overrideVoiceId ?? settings?.elevenLabsVoiceId,
      windowsVoiceName: overrideWinVoice ?? settings?.windowsVoiceName,
      onStart: () => setSpeakingMessageId(messageId),
      onEnd: () => setSpeakingMessageId((curr) => (curr === messageId ? null : curr)),
    });

    if (result.error) {
      setErrorMsg(`ElevenLabs fallback to Windows voice: ${result.error}`);
    }
  };

  const maybeNotifyAndSpeakLatest = (conv?: AiConversationDTO) => {
    if (!conv) return;
    const last = [...conv.messages].reverse().find((m) => m.role === 'assistant');
    if (!last) return;
    if (last.proposal?.executedSummary && last.proposal.executedSummary.length > 0) {
      setAppliedToast(last.proposal.executedSummary.join(' · '));
      window.setTimeout(() => setAppliedToast(null), 6000);
    }
    if (settings?.voiceAutoSpeak ?? true) {
      void speakMessage(last.id, last.content);
    }
  };

  const handleVoicePersonaChange = async (nextVoiceId: string) => {
    await updateSettings({ elevenLabsVoiceId: nextVoiceId });
    setErrorMsg(null);
  };

  const handleWindowsVoiceChange = async (nextWinVoice: string) => {
    await updateSettings({ windowsVoiceName: nextWinVoice });
    setErrorMsg(null);
  };

  const handleNewThread = async () => {
    stopSpeaking();
    setSpeakingMessageId(null);
    const created = await createConversation('New Planning Thread');
    setSelectedConvId(created.id);
    setErrorMsg(null);
  };

  const handleSendPrompt = async (textToSend?: string) => {
    const text = (textToSend ?? promptInput).trim();
    if (!text || sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      let convId = activeConversation?.id;
      if (!convId) {
        const created = await createConversation(text.slice(0, 48));
        convId = created.id;
        setSelectedConvId(created.id);
      }
      if (!textToSend) setPromptInput('');
      const res = await sendAiMessage({
        conversationId: convId,
        prompt: text,
        contextModules: activeContextModules,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Failed to get response from Gemini.');
      } else {
        maybeNotifyAndSpeakLatest(res.conversation);
      }
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecording = async () => {
    if (sending || recording) return;
    setErrorMsg(null);
    stopSpeaking();
    setSpeakingMessageId(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setRecording(false);

        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (blob.size < 256) return;

        setSending(true);
        try {
          let convId = activeConversation?.id;
          if (!convId) {
            const created = await createConversation('Voice Planning Thread');
            convId = created.id;
            setSelectedConvId(created.id);
          }
          const audioBase64 = await blobToBase64(blob);
          const res = await sendVoiceMessage({
            conversationId: convId,
            audioBase64,
            mimeType,
            contextModules: activeContextModules,
          });
          if (!res.ok) {
            setErrorMsg(res.error ?? 'Failed to process voice prompt.');
          } else {
            maybeNotifyAndSpeakLatest(res.conversation);
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Voice processing failed.');
        } finally {
          setSending(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg('Microphone permission denied or no microphone detected on this device.');
      setRecording(false);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const toggleAutoSpeak = async () => {
    const next = !(settings?.voiceAutoSpeak ?? true);
    if (!next) {
      stopSpeaking();
      setSpeakingMessageId(null);
    }
    await updateSettings({ voiceAutoSpeak: next });
  };

  const toggleContextModule = async (mod: ContextMod) => {
    if (!activeConversation) return;
    const exists = activeContextModules.includes(mod);
    const next = exists
      ? activeContextModules.filter((m) => m !== mod)
      : [...activeContextModules, mod];
    await updateConversationContext(activeConversation.id, next);
  };

  const handleApplyProposal = async (messageId: number) => {
    const res = await applyAiProposal(messageId);
    if (res.ok) {
      setAppliedToast('Schedule update applied to Planner.');
      window.setTimeout(() => setAppliedToast(null), 4000);
    } else {
      setErrorMsg(res.error ?? 'Could not apply schedule update.');
    }
  };

  return (
    <DesktopShell
      title="AI Assistant"
      subtitle="Connected to your Planner, Projects, and Student Center"
      headerRight={
        <div className="flex items-center gap-2.5">
          <Button
            variant="with-icon"
            onClick={toggleAutoSpeak}
            title={
              settings?.hasElevenLabsApiKey
                ? 'Using ElevenLabs Talking AI'
                : 'Using Windows Voice (add ElevenLabs key in Profile for studio voice)'
            }
          >
            <AppIcon
              name={settings?.voiceAutoSpeak ?? true ? 'volume_up' : 'volume_off'}
              size={18}
              className={
                settings?.voiceAutoSpeak ?? true ? 'text-primary-bright' : 'text-on-surface-muted'
              }
            />
            <span className="font-label text-label-lg">
              {settings?.voiceAutoSpeak ?? true ? 'Voice On' : 'Voice Off'}
            </span>
          </Button>
          <Button variant="with-icon" onClick={handleNewThread}>
            <AppIcon name="add_comment" size={18} className="text-primary-bright" />
            <span className="font-label text-label-lg">New Thread</span>
          </Button>
        </div>
      }
    >
      <main className="flex-1 px-8 pb-8 grid grid-cols-12 gap-6 items-start animate-surface-enter">
        {/* Conversation Workspace */}
        <div className="col-span-8 flex flex-col gap-5">
          {/* AI Brief Card */}
          <article className="rounded-lg bg-gradient-to-r from-surface-card via-surface-card to-primary-container border border-outline-purple p-6 shadow-[0_0_28px_rgba(115,46,228,0.2)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AppIcon name="auto_awesome" size={18} className="text-primary-bright" />
                <span className="font-label text-label-md text-primary-bright">
                  LifeOS Intelligence
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-elevated border border-outline font-mono text-label-sm text-on-surface-muted">
                  {settings?.hasElevenLabsApiKey ? 'ElevenLabs Voice' : 'Windows Voice'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Assistant Voice Persona"
                  value={
                    voices.some((v) => v.voiceId === settings?.elevenLabsVoiceId)
                      ? settings?.elevenLabsVoiceId
                      : CURATED_ELEVENLABS_VOICES[0].voiceId
                  }
                  onChange={(e) => void handleVoicePersonaChange(e.target.value)}
                  className="rounded-full bg-surface-elevated border border-outline-purple px-3 py-1 font-label text-label-sm text-on-surface focus:border-primary-bright focus:outline-none"
                >
                  {voices.map((v) => (
                    <option key={v.voiceId} value={v.voiceId}>
                      Voice: {v.name}
                    </option>
                  ))}
                </select>
                {!settings?.hasElevenLabsApiKey && winVoices.length > 0 && (
                  <select
                    aria-label="Windows System Voice"
                    value={settings?.windowsVoiceName ?? ''}
                    onChange={(e) => void handleWindowsVoiceChange(e.target.value)}
                    className="max-w-[200px] rounded-full bg-surface-elevated border border-outline px-3 py-1 font-label text-label-sm text-on-surface-muted focus:border-primary-bright focus:outline-none"
                  >
                    <option value="">Windows Auto (Match Persona)</option>
                    {winVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                )}
                {!settings?.hasGeminiApiKey && (
                  <button
                    type="button"
                    onClick={() => setRoute('profile')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated border border-outline-purple font-label text-label-sm text-primary-bright hover:bg-primary hover:text-on-primary transition-colors"
                  >
                    <AppIcon name="key" size={13} />
                    <span>Add Gemini API Key</span>
                  </button>
                )}
              </div>
            </div>
            <p className="font-body text-body-lg text-on-surface max-w-prose text-pretty">
              Good day, {(settings?.displayName ?? 'Christian').split(' ')[0]}. You currently have{' '}
              {activeCount} active tasks in your queue. Speak with the microphone or ask LifeOS to
              block focus time, summarize notes, or rebalance your schedule.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  void handleSendPrompt(
                    'Block a 90-minute Deep Work session from 09:30 to 11:00 on my Planner today.'
                  )
                }
                className="px-3.5 py-1.5 rounded-full bg-surface-elevated border border-outline-purple text-label-md font-label text-on-surface hover:bg-primary hover:text-on-primary transition-colors duration-state-change"
              >
                Block 09:30 - 11:00 on Planner
              </button>
              <button
                type="button"
                onClick={() => void handleSendPrompt("Summarize today's tasks and priorities.")}
                className="px-3.5 py-1.5 rounded-full bg-surface-elevated border border-outline text-label-md font-label text-on-surface-muted hover:text-on-surface transition-colors duration-state-change"
              >
                Summarize today&apos;s tasks
              </button>
            </div>
          </article>

          {appliedToast && (
            <div className="rounded-md bg-surface-card border border-success/50 px-4 py-3 flex items-center justify-between text-body-sm text-success">
              <span>{appliedToast}</span>
              <button
                type="button"
                onClick={() => setRoute('planner')}
                className="font-label text-label-md underline"
              >
                Open Planner
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-md bg-surface-card border border-error/50 px-4 py-3 flex items-center justify-between gap-4 text-body-sm text-error">
              <div className="flex items-center gap-2">
                <AppIcon name="alert" size={16} />
                <span>{errorMsg}</span>
              </div>
              {!settings?.hasGeminiApiKey && (
                <button
                  type="button"
                  onClick={() => setRoute('profile')}
                  className="font-label text-label-md text-primary-bright underline shrink-0"
                >
                  Open Settings
                </button>
              )}
            </div>
          )}

          {/* Conversation Messages */}
          {activeConversation?.messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-lg rounded-lg bg-surface-elevated border border-outline px-5 py-3.5">
                    <p className="font-body text-body-md text-on-surface whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  </div>
                </div>
              );
            }

            const isSpeaking = speakingMessageId === msg.id;
            return (
              <article
                key={msg.id}
                className="rounded-lg bg-surface-card border border-outline p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-label text-label-md text-primary-bright">
                    {msg.proposal?.label ?? 'LifeOS Assistant'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void speakMessage(msg.id, msg.content)}
                      aria-label={isSpeaking ? 'Stop speaking' : 'Speak response'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-label-sm font-label transition-colors ${
                        isSpeaking
                          ? 'bg-primary text-on-primary border-primary-bright shadow-[0_0_14px_rgba(115,46,228,0.45)]'
                          : 'bg-surface-elevated border-outline text-on-surface-muted hover:text-on-surface hover:border-outline-purple'
                      }`}
                    >
                      <AppIcon name={isSpeaking ? 'stop' : 'volume_up'} size={13} />
                      <span>{isSpeaking ? 'Stop' : 'Speak'}</span>
                    </button>
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <p className="font-body text-body-md text-on-surface-muted text-pretty whitespace-pre-wrap">
                  {msg.content}
                </p>

                {msg.proposal?.executedSummary && msg.proposal.executedSummary.length > 0 ? (
                  <div className="rounded-md bg-surface-elevated border border-success/40 px-3.5 py-2.5 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-success">
                      Executed automatically
                    </span>
                    <ul className="flex flex-col gap-0.5 font-body text-body-sm text-on-surface-muted">
                      {msg.proposal.executedSummary.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <>
                    {msg.proposal && msg.proposalStatus === 'pending' && (
                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleApplyProposal(msg.id)}
                          className="px-4 py-2 rounded-full bg-primary text-on-primary font-label text-label-md shadow-[0_0_16px_rgba(115,46,228,0.4)] hover:bg-primary-bright hover:text-on-primary-bright transition-colors duration-state-change"
                        >
                          Apply to Planner
                        </button>
                        <button
                          type="button"
                          onClick={() => void discardAiProposal(msg.id)}
                          className="px-4 py-2 rounded-full bg-surface-elevated border border-outline text-on-surface-muted font-label text-label-md hover:text-on-surface transition-colors duration-state-change"
                        >
                          Discard
                        </button>
                      </div>
                    )}

                    {msg.proposal &&
                      msg.proposalStatus === 'applied' &&
                      !msg.proposal.learnedMemories?.length && (
                        <span className="font-label text-label-sm text-success">
                          Applied automatically
                        </span>
                      )}
                    {msg.proposal && msg.proposalStatus === 'discarded' && (
                      <span className="font-label text-label-sm text-on-surface-muted">
                        Proposal discarded
                      </span>
                    )}
                  </>
                )}

                {msg.proposal?.learnedMemories && msg.proposal.learnedMemories.length > 0 && (
                  <div className="rounded-md bg-surface-elevated border border-outline-purple/70 px-3.5 py-2.5 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-primary-bright">
                      Remembered for future chats
                    </span>
                    <ul className="flex flex-col gap-0.5 font-body text-body-sm text-on-surface-muted">
                      {msg.proposal.learnedMemories.map((fact, idx) => (
                        <li key={idx}>• {fact}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}

          {recording && (
            <div className="rounded-lg bg-surface-card border border-primary-bright p-4 shadow-[0_0_24px_rgba(157,92,255,0.28)] flex items-center justify-between gap-3 text-body-sm text-primary-bright">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-bright animate-live-dot" />
                <span>Listening... click the Stop button when finished speaking.</span>
              </div>
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm hover:bg-primary-bright hover:text-on-primary-bright transition-colors"
              >
                Send Voice
              </button>
            </div>
          )}

          {sending && (
            <div className="rounded-lg bg-surface-card border border-outline-purple p-4 flex items-center gap-3 text-body-sm text-primary-bright">
              <AppIcon name="spinner" size={18} />
              <span>Gemini is analyzing your workspace...</span>
            </div>
          )}

          {/* Prompt Composer with Voice Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendPrompt();
            }}
            className="rounded-lg bg-surface-card border border-outline-purple p-3 flex items-center gap-2.5 shadow-[0_0_24px_rgba(115,46,228,0.12)] mt-2"
          >
            <button
              type="button"
              disabled={sending}
              onClick={recording ? stopVoiceRecording : () => void startVoiceRecording()}
              aria-label={recording ? 'Stop recording' : 'Talk to LifeOS'}
              title={recording ? 'Stop & send voice' : 'Talk to LifeOS'}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-all duration-state-change ${
                recording
                  ? 'bg-error/20 border-error text-error shadow-[0_0_16px_rgba(248,113,113,0.45)]'
                  : 'bg-surface-elevated border-outline text-on-surface-muted hover:text-primary-bright hover:border-outline-purple'
              }`}
            >
              <AppIcon name={recording ? 'stop' : 'mic'} size={18} />
            </button>

            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              disabled={sending || recording}
              placeholder={
                recording
                  ? 'Listening to your voice...'
                  : 'Ask LifeOS or click the mic to talk...'
              }
              className="flex-1 bg-transparent border-0 text-body-md text-on-surface placeholder:text-on-surface-muted focus:ring-0 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || recording || !promptInput.trim()}
              aria-label="Send prompt"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary text-on-primary shadow-[0_0_16px_rgba(115,46,228,0.5)] hover:bg-primary-bright hover:text-on-primary-bright disabled:opacity-50 transition-colors duration-state-change"
            >
              <AppIcon name={sending ? 'spinner' : 'arrow_upward'} size={20} />
            </button>
          </form>
        </div>

        {/* Contextual Right Panel: Active Context + Quick Prompts + Threads */}
        <aside className="col-span-4 flex flex-col gap-5">
          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-on-surface">Active Context</h2>
            <div className="flex flex-col gap-2.5">
              {CONTEXT_OPTIONS.map((item) => {
                const enabled = activeContextModules.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void toggleContextModule(item.id)}
                    className="rounded-md bg-surface-elevated border border-outline hover:border-outline-purple p-3.5 flex items-center justify-between transition-colors"
                  >
                    <span className="font-body text-body-sm text-on-surface">{item.label}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        enabled ? 'bg-primary-bright shadow-[0_0_8px_#9D5CFF]' : 'bg-on-surface-muted'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-on-surface">Quick Prompts</h2>
            <button
              type="button"
              onClick={() =>
                void handleSendPrompt("Create a 2-hour study plan for Friday's exam.")
              }
              className="text-left rounded-md bg-surface-elevated border border-outline p-3.5 text-body-sm text-on-surface-muted hover:text-on-surface hover:border-outline-purple transition-colors duration-state-change"
            >
              &ldquo;Create a 2-hour study plan for Friday&apos;s exam&rdquo;
            </button>
            <button
              type="button"
              onClick={() =>
                void handleSendPrompt('Audit my incomplete tasks from this week.')
              }
              className="text-left rounded-md bg-surface-elevated border border-outline p-3.5 text-body-sm text-on-surface-muted hover:text-on-surface hover:border-outline-purple transition-colors duration-state-change"
            >
              &ldquo;Audit my incomplete tasks from this week&rdquo;
            </button>
          </section>

          <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm text-on-surface">Learned Memory</h2>
              <button
                type="button"
                disabled={learningHistory}
                onClick={async () => {
                  setLearningHistory(true);
                  setErrorMsg(null);
                  try {
                    const res = await learnFromPastChats();
                    if (res.ok) {
                      setAppliedToast(
                        res.addedCount
                          ? `Learned ${res.addedCount} insights from your past chats.`
                          : 'Memory is already up to date with your past chats.'
                      );
                      window.setTimeout(() => setAppliedToast(null), 4000);
                    } else {
                      setErrorMsg(res.error ?? 'Could not analyze past chats.');
                    }
                  } finally {
                    setLearningHistory(false);
                  }
                }}
                className="font-label text-label-sm text-primary-bright hover:underline disabled:opacity-50"
              >
                {learningHistory ? 'Learning...' : 'Learn Past Chats'}
              </button>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted">
              LifeOS remembers your habits and preferences across all threads to personalize replies.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const clean = memoryInput.trim();
                if (clean.length < 3) return;
                await addAiMemory({ category: 'preference', fact: clean });
                setMemoryInput('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={memoryInput}
                onChange={(e) => setMemoryInput(e.target.value)}
                placeholder="Teach AI (e.g. Prefer deep work after 8 PM)"
                className="flex-1 rounded bg-surface border border-outline px-3 py-1.5 text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary-bright focus:outline-none"
              />
              <button
                type="submit"
                disabled={memoryInput.trim().length < 3}
                className="px-3 py-1.5 rounded bg-surface-elevated border border-outline text-label-sm font-label text-on-surface hover:border-outline-purple disabled:opacity-40"
              >
                Teach
              </button>
            </form>
            {memories.length > 0 ? (
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-md bg-surface-elevated border border-outline px-3 py-2 flex items-start justify-between gap-2"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-primary-bright">
                        {m.category}
                        {m.mentions > 1 ? ` · ${m.mentions}x` : ''}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-subtle break-words">
                        {m.fact}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Forget memory"
                      onClick={() => void deleteAiMemory(m.id)}
                      className="text-on-surface-muted hover:text-error shrink-0 pt-0.5"
                    >
                      <AppIcon name="trash" size={13} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <span className="font-body text-body-sm text-on-surface-muted">
                Chat naturally or click &ldquo;Learn Past Chats&rdquo; to build personal memory.
              </span>
            )}
          </section>

          {conversations.length > 0 && (
            <section className="rounded-lg bg-surface-card border border-outline p-6 flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm text-on-surface">Threads</h2>
              <div className="flex flex-col gap-2">
                {conversations.map((c) => {
                  const selected = c.id === activeConversation?.id;
                  return (
                    <div
                      key={c.id}
                      className={`rounded-md border p-3 flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-surface-elevated border-outline-purple'
                          : 'bg-surface border-outline hover:border-outline-purple'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedConvId(c.id)}
                        className="text-left font-body text-body-sm text-on-surface truncate flex-1"
                      >
                        {c.title}
                      </button>
                      {conversations.length > 1 && (
                        <button
                          type="button"
                          aria-label="Delete thread"
                          onClick={() => void deleteConversation(c.id)}
                          className="text-on-surface-muted hover:text-error"
                        >
                          <AppIcon name="trash" size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </aside>
      </main>
    </DesktopShell>
  );
};
