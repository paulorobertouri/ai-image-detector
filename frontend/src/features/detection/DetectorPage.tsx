import { Download, History, RotateCcw, Scan, Trash2 } from 'lucide-react';
import React, { useEffect } from 'react';

import { ThemeToggle } from '@/common/ThemeToggle';

import { AiSecondOpinionPanel } from './AiSecondOpinionPanel';
import { ForensicVisualizations } from './ForensicVisualizations';
import { ImageDropzone } from './ImageDropzone';
import { MetadataPanel } from './MetadataPanel';
import { MetricsDisplay } from './MetricsDisplay';
import { VerdictBadge } from './VerdictBadge';
import {
  buildForensicReport,
  downloadForensicJson,
  downloadForensicMarkdown,
} from './reportExport';
import { useImageAnalysis } from './useImageAnalysis';

const SAMPLE_SUBJECTS = [
  'cat',
  'dog',
  'person',
  'flower',
  'landscape',
  'city',
  'food',
  'car',
  'bird',
  'book',
] as const;

const sampleAssetUrl = (fileName: string) =>
  `${import.meta.env.BASE_URL}samples/all/${fileName}`;

export const DetectorPage: React.FC = () => {
  const {
    state,
    history,
    analyse,
    setAiOpinion,
    selectHistoryItem,
    reset,
    clearHistory,
  } = useImageAnalysis();

  // Allow pasting images directly from clipboard (Ctrl+V / Cmd+V)
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = item.type.split('/')[1] || 'png';
            const file = new File([blob], `pasted-image.${ext}`, {
              type: item.type,
            });
            analyse(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [analyse]);

  const handleSampleClick = async (fileName: string) => {
    const res = await fetch(sampleAssetUrl(fileName));
    if (!res.ok) return;
    const blob = await res.blob();
    const file = new File([blob], fileName, {
      type: blob.type || 'image/jpeg',
    });
    analyse(file);
  };

  const handleExportJson = () => {
    if (state.status !== 'done') return;
    const report = buildForensicReport(
      state.filename,
      state.result,
      state.aiOpinion,
    );
    downloadForensicJson(report);
  };

  const handleExportMarkdown = () => {
    if (state.status !== 'done') return;
    const report = buildForensicReport(
      state.filename,
      state.result,
      state.aiOpinion,
    );
    downloadForensicMarkdown(report);
  };

  return (
    <main className='min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100'>
      {/* Header */}
      <header className='sticky top-0 z-10 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80'>
        <div className='mx-auto flex max-w-5xl items-center justify-between gap-4'>
          <div className='flex items-center gap-2'>
            <Scan size={22} className='text-sky-500' />
            <div>
              <h1 className='text-base font-bold leading-tight'>
                AI Image Detector
              </h1>
              <p className='hidden text-xs text-slate-500 dark:text-slate-400 sm:block'>
                Gradient field PCA · 2D FFT · ELA · EXIF/C2PA · Optional AI
                Vision
              </p>
            </div>
          </div>
          <div className='flex items-center gap-2'>
            {state.status !== 'idle' && (
              <button
                type='button'
                onClick={reset}
                className='flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className='mx-auto max-w-5xl p-4 sm:p-6'>
        {/* Upload area (shown when idle or on error) */}
        {(state.status === 'idle' || state.status === 'error') && (
          <section className='grid gap-6'>
            <div className='text-center'>
              <h2 className='text-2xl font-bold tracking-tight'>
                Detect AI-Generated Images
              </h2>
              <p className='mt-2 text-slate-600 dark:text-slate-400'>
                Upload, drop, or paste (Ctrl+V) a photo to run local pixel
                forensics, EXIF/C2PA inspection, and optional multimodal AI
                verification.
              </p>
            </div>

            <ImageDropzone onFile={analyse} />

            {state.status === 'error' && (
              <div
                role='alert'
                className='rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-700 dark:bg-red-950/30 dark:text-red-300'
              >
                <strong>Error:</strong> {state.message}
              </div>
            )}

            {/* Interpretation guide */}
            <details className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
              <summary className='cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200'>
                How does it work?
              </summary>
              <div className='mt-3 grid gap-2 text-sm text-slate-600 dark:text-slate-400'>
                <p>
                  The core detector runs 100% locally in your browser using
                  independent pixel statistics and binary metadata inspection
                  (no server or API key required):
                </p>
                <ul className='list-disc space-y-1 pl-4'>
                  <li>
                    <strong>β (Spectral Slope):</strong> Natural photographs
                    follow a 1/f² power-law (β ≈ 2). AI models often deviate.
                  </li>
                  <li>
                    <strong>χ (Checkerboard Stat):</strong> Detects periodic
                    upsampling artifacts common in GANs and diffusion decoders.
                  </li>
                  <li>
                    <strong>ρ (Anisotropy):</strong> Physical light creates
                    directional edges (ρ &gt; 1.15). Synthetic textures can look
                    overly isotropic.
                  </li>
                  <li>
                    <strong>ELA (Error Level Analysis):</strong> Measures pixel
                    differences after 90% JPEG re-compression to expose
                    mismatched regions.
                  </li>
                  <li>
                    <strong>EXIF / C2PA Metadata:</strong> Inspects raw file
                    bytes for camera headers, Content Credentials, and embedded
                    AI generator tags.
                  </li>
                </ul>
                <p className='mt-2 text-xs italic text-slate-500 dark:text-slate-400'>
                  Images never leave your browser unless you explicitly run the
                  optional AI Vision Second Opinion.
                </p>
              </div>
            </details>
          </section>
        )}

        {/* Loading spinner */}
        {state.status === 'loading' && (
          <div className='flex flex-col items-center justify-center gap-4 py-24'>
            <div className='h-12 w-12 animate-spin rounded-full border-4 border-sky-200 border-t-sky-500' />
            <p className='text-slate-600 dark:text-slate-400'>
              Analysing image...
            </p>
          </div>
        )}

        {/* Results */}
        {state.status === 'done' && (
          <div className='grid gap-6 lg:grid-cols-[1fr_19rem]'>
            {/* Left column */}
            <div className='grid gap-6'>
              <VerdictBadge
                verdict={state.result.verdict}
                aiLikelihood={state.result.aiLikelihood}
              />

              {/* Export toolbar */}
              <div className='flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900'>
                <span className='truncate text-xs font-semibold text-slate-600 dark:text-slate-300'>
                  File: <span className='font-mono'>{state.filename}</span>
                </span>
                <div className='flex flex-wrap gap-2'>
                  <button
                    type='button'
                    onClick={handleExportJson}
                    className='inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  >
                    <Download size={13} />
                    Export JSON
                  </button>
                  <button
                    type='button'
                    onClick={handleExportMarkdown}
                    className='inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  >
                    <Download size={13} />
                    Export Markdown
                  </button>
                </div>
              </div>

              {/* Optional Multimodal AI Vision Second Opinion */}
              <AiSecondOpinionPanel
                file={state.file}
                result={state.result}
                opinion={state.aiOpinion}
                onOpinion={setAiOpinion}
              />

              {/* Metrics */}
              <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
                <MetricsDisplay result={state.result} />
              </div>

              {/* Interactive Forensic Visualizations (Gradient PCA / ELA / 2D FFT) */}
              <ForensicVisualizations result={state.result} />

              {/* Analyse another */}
              <ImageDropzone onFile={analyse} />
            </div>

            {/* Right column: preview, physical tests, metadata */}
            <aside className='grid content-start gap-4'>
              <div className='rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900'>
                <h3 className='mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
                  Uploaded Image
                </h3>
                <img
                  src={state.previewUrl}
                  alt='Uploaded image for analysis'
                  className='w-full rounded-xl object-contain'
                />
                <p className='mt-2 text-xs text-slate-400 dark:text-slate-500'>
                  Analysed at {state.result.width}×{state.result.height}px
                </p>
              </div>

              {/* Physical tests summary */}
              <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
                <h3 className='mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
                  Physical Tests
                </h3>
                <TestPill
                  label='Light Consistency (β)'
                  pass={state.result.physicalTests.lightConsistency}
                />
                <TestPill
                  label='No Checkerboarding (χ)'
                  pass={state.result.physicalTests.noCheckerboarding}
                />
                <TestPill
                  label='Gradient Structure (ρ)'
                  pass={state.result.physicalTests.gradientStructure}
                />
                <TestPill
                  label='Frequency Normal (η)'
                  pass={state.result.physicalTests.frequencyNormal}
                />
              </div>

              {/* Metadata & Provenance */}
              {state.result.metadata && (
                <MetadataPanel metadata={state.result.metadata} />
              )}
            </aside>
          </div>
        )}

        {/* Session Analysis History */}
        {history.length > 0 && (
          <section className='mt-8 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900'>
            <div className='mb-3 flex items-center justify-between gap-2'>
              <h2 className='flex items-center gap-1.5 text-sm font-bold'>
                <History size={15} className='text-sky-500' />
                Session History ({history.length})
              </h2>
              <button
                type='button'
                onClick={clearHistory}
                className='inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 dark:text-red-400'
              >
                <Trash2 size={13} />
                Clear history
              </button>
            </div>
            <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6'>
              {history.map(item => (
                <button
                  key={item.id}
                  type='button'
                  onClick={() => selectHistoryItem(item.id)}
                  className='group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:border-sky-500 dark:border-slate-700 dark:bg-slate-800'
                >
                  <div className='aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-700'>
                    <img
                      src={item.previewUrl}
                      alt={item.filename}
                      className='h-full w-full object-cover transition group-hover:scale-105'
                    />
                  </div>
                  <div className='p-2'>
                    <p className='truncate text-[11px] font-semibold'>
                      {item.filename}
                    </p>
                    <p className='text-[10px] font-mono text-slate-500 dark:text-slate-400'>
                      {item.verdict} · {item.aiLikelihood}%
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sample Images Section */}
        <section className='mt-12 rounded-2xl border border-slate-200 bg-white/50 p-6 dark:border-slate-800 dark:bg-slate-900/50'>
          <div className='mb-6 flex items-center justify-between'>
            <h2 className='text-lg font-bold'>
              Interactive Forensic Laboratory
            </h2>
            <p className='text-xs text-slate-500'>
              Subject-based comparison suite
            </p>
          </div>

          <div className='space-y-8'>
            {SAMPLE_SUBJECTS.map(subject => (
              <div
                key={subject}
                className='border-t border-slate-100 pt-6 first:border-0 first:pt-0 dark:border-slate-800'
              >
                <div className='mb-4 flex items-center gap-2'>
                  <h3 className='text-sm font-bold capitalize text-slate-900 dark:text-slate-100'>
                    {subject}s
                  </h3>
                  <div className='h-px flex-1 bg-slate-100 dark:bg-slate-800' />
                </div>

                <div className='grid grid-cols-2 gap-6'>
                  {/* Real Column */}
                  <div>
                    <p className='mb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400'>
                      Authentic Photography
                    </p>
                    <div className='grid grid-cols-2 gap-2'>
                      {[1, 2].map(num => {
                        const fileName = `${subject}_real_000${num}.jpg`;
                        return (
                          <button
                            key={fileName}
                            type='button'
                            onClick={() => handleSampleClick(fileName)}
                            className='group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800'
                          >
                            <img
                              src={sampleAssetUrl(fileName)}
                              alt={`${subject} real ${num}`}
                              loading='lazy'
                              className='h-full w-full object-cover transition group-hover:scale-110'
                              onError={e =>
                                (e.currentTarget.parentElement!.style.display =
                                  'none')
                              }
                            />
                            <div className='absolute bottom-1 right-1 rounded bg-emerald-500/80 px-1 text-[8px] font-bold text-white'>
                              REAL
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* AI Column */}
                  <div>
                    <p className='mb-2 text-[10px] font-bold uppercase tracking-widest text-red-600 dark:text-red-400'>
                      Synthetic Generation
                    </p>
                    <div className='grid grid-cols-2 gap-2'>
                      {[1, 2].map(num => {
                        const fileName = `${subject}_ai_000${num}.jpg`;
                        return (
                          <button
                            key={fileName}
                            type='button'
                            onClick={() => handleSampleClick(fileName)}
                            className='group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-red-500 dark:border-slate-700 dark:bg-slate-800'
                          >
                            <img
                              src={sampleAssetUrl(fileName)}
                              alt={`${subject} AI ${num}`}
                              loading='lazy'
                              className='h-full w-full object-cover transition group-hover:scale-110'
                              onError={e =>
                                (e.currentTarget.parentElement!.style.display =
                                  'none')
                              }
                            />
                            <div className='absolute bottom-1 right-1 rounded bg-red-500/80 px-1 text-[8px] font-bold text-white'>
                              AI
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

const TestPill: React.FC<{ label: string; pass: boolean }> = ({
  label,
  pass,
}) => (
  <div className='mb-2 flex items-center justify-between gap-2 text-sm'>
    <span className='text-slate-700 dark:text-slate-300'>{label}</span>
    <span
      className={[
        'rounded-full px-2 py-0.5 text-xs font-semibold',
        pass
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
      ].join(' ')}
    >
      {pass ? 'PASS' : 'FAIL'}
    </span>
  </div>
);
