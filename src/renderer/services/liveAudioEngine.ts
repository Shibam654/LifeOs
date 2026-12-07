import { getWindowsVoices, normalizeSpeechText } from './voicePlayback';

export async function listMicrophoneDevices(): Promise<Array<{ deviceId: string; label: string }>> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === 'audioinput')
    .map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label || `Microphone ${idx + 1}`,
    }));
}

export class LivePlaybackQueue {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private activeTurnId = 0;
  private nextStartTime = 0;
  private lastChunkReceived = false;
  private decodeChain: Promise<void> = Promise.resolve();

  private winQueue: Array<{ turnId: number; text: string; isLast: boolean }> = [];
  private winSpeaking = false;
  private winVoiceName = '';
  private elevenVoiceId = '';
  private voiceSpeed = 1.0;

  private onDrainCallback?: (turnId: number) => void;
  private onSpeakingStartCallback?: (turnId: number) => void;

  constructor(options?: {
    onSpeakingStart?: (turnId: number) => void;
    onDrain?: (turnId: number) => void;
  }) {
    this.onSpeakingStartCallback = options?.onSpeakingStart;
    this.onDrainCallback = options?.onDrain;
  }

  public configureVoice(cfg: {
    windowsVoiceName?: string;
    elevenVoiceId?: string;
    voiceSpeed?: number;
  }): void {
    this.winVoiceName = cfg.windowsVoiceName ?? '';
    this.elevenVoiceId = cfg.elevenVoiceId ?? '';
    this.voiceSpeed = Math.max(0.7, Math.min(1.2, cfg.voiceSpeed ?? 1.0));
  }

  public startTurn(turnId: number): void {
    this.interrupt(turnId);
    this.lastChunkReceived = false;
  }

  public getActiveTurnId(): number {
    return this.activeTurnId;
  }

  public getOutputLevel(): number {
    if (!this.analyser || !this.freqBins || (!this.activeSources.size && !this.winSpeaking)) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    let sum = 0;
    const len = this.freqBins.length;
    for (let i = 0; i < len; i++) {
      sum += this.freqBins[i];
    }
    return Math.min(1, sum / (len * 140));
  }

  private ensureContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      this.audioCtx = new AudioContext();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.audioCtx.destination);
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public enqueueAudioBase64(turnId: number, audioBase64: string, isLast: boolean): void {
    if (turnId !== this.activeTurnId) return;

    this.decodeChain = this.decodeChain.then(async () => {
      if (turnId !== this.activeTurnId) return;
      if (isLast) {
        this.lastChunkReceived = true;
      }
      if (!audioBase64) {
        if (isLast && this.activeSources.size === 0) {
          this.onDrainCallback?.(turnId);
        }
        return;
      }

      try {
        const ctx = this.ensureContext();
        const binary = atob(audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const bufferCopy = bytes.buffer.slice(0);
        const decoded = await ctx.decodeAudioData(bufferCopy);
        if (turnId !== this.activeTurnId) return;

        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.connect(this.analyser ?? ctx.destination);

        const now = ctx.currentTime;
        const startAt = Math.max(now + 0.01, this.nextStartTime);
        this.nextStartTime = startAt + decoded.duration;

        const wasEmpty = this.activeSources.size === 0;
        this.activeSources.add(source);
        if (wasEmpty) {
          this.onSpeakingStartCallback?.(turnId);
        }

        source.onended = () => {
          this.activeSources.delete(source);
          try {
            source.disconnect();
          } catch {
            // Ignore
          }
          if (
            turnId === this.activeTurnId &&
            this.lastChunkReceived &&
            this.activeSources.size === 0
          ) {
            this.nextStartTime = 0;
            this.onDrainCallback?.(turnId);
          }
        };

        source.start(startAt);
      } catch {
        if (
          turnId === this.activeTurnId &&
          isLast &&
          this.activeSources.size === 0
        ) {
          this.onDrainCallback?.(turnId);
        }
      }
    });
  }

  public enqueueWindowsSpeech(turnId: number, text: string, isLast: boolean): void {
    if (turnId !== this.activeTurnId) return;
    const clean = normalizeSpeechText(text);
    this.winQueue.push({ turnId, text: clean, isLast });
    if (!this.winSpeaking) {
      void this.pumpWindowsQueue();
    }
  }

  private async pumpWindowsQueue(): Promise<void> {
    if (this.winSpeaking) return;
    const next = this.winQueue.shift();
    if (!next) return;
    if (next.turnId !== this.activeTurnId) {
      this.winQueue = [];
      return;
    }

    if (!next.text) {
      if (next.isLast) {
        this.onDrainCallback?.(next.turnId);
      } else {
        void this.pumpWindowsQueue();
      }
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (next.isLast) this.onDrainCallback?.(next.turnId);
      return;
    }

    this.winSpeaking = true;
    this.onSpeakingStartCallback?.(next.turnId);
    const voices = await getWindowsVoices();
    if (next.turnId !== this.activeTurnId) {
      this.winSpeaking = false;
      this.winQueue = [];
      return;
    }

    const utterance = new SpeechSynthesisUtterance(next.text);
    const chosen =
      (this.winVoiceName && voices.find((v) => v.name === this.winVoiceName)) ||
      voices.find((v) => /natural|ava|andrew|jenny|aria|guy/i.test(v.name) && /^en/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (chosen) utterance.voice = chosen;
    utterance.rate = Math.max(0.75, Math.min(1.25, this.voiceSpeed));
    utterance.pitch =
      this.elevenVoiceId === 'pNInz6obpgDQGcFmaJgB' ? 0.9 : 1.0;

    const finishItem = () => {
      this.winSpeaking = false;
      if (next.turnId !== this.activeTurnId) {
        this.winQueue = [];
        return;
      }
      if (this.winQueue.length > 0) {
        void this.pumpWindowsQueue();
      } else if (next.isLast) {
        this.onDrainCallback?.(next.turnId);
      }
    };

    utterance.onend = finishItem;
    utterance.onerror = finishItem;
    window.speechSynthesis.speak(utterance);
  }

  public interrupt(newTurnId: number): number {
    const t0 = performance.now();
    this.activeTurnId = newTurnId;
    this.lastChunkReceived = false;
    this.nextStartTime = 0;

    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.activeSources.clear();

    this.winQueue = [];
    this.winSpeaking = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    return Math.round((performance.now() - t0) * 10) / 10;
  }

  public dispose(): void {
    this.interrupt(-1);
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.analyser = null;
  }
}

export interface LiveMicCallbacks {
  onLevel: (level: number, activeSpeech: boolean) => void;
  onSpeechStart: (whileAiSpeaking: boolean) => void;
  onUtteranceComplete: (audioBlob: Blob, durationMs: number) => void;
  onMicDisconnect: (reason: string) => void;
}

export class LiveMicVadEngine {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private timerId: number | null = null;

  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private speechStartedAt = 0;
  private candidateFrames = 0;
  private lastVoiceAt = 0;
  private speechConfirmed = false;
  private recordingCandidate = false;
  private noiseFloor = 0.012;

  private muted = false;
  private paused = false;
  private aiSpeaking = false;
  private sensitivity = 0.5;
  private deviceId = '';
  private callbacks: LiveMicCallbacks;
  private deviceChangeHandler: (() => void) | null = null;

  constructor(callbacks: LiveMicCallbacks) {
    this.callbacks = callbacks;
  }

  public setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.1, Math.min(0.9, val));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.abortCurrentCapture();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.abortCurrentCapture();
    }
  }

  public setAiSpeaking(speaking: boolean): void {
    this.aiSpeaking = speaking;
  }

  public async start(deviceId?: string, sensitivity?: number): Promise<void> {
    this.stop();
    if (typeof sensitivity === 'number') this.setSensitivity(sensitivity);
    this.deviceId = deviceId ?? '';

    const constraints: MediaStreamConstraints = {
      audio: {
        ...(this.deviceId ? { deviceId: { ideal: this.deviceId } } : {}),
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.stream = stream;

    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.onended = () => {
        this.callbacks.onMicDisconnect('Microphone stream ended or device was unplugged.');
      };
    }

    this.deviceChangeHandler = () => {
      const liveTrack = this.stream?.getAudioTracks()[0];
      if (!liveTrack || liveTrack.readyState !== 'live') {
        this.callbacks.onMicDisconnect('Microphone disconnected.');
      }
    };
    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler);

    this.audioCtx = new AudioContext();
    const source = this.audioCtx.createMediaStreamSource(stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    source.connect(this.analyser);
    this.timeData = new Uint8Array(this.analyser.fftSize);
    this.noiseFloor = 0.012;

    this.timerId = window.setInterval(() => this.tickVad(), 30);
  }

  private tickVad(): void {
    if (!this.analyser || !this.timeData) return;
    if (this.muted || this.paused) {
      this.callbacks.onLevel(0, false);
      return;
    }

    this.analyser.getByteTimeDomainData(this.timeData);
    let sumSq = 0;
    const len = this.timeData.length;
    for (let i = 0; i < len; i++) {
      const norm = (this.timeData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / len);

    // Calibrate noise floor gently when not actively speaking
    if (!this.recordingCandidate) {
      this.noiseFloor = Math.min(0.06, Math.max(0.005, this.noiseFloor * 0.96 + rms * 0.04));
    }

    const baseThreshold = Math.max(
      0.014,
      this.noiseFloor * (2.6 - this.sensitivity * 1.15)
    );
    const activeThreshold = this.aiSpeaking
      ? Math.max(0.032, baseThreshold * 1.45)
      : baseThreshold;

    const normalizedLevel = Math.min(1, rms / 0.16);
    this.callbacks.onLevel(normalizedLevel, rms >= activeThreshold);

    const now = performance.now();

    if (rms >= activeThreshold) {
      this.lastVoiceAt = now;
      this.candidateFrames += 1;

      if (!this.recordingCandidate) {
        this.startCandidateRecorder();
      }

      const requiredFrames = this.aiSpeaking ? 5 : 3; // ~150ms barge-in vs ~90ms normal
      if (!this.speechConfirmed && this.candidateFrames >= requiredFrames) {
        this.speechConfirmed = true;
        this.callbacks.onSpeechStart(this.aiSpeaking);
      }

      if (this.speechConfirmed && now - this.speechStartedAt > 20000) {
        this.finishUtterance();
      }
    } else if (this.recordingCandidate) {
      const silenceMs = now - this.lastVoiceAt;
      const hangoverMs = this.speechConfirmed ? 820 : 220;
      if (silenceMs >= hangoverMs) {
        if (this.speechConfirmed) {
          this.finishUtterance();
        } else {
          this.abortCurrentCapture();
        }
      }
    } else {
      this.candidateFrames = 0;
    }
  }

  private startCandidateRecorder(): void {
    if (!this.stream || this.recorder?.state === 'recording') return;
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';
    try {
      const rec = new MediaRecorder(this.stream, { mimeType });
      this.recorder = rec;
      this.chunks = [];
      this.recordingCandidate = true;
      this.speechConfirmed = false;
      this.speechStartedAt = performance.now();

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.chunks.push(ev.data);
      };
      rec.start(100);
    } catch {
      this.recordingCandidate = false;
    }
  }

  private finishUtterance(): void {
    const rec = this.recorder;
    const durationMs = Math.round(performance.now() - this.speechStartedAt);
    this.recorder = null;
    this.recordingCandidate = false;
    this.speechConfirmed = false;
    this.candidateFrames = 0;

    if (!rec) return;
    rec.onstop = () => {
      const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
      this.chunks = [];
      if (blob.size >= 400 && durationMs >= 320) {
        this.callbacks.onUtteranceComplete(blob, durationMs);
      }
    };
    if (rec.state !== 'inactive') {
      rec.stop();
    }
  }

  private abortCurrentCapture(): void {
    const rec = this.recorder;
    this.recorder = null;
    this.recordingCandidate = false;
    this.speechConfirmed = false;
    this.candidateFrames = 0;
    this.chunks = [];
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => {};
      rec.stop();
    }
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.abortCurrentCapture();
    if (this.deviceChangeHandler) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler);
      this.deviceChangeHandler = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      this.stream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.analyser = null;
  }
}
