import { ArrowRight, GitCompare, X } from 'lucide-react';
import React from 'react';

import type { AnalysisResult } from './types';

export interface ComparedEntry {
  filename: string;
  label: string;
  previewUrl: string;
  result: AnalysisResult;
  file: File;
}

interface ComparisonPanelProps {
  left: ComparedEntry;
  right: ComparedEntry;
  onInspect: (entry: ComparedEntry) => void;
  onClose: () => void;
}

const VERDICT_SHORT: Record<AnalysisResult['verdict'], string> = {
  REAL: 'Real Photo',
  REAL_COMPRESSED: 'Real (Compressed)',
  REAL_HIGH_TEXTURE: 'Real (High Texture)',
  EDITED: 'Edited Photo',
  DRAWING: 'Drawing / Art',
  AI_GENERATED: 'AI-Generated',
  SUSPICIOUS: 'Suspicious',
  POSSIBLE_AI: 'Possible AI',
};

const MEDIA_SHORT = {
  PHOTOGRAPH: 'Photograph',
  HYBRID_GRAPHIC: 'Hybrid Graphic',
  ILLUSTRATION_OR_DRAWING: 'Drawing / Illustration',
} as const;

export const ComparisonPanel: React.FC<ComparisonPanelProps> = ({
  left,
  right,
  onInspect,
  onClose,
}) => {
  const rows: Array<{
    metric: string;
    a: string;
    b: string;
    note?: string;
  }> = [
    {
      metric: 'Verdict',
      a: VERDICT_SHORT[left.result.verdict],
      b: VERDICT_SHORT[right.result.verdict],
    },
    {
      metric: 'AI Likelihood',
      a: `${left.result.aiLikelihood}%`,
      b: `${right.result.aiLikelihood}%`,
      note: `${right.result.aiLikelihood - left.result.aiLikelihood >= 0 ? '+' : ''}${right.result.aiLikelihood - left.result.aiLikelihood}%`,
    },
    {
      metric: 'Media Type',
      a: `${MEDIA_SHORT[left.result.illustrationAnalysis.classification]} (${left.result.illustrationAnalysis.drawingLikelihood}%)`,
      b: `${MEDIA_SHORT[right.result.illustrationAnalysis.classification]} (${right.result.illustrationAnalysis.drawingLikelihood}%)`,
    },
    {
      metric: 'Localized Edits',
      a: left.result.tamperingAnalysis.isEdited
        ? `${left.result.tamperingAnalysis.regions.length} region(s) (${left.result.tamperingAnalysis.editLikelihood}%)`
        : `None (${left.result.tamperingAnalysis.editLikelihood}%)`,
      b: right.result.tamperingAnalysis.isEdited
        ? `${right.result.tamperingAnalysis.regions.length} region(s) (${right.result.tamperingAnalysis.editLikelihood}%)`
        : `None (${right.result.tamperingAnalysis.editLikelihood}%)`,
    },
    {
      metric: 'Spectral Slope (β)',
      a: left.result.frequencyMetrics.spectralSlope.toFixed(2),
      b: right.result.frequencyMetrics.spectralSlope.toFixed(2),
    },
    {
      metric: 'Anisotropy (ρ)',
      a: left.result.gradientMetrics.anisotropy.toFixed(2),
      b: right.result.gradientMetrics.anisotropy.toFixed(2),
    },
    {
      metric: 'ELA Mean Error',
      a: left.result.elaMetrics.meanError.toFixed(2),
      b: right.result.elaMetrics.meanError.toFixed(2),
    },
    {
      metric: 'Provenance / Tags',
      a:
        left.result.metadata?.aiGeneratorHints.join(', ') ||
        (left.result.metadata?.cameraMake
          ? `EXIF: ${left.result.metadata.cameraMake} ${left.result.metadata.cameraModel ?? ''}`.trim()
          : left.result.metadata?.hasC2pa
            ? 'C2PA present'
            : 'No AI tags'),
      b:
        right.result.metadata?.aiGeneratorHints.join(', ') ||
        (right.result.metadata?.cameraMake
          ? `EXIF: ${right.result.metadata.cameraMake} ${right.result.metadata.cameraModel ?? ''}`.trim()
          : right.result.metadata?.hasC2pa
            ? 'C2PA present'
            : 'No AI tags'),
    },
  ];

  return (
    <section
      aria-label='Side-by-side forensic comparison'
      className='mb-6 rounded-2xl border-2 border-sky-300 bg-white p-5 shadow-sm dark:border-sky-800 dark:bg-slate-900'
    >
      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          <GitCompare size={18} className='text-sky-500' />
          <div>
            <h2 className='text-base font-bold'>
              Side-by-Side Forensic Comparison
            </h2>
            <p className='text-xs text-slate-500 dark:text-slate-400'>
              Comparing pixel physics, media type, edit hotspots, and metadata
              provenance
            </p>
          </div>
        </div>
        <button
          type='button'
          onClick={onClose}
          className='inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'
        >
          <X size={14} />
          Close Comparison
        </button>
      </div>

      {/* Two Visual Cards with live edit bounding boxes */}
      <div className='grid gap-4 sm:grid-cols-2'>
        {[left, right].map(entry => (
          <div
            key={entry.filename}
            className='rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50'
          >
            <div className='mb-2 flex items-center justify-between gap-2'>
              <div className='min-w-0'>
                <p className='text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400'>
                  {entry.label}
                </p>
                <p className='truncate font-mono text-xs text-slate-600 dark:text-slate-300'>
                  {entry.filename}
                </p>
              </div>
              <button
                type='button'
                onClick={() => onInspect(entry)}
                className='inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-sky-700'
              >
                Inspect Full
                <ArrowRight size={12} />
              </button>
            </div>

            <div className='relative flex items-center justify-center overflow-hidden rounded-lg bg-slate-900'>
              <div
                className='relative max-h-60 w-full'
                style={{
                  aspectRatio: `${entry.result.width} / ${entry.result.height}`,
                }}
              >
                <img
                  src={entry.previewUrl}
                  alt={entry.label}
                  className='h-full w-full object-contain'
                />
                {entry.result.tamperingAnalysis.isEdited &&
                  entry.result.tamperingAnalysis.regions.map(region => (
                    <div
                      key={region.id}
                      style={{
                        left: `${region.x * 100}%`,
                        top: `${region.y * 100}%`,
                        width: `${region.width * 100}%`,
                        height: `${region.height * 100}%`,
                      }}
                      className='pointer-events-none absolute rounded border-2 border-fuchsia-400 bg-fuchsia-500/20'
                    >
                      <span className='absolute -top-4 left-0 rounded bg-fuchsia-600 px-1 font-mono text-[9px] font-bold text-white'>
                        #{region.id}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            <div className='mt-2 flex flex-wrap items-center justify-between gap-2 text-xs'>
              <span className='font-bold'>
                {VERDICT_SHORT[entry.result.verdict]}
              </span>
              <span className='font-mono text-slate-600 dark:text-slate-300'>
                AI {entry.result.aiLikelihood}% · Drawing{' '}
                {entry.result.illustrationAnalysis.drawingLikelihood}% · Edit{' '}
                {entry.result.tamperingAnalysis.editLikelihood}%
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Forensic Delta Table */}
      <div className='mt-4 overflow-x-auto'>
        <table className='w-full text-left text-xs'>
          <thead>
            <tr className='border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:text-slate-400'>
              <th className='py-2 pr-3'>Signal</th>
              <th className='py-2 px-3'>{left.label}</th>
              <th className='py-2 pl-3'>{right.label}</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-slate-100 dark:divide-slate-800'>
            {rows.map(row => (
              <tr key={row.metric}>
                <td className='py-2 pr-3 font-semibold text-slate-700 dark:text-slate-300'>
                  {row.metric}
                </td>
                <td className='py-2 px-3 font-mono text-slate-800 dark:text-slate-200'>
                  {row.a}
                </td>
                <td className='py-2 pl-3 font-mono text-slate-800 dark:text-slate-200'>
                  {row.b}
                  {row.note ? (
                    <span className='ml-1.5 text-[10px] text-slate-500'>
                      ({row.note})
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
