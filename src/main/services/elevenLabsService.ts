import type { ElevenLabsVoiceDTO } from '../../shared/types';
import type { SynthesizedSpeechResult } from '../../shared/ipc';
import { getElevenLabsApiKey, getSettings } from './settingsService';

const ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1';
const ELEVENLABS_TIMEOUT_MS = 25000;

export const PRESET_ELEVENLABS_VOICES: ElevenLabsVoiceDTO[] = [
  { voiceId: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel (Calm & Warm)', category: 'premade' },
  { voiceId: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah (Soft & Conversational)', category: 'premade' },
  { voiceId: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Deep & Confident)', category: 'premade' },
  { voiceId: '9BWtsMINqrJLrRacOk9x', name: 'Aria (Expressive & Natural)', category: 'premade' },
  { voiceId: 'ErXwobaYiN019PkySvjV', name: 'Antoni (Friendly & Balanced)', category: 'premade' },
  { voiceId: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh (Clear & Energetic)', category: 'premade' },
  { voiceId: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli (Bright & Warm)', category: 'premade' },
  { voiceId: 'yoZ06aMxZJJ28mfd3POQ', name: 'Sam (Crisp & Focused)', category: 'premade' },
];

function buildVoiceSettings(modelId: string) {
  const settings = getSettings();
  const stability = Math.max(0, Math.min(1, settings.voiceStability ?? 0.45));
  const similarityBoost = Math.max(0, Math.min(1, settings.voiceSimilarityBoost ?? 0.78));
  const rawStyle = Math.max(0, Math.min(1, settings.voiceStyle ?? 0.25));
  const speed = Math.max(0.7, Math.min(1.2, settings.voiceSpeed ?? 1.0));
  const isFlashOrTurbo = /flash|turbo/i.test(modelId);

  return {
    stability,
    similarity_boost: similarityBoost,
    style: isFlashOrTurbo ? 0 : rawStyle,
    use_speaker_boost: true,
    speed,
  };
}

export function getElevenLabsConfigStatus(): {
  enabled: boolean;
  hasKey: boolean;
  preferredEngine: 'elevenlabs' | 'windows';
  fallbackEnabled: boolean;
} {
  const settings = getSettings();
  return {
    enabled: settings.elevenLabsEnabled,
    hasKey: Boolean(getElevenLabsApiKey()),
    preferredEngine: settings.preferredVoiceEngine,
    fallbackEnabled: settings.voiceFallbackEnabled,
  };
}

export async function synthesizeSpeechWithElevenLabs(
  text: string,
  voiceIdOverride?: string
): Promise<SynthesizedSpeechResult> {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ElevenLabs API key is not configured.');
  }

  const settings = getSettings();
  if (!settings.elevenLabsEnabled) {
    throw new Error('ElevenLabs voice engine is disabled in Profile & Settings.');
  }

  const voiceId = (voiceIdOverride || settings.elevenLabsVoiceId || '21m00Tcm4TlvDq8ikWAM').trim();
  const modelId = settings.elevenLabsModel || 'eleven_flash_v2_5';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);

  try {
    const response = await fetch(`${ELEVENLABS_BASE_URL}/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: text.slice(0, 2500),
        model_id: modelId,
        voice_settings: buildVoiceSettings(modelId),
      }),
    });

    if (!response.ok) {
      let detail = `ElevenLabs request failed (${response.status})`;
      try {
        const errJson = (await response.json()) as { detail?: { message?: string } | string };
        if (typeof errJson.detail === 'string') {
          detail = errJson.detail;
        } else if (errJson.detail?.message) {
          detail = errJson.detail.message;
        }
      } catch {
        // Use HTTP status fallback
      }
      throw new Error(detail);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBase64: Buffer.from(arrayBuffer).toString('base64'),
      mimeType: 'audio/mpeg',
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('ElevenLabs voice request timed out after 25 seconds.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function streamSpeechSentenceWithElevenLabs(options: {
  text: string;
  voiceIdOverride?: string;
  signal?: AbortSignal;
}): Promise<SynthesizedSpeechResult> {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('ElevenLabs API key is not configured.');
  }

  const settings = getSettings();
  if (!settings.elevenLabsEnabled) {
    throw new Error('ElevenLabs voice engine is disabled in Profile & Settings.');
  }

  const voiceId = (
    options.voiceIdOverride ||
    settings.elevenLabsVoiceId ||
    '21m00Tcm4TlvDq8ikWAM'
  ).trim();
  const modelId = settings.elevenLabsModel || 'eleven_flash_v2_5';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(
      `${ELEVENLABS_BASE_URL}/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: options.text.slice(0, 1200),
          model_id: modelId,
          voice_settings: buildVoiceSettings(modelId),
        }),
      }
    );

    if (!response.ok) {
      let detail = `ElevenLabs stream failed (${response.status})`;
      try {
        const errJson = (await response.json()) as { detail?: { message?: string } | string };
        if (typeof errJson.detail === 'string') {
          detail = errJson.detail;
        } else if (errJson.detail?.message) {
          detail = errJson.detail.message;
        }
      } catch {
        // Use HTTP status fallback
      }
      throw new Error(detail);
    }

    if (!response.body) {
      const ab = await response.arrayBuffer();
      return { audioBase64: Buffer.from(ab).toString('base64'), mimeType: 'audio/mpeg' };
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalLength = 0;

    while (true) {
      if (options.signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new Error('Turn cancelled.');
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.length > 0) {
        chunks.push(value);
        totalLength += value.length;
      }
    }

    const combined = Buffer.concat(chunks.map((c) => Buffer.from(c)), totalLength);
    return {
      audioBase64: combined.toString('base64'),
      mimeType: 'audio/mpeg',
    };
  } catch (err) {
    if (options.signal?.aborted) {
      throw new Error('Turn cancelled.');
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('ElevenLabs stream timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function listElevenLabsVoices(apiKeyOverride?: string): Promise<ElevenLabsVoiceDTO[]> {
  const apiKey = apiKeyOverride?.trim() || getElevenLabsApiKey();
  if (!apiKey) {
    return PRESET_ELEVENLABS_VOICES;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);

  try {
    const response = await fetch(`${ELEVENLABS_BASE_URL}/voices`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'xi-api-key': apiKey,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      let detail = `ElevenLabs authentication failed (${response.status}).`;
      try {
        const errJson = (await response.json()) as { detail?: { message?: string } | string };
        if (typeof errJson.detail === 'string') {
          detail = errJson.detail;
        } else if (errJson.detail?.message) {
          detail = errJson.detail.message;
        }
      } catch {
        // Use HTTP status fallback
      }
      throw new Error(detail);
    }

    const payload = (await response.json()) as {
      voices?: Array<{ voice_id: string; name: string; category?: string }>;
    };

    const voices = (payload.voices ?? []).map((v) => ({
      voiceId: v.voice_id,
      name: v.name,
      category: v.category ?? 'custom',
    }));

    return voices.length > 0 ? voices : PRESET_ELEVENLABS_VOICES;
  } finally {
    clearTimeout(timer);
  }
}

export async function testElevenLabsConnection(apiKeyOverride?: string): Promise<{
  voiceCount: number;
  sampleNames: string[];
  voices: ElevenLabsVoiceDTO[];
}> {
  const apiKey = apiKeyOverride?.trim() || getElevenLabsApiKey();
  if (!apiKey) {
    throw new Error('Enter an ElevenLabs API key first.');
  }
  const voices = await listElevenLabsVoices(apiKey);
  return {
    voiceCount: voices.length,
    sampleNames: voices.slice(0, 4).map((v) => v.name),
    voices,
  };
}
