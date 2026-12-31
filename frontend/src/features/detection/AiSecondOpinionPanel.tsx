import {
  ChevronDown,
  ChevronUp,
  Eraser,
  Loader2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import {
  DEFAULT_VISION_BASE_URL,
  VISION_DEFAULT_MODELS,
  VISION_PROVIDER_LABELS,
  VISION_SUGGESTED_MODELS,
  analyzeImageWithAiVision,
  clearVisionConfig,
  encodeFileForVision,
  isValidHttpUrl,
  maskApiKey,
  readVisionConfig,
  saveVisionConfig,
  visionProviderRequiresKey,
} from './aiVisionProviders';
import type {
  AiVisionOpinion,
  AnalysisResult,
  VisionProviderConfig,
  VisionProviderId,
  VisionStorageMode,
} from './types';

interface AiSecondOpinionPanelProps {
  file: File;
  result: AnalysisResult;
  opinion?: AiVisionOpinion;
  onOpinion: (opinion: AiVisionOpinion) => void;
}

const VERDICT_BADGE_STYLES = {
  LIKELY_REAL:
    'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
  UNCERTAIN:
    'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
  LIKELY_AI:
    'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-700',
} as const;

const VERDICT_LABELS = {
  LIKELY_REAL: 'Likely Real Photograph',
  UNCERTAIN: 'Uncertain / Inconclusive',
  LIKELY_AI: 'Likely AI-Generated',
} as const;

export const AiSecondOpinionPanel: React.FC<AiSecondOpinionPanelProps> = ({
  file,
  result,
  opinion,
  onOpinion,
}) => {
  const initial = readVisionConfig();
  const [isOpen, setIsOpen] = useState(Boolean(initial || opinion));
  const [provider, setProvider] = useState<VisionProviderId>(
    initial?.provider ?? 'gemini',
  );
  const [apiKey, setApiKey] = useState(initial?.apiKey ?? '');
  const [model, setModel] = useState(
    initial?.model ?? VISION_DEFAULT_MODELS[initial?.provider ?? 'gemini'],
  );
  const [baseUrl, setBaseUrl] = useState(
    initial?.baseUrl ?? DEFAULT_VISION_BASE_URL,
  );
  const [storageMode, setStorageMode] = useState<VisionStorageMode>(
    initial?.storageMode ?? 'memory',
  );
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const keyRequired = visionProviderRequiresKey(provider);

  const handleProviderChange = (next: VisionProviderId) => {
    setProvider(next);
    setModel(VISION_DEFAULT_MODELS[next]);
    setError(null);
    setNotice(null);
  };

  const handleClearKey = () => {
    clearVisionConfig();
    setApiKey('');
    setStorageMode('memory');
    setNotice('Saved AI key cleared from browser storage.');
    setError(null);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  const handleRun = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!model.trim()) {
      setError('Enter a vision model ID before running.');
      return;
    }
    if (keyRequired && !apiKey.trim()) {
      setError('Enter an API key for the selected vision provider.');
      return;
    }
    if (provider === 'openai-compatible' && !isValidHttpUrl(baseUrl.trim())) {
      setError('Enter a valid http:// or https:// endpoint URL.');
      return;
    }

    const config: VisionProviderConfig = {
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
      storageMode,
      ...(provider === 'openai-compatible' ? { baseUrl: baseUrl.trim() } : {}),
    };
    saveVisionConfig(config);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);

    try {
      const encoded = await encodeFileForVision(file);
      const nextOpinion = await analyzeImageWithAiVision(
        config,
        encoded,
        result,
        controller.signal,
      );
      onOpinion(nextOpinion);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(
        err instanceof Error ? err.message : 'AI vision analysis failed.',
      );
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <section className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
      <button
        type='button'
        onClick={() => setIsOpen(prev => !prev)}
        className='flex w-full items-center justify-between gap-2 text-left'
        aria-expanded={isOpen}
      >
        <div className='flex items-center gap-2'>
          <Sparkles size={16} className='text-sky-500' />
          <div>
            <h3 className='text-xs font-semibold uppercase tracking-widest text-slate-700 dark:text-slate-200'>
              AI Vision Second Opinion (Optional)
            </h3>
            <p className='text-xs text-slate-500 dark:text-slate-400'>
              BYOK multimodal verification (defaults to latest low-cost vision
              models; memory-only key storage)
            </p>
          </div>
        </div>
        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {isOpen && (
        <div className='mt-4 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800'>
          <div className='flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'>
            <ShieldAlert size={16} className='mt-0.5 shrink-0' />
            <p>
              <strong>Privacy note:</strong> Pixel forensics above always run
              100% locally. Clicking <strong>Run AI Second Opinion</strong>{' '}
              sends a resized copy of this image directly from your browser to
              the selected provider. API keys stay in memory by default.
            </p>
          </div>

          <form onSubmit={handleRun} className='grid gap-3 sm:grid-cols-2'>
            <div className='space-y-1'>
              <label
                htmlFor='vision-provider'
                className='block text-xs font-semibold text-slate-700 dark:text-slate-300'
              >
                Vision provider
              </label>
              <select
                id='vision-provider'
                value={provider}
                onChange={e =>
                  handleProviderChange(e.target.value as VisionProviderId)
                }
                className='w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'
              >
                {(
                  Object.keys(VISION_PROVIDER_LABELS) as VisionProviderId[]
                ).map(id => (
                  <option key={id} value={id}>
                    {VISION_PROVIDER_LABELS[id]}
                  </option>
                ))}
              </select>
            </div>

            <div className='space-y-1'>
              <label
                htmlFor='vision-model'
                className='block text-xs font-semibold text-slate-700 dark:text-slate-300'
              >
                Model
              </label>
              <input
                id='vision-model'
                type='text'
                value={model}
                onChange={e => setModel(e.target.value)}
                list='vision-model-suggestions'
                className='w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'
              />
              <datalist id='vision-model-suggestions'>
                {VISION_SUGGESTED_MODELS[provider].map(m => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div className='space-y-1'>
              <label
                htmlFor='vision-api-key'
                className='block text-xs font-semibold text-slate-700 dark:text-slate-300'
              >
                {keyRequired ? 'API key' : 'API key (optional)'}
              </label>
              <input
                id='vision-api-key'
                type='password'
                autoComplete='off'
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                placeholder={
                  keyRequired
                    ? 'Paste your provider API key'
                    : 'Optional for local servers'
                }
                className='w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'
              />
            </div>

            <div className='space-y-1'>
              <label
                htmlFor='vision-storage-mode'
                className='block text-xs font-semibold text-slate-700 dark:text-slate-300'
              >
                API key storage
              </label>
              <select
                id='vision-storage-mode'
                value={storageMode}
                onChange={e =>
                  setStorageMode(e.target.value as VisionStorageMode)
                }
                className='w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'
              >
                <option value='memory'>Memory only (recommended)</option>
                <option value='session'>This tab only (sessionStorage)</option>
                <option value='local'>
                  Remember in browser (localStorage)
                </option>
              </select>
            </div>

            {provider === 'openai-compatible' && (
              <div className='space-y-1 sm:col-span-2'>
                <label
                  htmlFor='vision-base-url'
                  className='block text-xs font-semibold text-slate-700 dark:text-slate-300'
                >
                  Endpoint base URL
                </label>
                <input
                  id='vision-base-url'
                  type='url'
                  value={baseUrl}
                  onChange={e => setBaseUrl(e.target.value)}
                  placeholder='http://localhost:11434/v1'
                  className='w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'
                />
              </div>
            )}

            <div className='flex flex-wrap items-center gap-2 sm:col-span-2'>
              <button
                type='submit'
                disabled={isRunning}
                className='inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60'
              >
                {isRunning ? (
                  <Loader2 size={15} className='animate-spin' />
                ) : (
                  <Sparkles size={15} />
                )}
                {isRunning ? 'Analyzing with AI...' : 'Run AI Second Opinion'}
              </button>

              {isRunning && (
                <button
                  type='button'
                  onClick={handleCancel}
                  className='inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-slate-600 dark:text-red-300 dark:hover:bg-red-950/30'
                >
                  <X size={15} />
                  Cancel
                </button>
              )}

              <button
                type='button'
                onClick={handleClearKey}
                className='inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
              >
                <Eraser size={14} />
                Clear saved key
              </button>

              {apiKey.trim() && (
                <span className='text-xs text-slate-500 dark:text-slate-400'>
                  Active key: {maskApiKey(apiKey)} ({storageMode})
                </span>
              )}
            </div>
          </form>

          {error && (
            <p
              role='alert'
              className='rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300'
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role='status'
              className='rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
            >
              {notice}
            </p>
          )}

          {opinion && (
            <div className='space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${VERDICT_BADGE_STYLES[opinion.verdict]}`}
                >
                  {VERDICT_LABELS[opinion.verdict]} ({opinion.confidence}%
                  confidence)
                </span>
                <span className='text-xs text-slate-500 dark:text-slate-400'>
                  {VISION_PROVIDER_LABELS[opinion.provider]} · {opinion.model}
                </span>
              </div>

              <p className='text-sm text-slate-800 dark:text-slate-200'>
                {opinion.summary}
              </p>

              {(opinion.mediaType || opinion.isEdited !== undefined) && (
                <div className='flex flex-wrap gap-2 text-xs font-semibold'>
                  {opinion.mediaType && (
                    <span className='rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300'>
                      Media:{' '}
                      {opinion.mediaType === 'DRAWING_OR_ILLUSTRATION'
                        ? 'Drawing / Illustration'
                        : opinion.mediaType === 'DIGITAL_GRAPHIC'
                          ? 'Digital Graphic'
                          : 'Photograph'}
                    </span>
                  )}
                  {opinion.isEdited !== undefined && (
                    <span
                      className={
                        opinion.isEdited
                          ? 'rounded-full border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-0.5 text-fuchsia-800 dark:border-fuchsia-800 dark:bg-fuchsia-950/50 dark:text-fuchsia-300'
                          : 'rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }
                    >
                      {opinion.isEdited
                        ? 'Edits / Manipulation Suspected'
                        : 'No Visual Edits Reported'}
                    </span>
                  )}
                </div>
              )}

              {opinion.editedAreas && opinion.editedAreas.length > 0 && (
                <div>
                  <p className='text-xs font-semibold uppercase tracking-wide text-fuchsia-700 dark:text-fuchsia-400'>
                    Suspected Edited Areas
                  </p>
                  <ul className='mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300'>
                    {opinion.editedAreas.map(area => (
                      <li key={area}>{area}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <p className='text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-400'>
                    Visual Artifacts
                  </p>
                  <ul className='mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300'>
                    {opinion.visualArtifacts.length > 0 ? (
                      opinion.visualArtifacts.map(item => (
                        <li key={item}>{item}</li>
                      ))
                    ) : (
                      <li>None identified</li>
                    )}
                  </ul>
                </div>

                <div>
                  <p className='text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400'>
                    Authenticity Cues
                  </p>
                  <ul className='mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300'>
                    {opinion.authenticityCues.length > 0 ? (
                      opinion.authenticityCues.map(item => (
                        <li key={item}>{item}</li>
                      ))
                    ) : (
                      <li>None identified</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
