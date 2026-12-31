import { Camera, Palette, Scissors, ShieldCheck } from 'lucide-react';
import React from 'react';

import type { AnalysisResult } from './types';

interface MediaAndEditPanelProps {
  result: AnalysisResult;
  onJumpToEditMap?: () => void;
}

export const MediaAndEditPanel: React.FC<MediaAndEditPanelProps> = ({
  result,
  onJumpToEditMap,
}) => {
  const { illustrationAnalysis: ill, tamperingAnalysis: tamp } = result;

  const mediaBadgeClass = ill.isDrawing
    ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
    : ill.classification === 'HYBRID_GRAPHIC'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';

  const mediaLabel = ill.isDrawing
    ? 'Drawing / Illustration'
    : ill.classification === 'HYBRID_GRAPHIC'
      ? 'Hybrid Graphic'
      : 'Photograph';

  const editBadgeClass = tamp.isEdited
    ? 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-950 dark:text-fuchsia-300'
    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';

  return (
    <div className='grid gap-4 sm:grid-cols-2'>
      {/* Photo vs Drawing Card */}
      <section className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
            {ill.isDrawing ? <Palette size={14} /> : <Camera size={14} />}
            Photo vs Drawing Check
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${mediaBadgeClass}`}
          >
            {mediaLabel}
          </span>
        </div>

        <div className='mt-3 flex items-baseline justify-between text-xs'>
          <span className='text-slate-500 dark:text-slate-400'>
            Drawing / Illustration Score
          </span>
          <span className='font-mono text-sm font-bold tabular-nums'>
            {ill.drawingLikelihood}%
          </span>
        </div>
        <div className='mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800'>
          <div
            className={`h-full rounded-full ${ill.isDrawing ? 'bg-indigo-500' : 'bg-sky-500'}`}
            style={{ width: `${ill.drawingLikelihood}%` }}
          />
        </div>

        <dl className='mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50'>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>Flat Fills</dt>
            <dd className='font-mono font-semibold'>
              {Math.round(ill.flatRegionRatio * 100)}%
            </dd>
          </div>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>
              Top-16 Palette
            </dt>
            <dd className='font-mono font-semibold'>
              {Math.round(ill.topColorConcentration * 100)}%
            </dd>
          </div>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>
              Bimodal Edges
            </dt>
            <dd className='font-mono font-semibold'>
              {Math.round(ill.bimodalEdgeRatio * 100)}%
            </dd>
          </div>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>Smooth Noise</dt>
            <dd className='font-mono font-semibold'>
              {ill.smoothNoiseFloor.toFixed(4)}
            </dd>
          </div>
        </dl>

        <ul className='mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300'>
          {ill.signals.map(sig => (
            <li key={sig}>{sig}</li>
          ))}
        </ul>
      </section>

      {/* Edit / Tampering Localization Card */}
      <section className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
            {tamp.isEdited ? <Scissors size={14} /> : <ShieldCheck size={14} />}
            Edit &amp; Tampering Check
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${editBadgeClass}`}
          >
            {tamp.isEdited ? 'Edits Detected' : 'Unedited'}
          </span>
        </div>

        <div className='mt-3 flex items-baseline justify-between text-xs'>
          <span className='text-slate-500 dark:text-slate-400'>
            Localized Edit Likelihood
          </span>
          <span className='font-mono text-sm font-bold tabular-nums'>
            {tamp.editLikelihood}%
          </span>
        </div>
        <div className='mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800'>
          <div
            className={`h-full rounded-full ${tamp.isEdited ? 'bg-fuchsia-500' : 'bg-emerald-500'}`}
            style={{ width: `${tamp.editLikelihood}%` }}
          />
        </div>

        <dl className='mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50'>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>
              Flagged Regions
            </dt>
            <dd className='font-mono font-semibold'>{tamp.regions.length}</dd>
          </div>
          <div>
            <dt className='text-slate-500 dark:text-slate-400'>
              Affected Area
            </dt>
            <dd className='font-mono font-semibold'>
              {tamp.editedAreaPercent}%
            </dd>
          </div>
        </dl>

        <ul className='mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300'>
          {tamp.signals.map(sig => (
            <li key={sig}>{sig}</li>
          ))}
        </ul>

        {tamp.regions.length > 0 && onJumpToEditMap && (
          <button
            type='button'
            onClick={onJumpToEditMap}
            className='mt-3 inline-flex items-center gap-1.5 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-fuchsia-700'
          >
            <Scissors size={13} />
            Show Where Edited on Image
          </button>
        )}
      </section>
    </div>
  );
};
