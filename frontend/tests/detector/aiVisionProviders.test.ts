import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  VISION_CONFIG_STORAGE_KEY,
  VISION_DEFAULT_MODELS,
  analyzeImageWithAiVision,
  clearVisionConfig,
  isVisionConfig,
  maskApiKey,
  parseVisionResponseText,
  readVisionConfig,
  saveVisionConfig,
} from '@/features/detection/aiVisionProviders';
import { analyzeImage } from '@/features/detection/imageAnalyzer';
import type { VisionProviderConfig } from '@/features/detection/types';

const sampleResult = analyzeImage({
  data: new Uint8ClampedArray(16 * 16 * 4).fill(128),
  width: 16,
  height: 16,
  colorSpace: 'srgb',
} as ImageData);

const sampleImage = { base64: 'AAAA', mimeType: 'image/jpeg' };

describe('aiVisionProviders', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('defaults to latest low-cost vision models for all providers', () => {
    expect(VISION_DEFAULT_MODELS).toEqual({
      gemini: 'gemini-3.5-flash-lite',
      openai: 'gpt-6-luna',
      claude: 'claude-haiku-5-5',
      'openai-compatible': 'qwen3-vl:8b',
    });
  });

  it('respects memory, session, and local storage modes and clears keys', () => {
    const base: VisionProviderConfig = {
      provider: 'gemini',
      apiKey: 'secret-test-key',
      model: 'gemini-3.5-flash-lite',
      storageMode: 'memory',
    };

    saveVisionConfig(base);
    expect(localStorage.getItem(VISION_CONFIG_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(VISION_CONFIG_STORAGE_KEY)).toBeNull();
    expect(readVisionConfig()).toBeNull();

    saveVisionConfig({ ...base, storageMode: 'session' });
    expect(readVisionConfig()?.storageMode).toBe('session');
    expect(localStorage.getItem(VISION_CONFIG_STORAGE_KEY)).toBeNull();

    saveVisionConfig({ ...base, storageMode: 'local' });
    expect(readVisionConfig()?.storageMode).toBe('local');
    expect(sessionStorage.getItem(VISION_CONFIG_STORAGE_KEY)).toBeNull();

    clearVisionConfig();
    expect(readVisionConfig()).toBeNull();
  });

  it('validates config shapes and masks keys', () => {
    expect(maskApiKey('AIza1234567890')).toBe('AIza...7890');
    expect(maskApiKey('tiny')).toBe('••••');

    expect(
      isVisionConfig({
        provider: 'openai-compatible',
        apiKey: '',
        model: 'qwen3-vl:8b',
        storageMode: 'memory',
        baseUrl: 'http://localhost:11434/v1',
      }),
    ).toBe(true);

    expect(
      isVisionConfig({
        provider: 'openai-compatible',
        apiKey: '',
        model: 'qwen3-vl:8b',
        storageMode: 'memory',
        baseUrl: 'javascript:alert(1)',
      }),
    ).toBe(false);
  });

  it('parses fenced JSON vision responses including mediaType, isEdited, and editedAreas', () => {
    const opinion = parseVisionResponseText(
      '```json\n{"verdict":"LIKELY_AI","mediaType":"DRAWING_OR_ILLUSTRATION","isEdited":true,"editedAreas":["Top-left badge"],"confidence":140,"summary":"Synthetic skin texture.","visualArtifacts":["Asymmetric earrings"],"authenticityCues":[]}\n```',
      'gemini',
      'gemini-3.5-flash-lite',
    );

    expect(opinion.verdict).toBe('LIKELY_AI');
    expect(opinion.mediaType).toBe('DRAWING_OR_ILLUSTRATION');
    expect(opinion.isEdited).toBe(true);
    expect(opinion.editedAreas).toEqual(['Top-left badge']);
    expect(opinion.confidence).toBe(100);
    expect(opinion.visualArtifacts).toEqual(['Asymmetric earrings']);
  });

  it('calls Gemini Vision with x-goog-api-key header and structured responseSchema', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    verdict: 'LIKELY_REAL',
                    confidence: 88,
                    summary: 'Natural lens grain and consistent shadows.',
                    visualArtifacts: [],
                    authenticityCues: ['Natural optical bokeh'],
                  }),
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const opinion = await analyzeImageWithAiVision(
      {
        provider: 'gemini',
        apiKey: 'test-gemini-key',
        model: 'gemini-3.5-flash-lite',
        storageMode: 'memory',
      },
      sampleImage,
      sampleResult,
    );

    expect(opinion.verdict).toBe('LIKELY_REAL');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect((init as RequestInit).headers).toMatchObject({
      'x-goog-api-key': 'test-gemini-key',
    });
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });

  it('calls OpenAI Responses Vision API with json_schema', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        output_text: JSON.stringify({
          verdict: 'LIKELY_AI',
          confidence: 91,
          summary: 'Warped text and repetitive fur patterns.',
          visualArtifacts: ['Warped background text'],
          authenticityCues: [],
        }),
      }),
    } as Response);

    const opinion = await analyzeImageWithAiVision(
      {
        provider: 'openai',
        apiKey: 'sk-test',
        model: 'gpt-6-luna',
        storageMode: 'memory',
      },
      sampleImage,
      sampleResult,
    );

    expect(opinion.verdict).toBe('LIKELY_AI');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.openai.com/v1/responses',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('calls Claude Messages API with browser access header', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [
          {
            text: JSON.stringify({
              verdict: 'UNCERTAIN',
              confidence: 55,
              summary: 'Heavy compression obscures fine texture.',
              visualArtifacts: [],
              authenticityCues: [],
            }),
          },
        ],
      }),
    } as Response);

    const opinion = await analyzeImageWithAiVision(
      {
        provider: 'claude',
        apiKey: 'sk-ant-test',
        model: 'claude-haiku-5-5',
        storageMode: 'memory',
      },
      sampleImage,
      sampleResult,
    );

    expect(opinion.verdict).toBe('UNCERTAIN');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/messages',
      expect.objectContaining({
        headers: expect.objectContaining({
          'anthropic-dangerous-direct-browser-access': 'true',
        }),
      }),
    );
  });

  it('calls OpenAI-compatible local vision endpoint without Authorization when key is empty', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                verdict: 'LIKELY_REAL',
                confidence: 80,
                summary: 'Consistent shadows.',
                visualArtifacts: [],
                authenticityCues: ['Natural reflections'],
              }),
            },
          },
        ],
      }),
    } as Response);

    await analyzeImageWithAiVision(
      {
        provider: 'openai-compatible',
        apiKey: '',
        model: 'qwen3-vl:8b',
        baseUrl: 'http://localhost:11434/v1/',
        storageMode: 'memory',
      },
      sampleImage,
      sampleResult,
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:11434/v1/chat/completions');
    expect((init as RequestInit).headers).not.toHaveProperty('Authorization');
  });

  it('normalizes 401 auth errors cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Invalid key' } }),
    } as Response);

    await expect(
      analyzeImageWithAiVision(
        {
          provider: 'gemini',
          apiKey: 'bad',
          model: 'gemini-3.5-flash-lite',
          storageMode: 'memory',
        },
        sampleImage,
        sampleResult,
      ),
    ).rejects.toThrow('The API key was rejected by the provider.');
  });
});
