import {
  Download,
  GitCompare,
  Grid2X2,
  History,
  RotateCcw,
  Scan,
  Trash2,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useI18n } from '@/common/I18n';
import { LanguageSelector } from '@/common/LanguageSelector';
import { ThemeToggle } from '@/common/ThemeToggle';

import { AiSecondOpinionPanel } from './AiSecondOpinionPanel';
import { type ComparedEntry, ComparisonPanel } from './ComparisonPanel';
import {
  type ForensicMapMode,
  ForensicVisualizations,
} from './ForensicVisualizations';
import { ImageDropzone } from './ImageDropzone';
import { MediaAndEditPanel } from './MediaAndEditPanel';
import { MetadataPanel } from './MetadataPanel';
import { MetricsDisplay } from './MetricsDisplay';
import { VerdictBadge } from './VerdictBadge';
import { analyzeImage, loadImageData } from './imageAnalyzer';
import { inspectImageMetadata } from './metadataInspector';
import {
  buildForensicReport,
  downloadForensicJson,
  downloadForensicMarkdown,
} from './reportExport';
import {
  SAMPLE_SUBJECT_GROUPS,
  type SampleCase,
  type SampleCategory,
  sampleAssetUrl,
} from './sampleCatalog';
import { useImageAnalysis } from './useImageAnalysis';

type LabFilter = 'all' | 'real-ai' | 'edited' | 'drawing';

const CATEGORY_BADGE_STYLES: Record<
  SampleCategory,
  { badge: string; border: string; header: string }
> = {
  real: {
    badge: 'bg-emerald-600/90 text-white',
    border: 'hover:border-emerald-500',
    header: 'text-emerald-700 dark:text-emerald-400',
  },
  ai: {
    badge: 'bg-red-600/90 text-white',
    border: 'hover:border-red-500',
    header: 'text-red-700 dark:text-red-400',
  },
  edited: {
    badge: 'bg-fuchsia-600/90 text-white',
    border: 'hover:border-fuchsia-500',
    header: 'text-fuchsia-700 dark:text-fuchsia-400',
  },
  drawing: {
    badge: 'bg-indigo-600/90 text-white',
    border: 'hover:border-indigo-500',
    header: 'text-indigo-700 dark:text-indigo-400',
  },
};

async function fetchSampleAsFile(fileName: string): Promise<File | null> {
  const res = await fetch(sampleAssetUrl(fileName));
  if (!res.ok) return null;
  const blob = await res.blob();
  return new File([blob], fileName, {
    type: blob.type || 'image/jpeg',
  });
}

async function analyzeFileQuick(
  file: File,
  label: string,
): Promise<ComparedEntry> {
  const [loaded, buffer] = await Promise.all([
    loadImageData(file),
    file.arrayBuffer(),
  ]);
  const metadata = inspectImageMetadata(buffer, {
    mimeType: file.type,
    fileSizeBytes: file.size,
    originalWidth: loaded.originalWidth,
    originalHeight: loaded.originalHeight,
  });
  const result = analyzeImage(
    loaded.imageData,
    loaded.resavedImageData,
    metadata,
  );
  return {
    filename: file.name,
    label,
    previewUrl: loaded.objectUrl,
    result,
    file,
  };
}

export const DetectorPage: React.FC = () => {
  const { t } = useI18n();
  const {
    state,
    history,
    analyse,
    setAiOpinion,
    selectHistoryItem,
    reset,
    clearHistory,
  } = useImageAnalysis();

  const [labFilter, setLabFilter] = useState<LabFilter>('all');
  const [comparison, setComparison] = useState<{
    left: ComparedEntry;
    right: ComparedEntry;
  } | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [requestedMapMode, setRequestedMapMode] =
    useState<ForensicMapMode | null>(null);

  const comparisonUrlsRef = useRef<string[]>([]);
  const vizSectionRef = useRef<HTMLDivElement>(null);

  const clearComparison = useCallback(() => {
    for (const url of comparisonUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    comparisonUrlsRef.current = [];
    setComparison(null);
  }, []);

  useEffect(() => {
    return () => {
      for (const url of comparisonUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      comparisonUrlsRef.current = [];
    };
  }, []);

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
    const file = await fetchSampleAsFile(fileName);
    if (!file) return;
    setRequestedMapMode(null);
    analyse(file);
  };

  const handleCompareCases = async (
    leftCase: SampleCase,
    rightCase: SampleCase,
  ) => {
    setIsComparing(true);
    try {
      const [leftFile, rightFile] = await Promise.all([
        fetchSampleAsFile(leftCase.fileName),
        fetchSampleAsFile(rightCase.fileName),
      ]);
      if (!leftFile || !rightFile) return;

      const [leftEntry, rightEntry] = await Promise.all([
        analyzeFileQuick(leftFile, leftCase.label),
        analyzeFileQuick(rightFile, rightCase.label),
      ]);

      for (const url of comparisonUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      comparisonUrlsRef.current = [leftEntry.previewUrl, rightEntry.previewUrl];
      setComparison({ left: leftEntry, right: rightEntry });
      if (
        typeof window !== 'undefined' &&
        typeof window.scrollTo === 'function'
      ) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setIsComparing(false);
    }
  };

  const handleJumpToEditMap = () => {
    setRequestedMapMode('tampering');
    vizSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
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

  const visibleCategories: SampleCategory[] =
    labFilter === 'all'
      ? ['real', 'ai', 'edited', 'drawing']
      : labFilter === 'real-ai'
        ? ['real', 'ai']
        : labFilter === 'edited'
          ? ['real', 'edited']
          : ['real', 'drawing'];

  return (
    <main className='min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100'>
      {/* Header */}
      <header className='relative sticky top-0 z-10 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90'>
        <div className='mx-auto flex max-w-5xl items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <Scan size={22} className='text-sky-500' />
            <div>
              <h1 className='text-base font-bold leading-tight'>
                {t('app.title')}
              </h1>
              <p className='hidden text-xs text-slate-500 dark:text-slate-400 sm:block'>
                {t('app.subtitle')}
              </p>
            </div>
          </div>
          <nav
            className='ml-auto flex items-center gap-2'
            aria-label='Paulo project navigation'
          >
            <details className='relative'>
              <summary
                className='inline-flex h-10 w-10 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-slate-300 text-slate-700 lg:w-auto lg:px-3 dark:border-slate-600 dark:text-slate-200'
                aria-label='Open project navigation'
                title='Projects'
              >
                <Grid2X2 aria-hidden='true' size={16} />
                <span className='hidden text-xs font-bold lg:inline'>
                  Projects
                </span>
              </summary>
              <div className='absolute right-0 z-50 mt-2 w-44 rounded-xl border border-slate-300 bg-white p-2 text-slate-950 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-white'>
                <a
                  className='block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  href='/'
                >
                  Profile
                </a>
                <a
                  className='block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  href='/curriculum-tools/'
                >
                  CV Tools
                </a>
                <a
                  className='block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  href='/blog/en/'
                >
                  Blog
                </a>
              </div>
            </details>

            {state.status !== 'idle' && (
              <button
                type='button'
                onClick={reset}
                className='flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              >
                <RotateCcw size={14} />
                {t('action.reset')}
              </button>
            )}
            <LanguageSelector />
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <div className='mx-auto max-w-5xl p-4 sm:p-6'>
        {/* Side-by-Side Comparison Panel */}
        {isComparing && (
          <div className='mb-6 flex items-center justify-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200'>
            <div className='h-5 w-5 animate-spin rounded-full border-2 border-sky-300 border-t-sky-600' />
            Running local pixel forensics on both images...
          </div>
        )}

        {comparison && (
          <ComparisonPanel
            left={comparison.left}
            right={comparison.right}
            onInspect={entry => {
              analyse(entry.file);
              clearComparison();
            }}
            onClose={clearComparison}
          />
        )}

        {/* Upload area (shown when idle or on error) */}
        {(state.status === 'idle' || state.status === 'error') && (
          <section className='grid gap-6'>
            <div className='text-center'>
              <h2 className='text-2xl font-bold tracking-tight'>
                {t('home.title')}
              </h2>
              <p className='mt-2 text-slate-600 dark:text-slate-400'>
                {t('home.description')}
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
                    <strong>Photo vs Drawing Check:</strong> Measures flat-fill
                    coverage, quantized color &amp; luminance concentration,
                    bimodal ink/vector edges, and smooth-region sensor noise to
                    separate drawings/illustrations from real camera photos.
                  </li>
                  <li>
                    <strong>Edit &amp; Tampering Localization:</strong> Combines
                    edge-normalized ELA z-scores and local noise discontinuities
                    across a block grid to pinpoint and highlight edited or
                    spliced regions directly on the image.
                  </li>
                  <li>
                    <strong>β (Spectral Slope) &amp; χ (Checkerboard):</strong>{' '}
                    Verifies natural 1/f^β light falloff and checks for periodic
                    GAN/diffusion upsampling grids in the 2D FFT spectrum.
                  </li>
                  <li>
                    <strong>EXIF / C2PA &amp; Software Provenance:</strong>{' '}
                    Inspects raw bytes for camera headers, Content Credentials,
                    AI generator tags, photo-editing software, and illustration
                    tool markers.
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
                illustrationAnalysis={state.result.illustrationAnalysis}
                tamperingAnalysis={state.result.tamperingAnalysis}
                onInspectEdits={handleJumpToEditMap}
              />

              {/* Photo vs Drawing + Edit & Tampering summary cards */}
              <MediaAndEditPanel
                result={state.result}
                onJumpToEditMap={handleJumpToEditMap}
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

              {/* Interactive Forensic Visualizations (Edit Localization / Gradient PCA / ELA / 2D FFT) */}
              <ForensicVisualizations
                result={state.result}
                previewUrl={state.previewUrl}
                requestedMode={requestedMapMode}
                sectionRef={vizSectionRef}
              />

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

        {/* Interactive Forensic Laboratory (24 curated cases: Real, Similar AI, Edited, Drawing) */}
        <section className='mt-12 rounded-2xl border border-slate-200 bg-white/70 p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/60'>
          <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h2 className='text-lg font-bold'>
                Interactive Forensic Laboratory
              </h2>
              <p className='text-xs text-slate-500 dark:text-slate-400'>
                Matched real pre-AI photos, similar AI twins, locally edited
                photos, and drawings ({SAMPLE_SUBJECT_GROUPS.length * 4}{' '}
                verified cases across {SAMPLE_SUBJECT_GROUPS.length} subjects)
              </p>
            </div>

            <div
              role='group'
              aria-label='Filter laboratory cases'
              className='flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800'
            >
              {(
                [
                  { id: 'all', label: 'All (4 types)' },
                  { id: 'real-ai', label: 'Real vs Similar AI' },
                  { id: 'edited', label: 'Real vs Edited' },
                  { id: 'drawing', label: 'Photo vs Drawing' },
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type='button'
                  onClick={() => setLabFilter(tab.id)}
                  className={[
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                    labFilter === tab.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className='space-y-8'>
            {SAMPLE_SUBJECT_GROUPS.map(group => (
              <div
                key={group.id}
                className='border-t border-slate-200/80 pt-6 first:border-0 first:pt-0 dark:border-slate-800'
              >
                <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
                  <div>
                    <h3 className='text-sm font-bold text-slate-900 dark:text-slate-100'>
                      {group.title}
                    </h3>
                    <p className='text-xs text-slate-500 dark:text-slate-400'>
                      {group.subtitle}
                    </p>
                  </div>

                  <div className='flex flex-wrap gap-2'>
                    <button
                      type='button'
                      onClick={() =>
                        handleCompareCases(group.cases.real, group.cases.ai)
                      }
                      className='inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-500 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400'
                    >
                      <GitCompare size={12} />
                      Compare Real vs AI
                    </button>
                    <button
                      type='button'
                      onClick={() =>
                        handleCompareCases(group.cases.real, group.cases.edited)
                      }
                      className='inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-fuchsia-500 hover:text-fuchsia-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-fuchsia-400'
                    >
                      <GitCompare size={12} />
                      Compare Real vs Edited
                    </button>
                  </div>
                </div>

                <div
                  className={[
                    'grid gap-3',
                    visibleCategories.length === 4
                      ? 'grid-cols-2 lg:grid-cols-4'
                      : 'grid-cols-2',
                  ].join(' ')}
                >
                  {visibleCategories.map(category => {
                    const item = group.cases[category];
                    const style = CATEGORY_BADGE_STYLES[category];
                    return (
                      <button
                        key={item.id}
                        type='button'
                        onClick={() => handleSampleClick(item.fileName)}
                        className={`group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition ${style.border} dark:border-slate-700 dark:bg-slate-900`}
                      >
                        <div className='relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800'>
                          <img
                            src={sampleAssetUrl(item.fileName)}
                            alt={item.alt}
                            loading='lazy'
                            className='h-full w-full object-cover transition group-hover:scale-105'
                          />
                          <span
                            className={`absolute bottom-1.5 right-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm ${style.badge}`}
                          >
                            {item.label}
                          </span>
                        </div>
                        <div className='p-2.5'>
                          <p
                            className={`text-[11px] font-bold uppercase tracking-wider ${style.header}`}
                          >
                            {item.label}
                          </p>
                          <p className='mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300'>
                            {item.description}
                          </p>
                          <p className='mt-1 truncate text-[10px] text-slate-400 dark:text-slate-500'>
                            {item.provenance}
                          </p>
                        </div>
                      </button>
                    );
                  })}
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
