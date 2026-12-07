import type { ElevenLabsVoiceDTO } from '../../shared/types';
import { lifeosApi } from './api';

export const CURATED_ELEVENLABS_VOICES: ElevenLabsVoiceDTO[] = [
  { voiceId: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel (Calm & Warm)', category: 'premade' },
  { voiceId: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah (Soft & Conversational)', category: 'premade' },
  { voiceId: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Deep & Confident)', category: 'premade' },
  { voiceId: '9BWtsMINqrJLrRacOk9x', name: 'Aria (Expressive & Natural)', category: 'premade' },
  { voiceId: 'ErXwobaYiN019PkySvjV', name: 'Antoni (Friendly & Balanced)', category: 'premade' },
  { voiceId: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh (Clear & Energetic)', category: 'premade' },
  { voiceId: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli (Bright & Warm)', category: 'premade' },
  { voiceId: 'yoZ06aMxZJJ28mfd3POQ', name: 'Sam (Crisp & Focused)', category: 'premade' },
];

interface VoicePersonaProfile {
  gender: 'female' | 'male';
  rate: number;
  pitch: number;
  preferredNames: RegExp;
}

const VOICE_PERSONAS: Record<string, VoicePersonaProfile> = {
  // Rachel
  '21m00Tcm4TlvDq8ikWAM': {
    gender: 'female',
    rate: 0.96,
    pitch: 1.0,
    preferredNames: /ava|jenny|aria|natural|zira/i,
  },
  // Sarah
  EXAVITQu4vr4xnSDxMaL: {
    gender: 'female',
    rate: 0.94,
    pitch: 1.05,
    preferredNames: /emma|sonia|jenny|ava|natural|zira/i,
  },
  // Adam
  pNInz6obpgDQGcFmaJgB: {
    gender: 'male',
    rate: 0.94,
    pitch: 0.88,
    preferredNames: /andrew|guy|ryan|steffan|christopher|david|mark/i,
  },
  // Aria
  '9BWtsMINqrJLrRacOk9x': {
    gender: 'female',
    rate: 0.99,
    pitch: 1.03,
    preferredNames: /aria|michelle|jenny|natural|zira/i,
  },
  // Antoni
  ErXwobaYiN019PkySvjV: {
    gender: 'male',
    rate: 0.98,
    pitch: 0.95,
    preferredNames: /brian|steffan|guy|mark|david/i,
  },
  // Josh
  TxGEqnHWrfWFTfGW9XjX: {
    gender: 'male',
    rate: 1.02,
    pitch: 0.98,
    preferredNames: /guy|andrew|ryan|mark|david/i,
  },
  // Elli
  MF3mGyEYCl7XYWbV9V6O: {
    gender: 'female',
    rate: 1.0,
    pitch: 1.08,
    preferredNames: /libby|ana|emma|jenny|zira/i,
  },
  // Sam
  yoZ06aMxZJJ28mfd3POQ: {
    gender: 'male',
    rate: 1.0,
    pitch: 0.93,
    preferredNames: /christopher|eric|mark|david/i,
  },
};

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let chunkTimer: number | null = null;
let playbackGeneration = 0;

export function stopSpeaking(): void {
  playbackGeneration += 1;
  if (chunkTimer !== null) {
    window.clearTimeout(chunkTimer);
    chunkTimer = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function getWindowsVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const initial = window.speechSynthesis.getVoices();
  if (initial.length > 0) {
    return initial;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, 600);
  });
}

function formatTimeForSpeech(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h24 = Number(hStr);
  const mins = Number(mStr);
  if (Number.isNaN(h24) || Number.isNaN(mins)) return hhmm;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return mins === 0 ? `${h12} ${period}` : `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function normalizeSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g, (_m, a, b) => {
      return `${formatTimeForSpeech(a)} to ${formatTimeForSpeech(b)}`;
    })
    .replace(/\b(\d{2}:\d{2})\b/g, (_m, a) => formatTimeForSpeech(a))
    .replace(/[*_`#>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoNaturalChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [text];
  const chunks: string[] = [];
  let buffer = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if (buffer && `${buffer} ${sentence}`.length > 220) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }
  if (buffer) {
    chunks.push(buffer);
  }
  return chunks.length > 0 ? chunks : [text];
}

function pickBestWindowsVoice(
  voices: SpeechSynthesisVoice[],
  windowsVoiceName?: string,
  voiceIdOverride?: string
): { voice?: SpeechSynthesisVoice; rate: number; pitch: number } {
  const persona = voiceIdOverride ? VOICE_PERSONAS[voiceIdOverride] : undefined;
  const rate = persona?.rate ?? 0.97;
  const pitch = persona?.pitch ?? 1.0;

  if (windowsVoiceName && windowsVoiceName.trim()) {
    const exact = voices.find((v) => v.name === windowsVoiceName.trim());
    if (exact) {
      return { voice: exact, rate, pitch };
    }
  }

  const enVoices = voices.filter((v) => /^en/i.test(v.lang));
  const pool = enVoices.length > 0 ? enVoices : voices;

  // Prefer Microsoft Neural / Natural voices installed on Windows 11 / Edge
  const naturalPool = pool.filter((v) => /natural|online/i.test(v.name));
  const searchPool = naturalPool.length > 0 ? naturalPool : pool;

  if (persona) {
    const personaMatch = searchPool.find((v) => persona.preferredNames.test(v.name));
    if (personaMatch) {
      return { voice: personaMatch, rate, pitch };
    }
    if (persona.gender === 'male') {
      const maleMatch = pool.find((v) => /david|mark|guy|andrew|ryan|steffan|brian|george/i.test(v.name));
      if (maleMatch) return { voice: maleMatch, rate, pitch };
    } else {
      const femaleMatch = pool.find((v) => /zira|ava|emma|jenny|aria|hazel|susan|libby/i.test(v.name));
      if (femaleMatch) return { voice: femaleMatch, rate, pitch };
    }
  }

  const preferred =
    searchPool.find((v) => /ava|andrew|jenny|aria|guy|natural/i.test(v.name)) ??
    pool.find((v) => /zira|david|mark/i.test(v.name)) ??
    pool[0];

  return { voice: preferred, rate, pitch };
}

async function speakWithWindowsFallback(
  text: string,
  options: {
    generation: number;
    windowsVoiceName?: string;
    voiceIdOverride?: string;
    onEnd?: () => void;
  }
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return false;
  }

  const voices = await getWindowsVoices();
  if (options.generation !== playbackGeneration) {
    return false;
  }

  window.speechSynthesis.cancel();
  const { voice, rate, pitch } = pickBestWindowsVoice(
    voices,
    options.windowsVoiceName,
    options.voiceIdOverride
  );
  const chunks = splitIntoNaturalChunks(text);

  let idx = 0;
  const speakNext = () => {
    if (options.generation !== playbackGeneration) {
      return;
    }
    if (idx >= chunks.length) {
      options.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    if (voice) {
      utterance.voice = voice;
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = 1;
    utterance.onend = () => {
      if (options.generation !== playbackGeneration) return;
      idx += 1;
      if (idx >= chunks.length) {
        options.onEnd?.();
      } else {
        chunkTimer = window.setTimeout(speakNext, 110);
      }
    };
    utterance.onerror = () => {
      if (options.generation !== playbackGeneration) return;
      options.onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
  return true;
}

export async function speakText(options: {
  text: string;
  useElevenLabs: boolean;
  voiceIdOverride?: string;
  windowsVoiceName?: string;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<{ engine: 'elevenlabs' | 'windows'; error?: string }> {
  stopSpeaking();
  const generation = playbackGeneration;
  const cleanText = normalizeSpeechText(options.text);
  if (!cleanText) {
    options.onEnd?.();
    return { engine: 'windows' };
  }

  if (options.useElevenLabs) {
    const res = await lifeosApi.synthesizeSpeech(cleanText.slice(0, 2400), options.voiceIdOverride);
    if (generation !== playbackGeneration) {
      return { engine: 'elevenlabs' };
    }
    if (res.ok && res.data) {
      const binary = atob(res.data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: res.data.mimeType });
      const url = URL.createObjectURL(blob);
      activeObjectUrl = url;
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => {
        if (activeObjectUrl === url) {
          URL.revokeObjectURL(url);
          activeObjectUrl = null;
        }
        if (activeAudio === audio) activeAudio = null;
        options.onEnd?.();
      };
      audio.onerror = () => {
        options.onEnd?.();
      };
      options.onStart?.();
      await audio.play();
      return { engine: 'elevenlabs' };
    }

    // Fall back to Windows Speech Synthesis while surfacing ElevenLabs error info
    options.onStart?.();
    await speakWithWindowsFallback(cleanText, {
      generation,
      windowsVoiceName: options.windowsVoiceName,
      voiceIdOverride: options.voiceIdOverride,
      onEnd: options.onEnd,
    });
    return { engine: 'windows', error: res.error };
  }

  options.onStart?.();
  await speakWithWindowsFallback(cleanText, {
    generation,
    windowsVoiceName: options.windowsVoiceName,
    voiceIdOverride: options.voiceIdOverride,
    onEnd: options.onEnd,
  });
  return { engine: 'windows' };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}
