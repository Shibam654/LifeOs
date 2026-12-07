import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/renderer/services/api', () => ({
  lifeosApi: {},
}));

import {
  CURATED_ELEVENLABS_VOICES,
  normalizeSpeechText,
} from '../../src/renderer/services/voicePlayback';

describe('Voice Playback Utilities', () => {
  it('exposes unique curated ElevenLabs voices with Sarah and Adam included', () => {
    const names = CURATED_ELEVENLABS_VOICES.map((v) => v.name);
    const ids = new Set(CURATED_ELEVENLABS_VOICES.map((v) => v.voiceId));

    expect(CURATED_ELEVENLABS_VOICES.length).toBeGreaterThanOrEqual(6);
    expect(ids.size).toBe(CURATED_ELEVENLABS_VOICES.length);
    expect(names.some((n) => n.includes('Sarah'))).toBe(true);
    expect(names.some((n) => n.includes('Adam'))).toBe(true);
  });

  it('normalizes Markdown, code blocks, links, and 24-hour times for natural TTS', () => {
    const input =
      '**Plan**: Study [CS-401](https://example.com) from 09:00-10:30 and meet at 14:15.\n```js\nconsole.log(1)\n```';
    const normalized = normalizeSpeechText(input);

    expect(normalized).not.toContain('**');
    expect(normalized).not.toContain('console.log');
    expect(normalized).not.toContain('https://example.com');
    expect(normalized).toContain('CS 401'); // hyphens stripped after link text extracted
    expect(normalized).toContain('9 AM to 10:30 AM');
    expect(normalized).toContain('2:15 PM');
  });
});
