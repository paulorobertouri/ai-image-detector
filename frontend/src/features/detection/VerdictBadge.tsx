import { Camera, Palette, Scissors, ShieldCheck } from 'lucide-react';
import React from 'react';

import type {
  IllustrationAnalysis,
  TamperingAnalysis,
  VerdictType,
} from './types';

interface VerdictConfig {
  label: string;
  description: string;
  colorClass: string;
  barClass: string;
}

const VERDICT_CONFIG: Record<VerdictType, VerdictConfig> = {
  REAL: {
    label: 'Real',
    description:
      'Passes all physical consistency tests. Consistent with a genuine unedited photograph.',
    colorClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700',
    barClass: 'bg-emerald-500',
  },
  REAL_COMPRESSED: {
    label: 'Real (Compressed)',
    description:
      'Natural spectral slope with low high-frequency energy, typical of JPEG compression or soft focus.',
    colorClass:
      'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-700',
    barClass: 'bg-teal-500',
  },
  REAL_HIGH_TEXTURE: {
    label: 'Real (High Texture)',
    description:
      'Natural spectral slope with low gradient anisotropy, typical of dense textures like foliage or fur.',
    colorClass:
      'bg-cyan-100 text-cyan-900 border-cyan-300 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-700',
    barClass: 'bg-cyan-500',
  },
  EDITED: {
    label: 'Edited / Tampered Photo',
    description:
      'Natural photograph with localized compression or noise anomalies indicating splicing, cloning, or retouching. Inspect the Edit Localization map below.',
    colorClass:
      'bg-fuchsia-100 text-fuchsia-950 border-fuchsia-300 dark:bg-fuchsia-950 dark:text-fuchsia-200 dark:border-fuchsia-700',
    barClass: 'bg-fuchsia-500',
  },
  DRAWING: {
    label: 'Drawing / Illustration',
    description:
      'Non-photographic artwork (drawing, sketch, cartoon, or vector graphic). Camera-sensor physics tests do not apply the same way as photographs.',
    colorClass:
      'bg-indigo-100 text-indigo-950 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700',
    barClass: 'bg-indigo-500',
  },
  AI_GENERATED: {
    label: 'AI-Generated',
    description:
      'Exhibits synthetic generator provenance or fails physical consistency tests characteristic of AI models.',
    colorClass:
      'bg-red-100 text-red-900 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-700',
    barClass: 'bg-red-500',
  },
  SUSPICIOUS: {
    label: 'Suspicious',
    description:
      'Fails light-consistency checks. May be heavily post-processed or AI-generated.',
    colorClass:
      'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-700',
    barClass: 'bg-orange-500',
  },
  POSSIBLE_AI: {
    label: 'Possible AI',
    description:
      'Some anomalies detected but not conclusive. Further inspection recommended.',
    colorClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-700',
    barClass: 'bg-amber-500',
  },
};

interface VerdictBadgeProps {
  verdict: VerdictType;
  aiLikelihood?: number;
  illustrationAnalysis?: IllustrationAnalysis;
  tamperingAnalysis?: TamperingAnalysis;
  onInspectEdits?: () => void;
}

export const VerdictBadge: React.FC<VerdictBadgeProps> = ({
  verdict,
  aiLikelihood,
  illustrationAnalysis,
  tamperingAnalysis,
  onInspectEdits,
}) => {
  const config = VERDICT_CONFIG[verdict];
  return (
    <div
      className={`rounded-2xl border px-5 py-4 ${config.colorClass}`}
      role='status'
      aria-live='polite'
    >
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='min-w-0 flex-1'>
          <p className='text-xs font-semibold uppercase tracking-widest opacity-70'>
            Pixel Forensics Verdict
          </p>
          <p className='mt-1 text-2xl font-bold'>{config.label}</p>
          <p className='mt-1 text-sm opacity-85'>{config.description}</p>
        </div>

        {typeof aiLikelihood === 'number' && (
          <div className='min-w-[9rem] rounded-xl bg-white/60 px-3 py-2 text-right dark:bg-black/20'>
            <p className='text-[10px] font-bold uppercase tracking-wider opacity-75'>
              AI Likelihood
            </p>
            <p className='font-mono text-2xl font-black tabular-nums'>
              {aiLikelihood}%
            </p>
            <div className='mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10'>
              <div
                className={`h-full rounded-full ${config.barClass}`}
                style={{ width: `${aiLikelihood}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {(illustrationAnalysis || tamperingAnalysis) && (
        <div className='mt-3 flex flex-wrap items-center gap-2 border-t border-current/15 pt-3 text-xs font-semibold'>
          {illustrationAnalysis && (
            <span className='inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 dark:bg-black/25'>
              {illustrationAnalysis.isDrawing ? (
                <>
                  <Palette size={13} />
                  Drawing / Illustration (
                  {illustrationAnalysis.drawingLikelihood}%)
                </>
              ) : illustrationAnalysis.classification === 'HYBRID_GRAPHIC' ? (
                <>
                  <Palette size={13} />
                  Hybrid Graphic / Stylized (
                  {illustrationAnalysis.drawingLikelihood}%)
                </>
              ) : (
                <>
                  <Camera size={13} />
                  Photograph ({100 - illustrationAnalysis.drawingLikelihood}%
                  photo cues)
                </>
              )}
            </span>
          )}

          {tamperingAnalysis &&
            (tamperingAnalysis.isEdited ? (
              <button
                type='button'
                onClick={onInspectEdits}
                className='inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 underline decoration-dotted underline-offset-2 transition hover:bg-white dark:bg-black/30 dark:hover:bg-black/45'
              >
                <Scissors size={13} />
                {tamperingAnalysis.regions.length > 0
                  ? `${tamperingAnalysis.regions.length} Edited ${tamperingAnalysis.regions.length === 1 ? 'Region' : 'Regions'} (~${tamperingAnalysis.editedAreaPercent}% area)`
                  : `Editing Traces (${tamperingAnalysis.editLikelihood}%)`}
              </button>
            ) : (
              <span className='inline-flex items-center gap-1.5 rounded-full bg-white/60 px-2.5 py-1 dark:bg-black/20'>
                <ShieldCheck size={13} />
                No Localized Edits Detected
              </span>
            ))}
        </div>
      )}
    </div>
  );
};
