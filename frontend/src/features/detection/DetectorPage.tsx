import { RotateCcw, Scan } from 'lucide-react';
import React from 'react';

import { ThemeToggle } from '@/common/ThemeToggle';

import { GradientHeatmap } from './GradientHeatmap';
import { ImageDropzone } from './ImageDropzone';
import { MetricsDisplay } from './MetricsDisplay';
import { VerdictBadge } from './VerdictBadge';
import { useImageAnalysis } from './useImageAnalysis';

export const DetectorPage: React.FC = () => {
  const { state, analyse, reset } = useImageAnalysis();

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
                Gradient field PCA · Frequency domain analysis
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
                Upload a photo and let the algorithm analyse gradient statistics
                and spectral properties to determine if it&apos;s AI-generated.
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
                  The detector uses multiple independent signals derived
                  entirely from the image pixel data — no AI model required.
                </p>
                <ul className='list-disc space-y-1 pl-4'>
                  <li>
                    <strong>β (Spectral Slope)</strong> — Natural photographs
                    follow a 1/f² power-law (β ≈ 2). AI models violate this.
                  </li>
                  <li>
                    <strong>χ (Checkerboard Stat)</strong> — Detects periodic
                    upsampling artifacts common in GANs and Diffusion models.
                  </li>
                  <li>
                    <strong>ρ (Anisotropy)</strong> — Physical light creates
                    directional edges (ρ &gt; 1.15). AI images often show
                    isotropic noise.
                  </li>
                  <li>
                    <strong>ELA (Error Level)</strong> — Measures pixel
                    difference after re-saving as JPEG. Discrepancies reveal
                    synthetic regions.
                  </li>
                  <li>
                    <strong>SNR (Noise)</strong> — AI images often have
                    "mathematically perfect" or clean noise profiles compared to
                    physical sensors.
                  </li>
                </ul>
                <p className='text-xs text-slate-400 dark:text-slate-500 italic mt-2'>
                  All processing happens in your browser — your image is never
                  uploaded to any server.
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
              Analysing image…
            </p>
          </div>
        )}

        {/* Results */}
        {state.status === 'done' && (
          <div className='grid gap-6 lg:grid-cols-[1fr_18rem]'>
            {/* Left column */}
            <div className='grid gap-6'>
              {/* Verdict */}
              <VerdictBadge verdict={state.result.verdict} />

              {/* Metrics */}
              <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
                <MetricsDisplay result={state.result} />
              </div>

              {/* Gradient heatmap */}
              <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
                <h3 className='mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
                  Gradient Magnitude Heatmap
                </h3>
                <div className='aspect-video w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800'>
                  <GradientHeatmap
                    magnitude={state.result.gradientMagnitude}
                    width={state.result.width}
                    height={state.result.height}
                  />
                </div>
                <p className='mt-2 text-xs text-slate-400 dark:text-slate-500'>
                  Purple = low gradient · Yellow = high gradient
                </p>
              </div>

              {/* Analyse another */}
              <ImageDropzone onFile={analyse} />
            </div>

            {/* Right column — image preview */}
            <aside className='grid gap-4'>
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
            </aside>
          </div>
        )}

        {/* Sample Images Section */}
        <section className='mt-12 rounded-2xl border border-slate-200 bg-white/50 p-6 dark:border-slate-800 dark:bg-slate-900/50'>
          <div className='flex items-center justify-between mb-6'>
            <h2 className='text-lg font-bold'>
              Interactive Forensic Laboratory
            </h2>
            <p className='text-xs text-slate-500'>
              Subject-based comparison suite
            </p>
          </div>

          <div className='space-y-8'>
            {[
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
            ].map(subject => (
              <div
                key={subject}
                className='border-t border-slate-100 pt-6 first:border-0 first:pt-0 dark:border-slate-800'
              >
                <div className='flex items-center gap-2 mb-4'>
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
                            onClick={async () => {
                              const res = await fetch(
                                `/samples/all/${fileName}`,
                              );
                              const blob = await res.blob();
                              const file = new File([blob], fileName, {
                                type: 'image/jpeg',
                              });
                              analyse(file);
                            }}
                            className='group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800'
                          >
                            <img
                              src={`/samples/all/${fileName}`}
                              alt={`${subject} real ${num}`}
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
                            onClick={async () => {
                              const res = await fetch(
                                `/samples/all/${fileName}`,
                              );
                              const blob = await res.blob();
                              const file = new File([blob], fileName, {
                                type: 'image/jpeg',
                              });
                              analyse(file);
                            }}
                            className='group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-red-500 dark:border-slate-700 dark:bg-slate-800'
                          >
                            <img
                              src={`/samples/all/${fileName}`}
                              alt={`${subject} AI ${num}`}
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
