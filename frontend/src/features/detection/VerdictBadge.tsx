import React from 'react';

import type { VerdictType } from './types';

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
      'Passes all physical consistency tests. Consistent with a genuine photograph.',
    colorClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700',
    barClass: 'bg-emerald-500',
  },
  REAL_COMPRESSED: {
    label: 'Real (Compressed)',
    description:
      'Natural spectral slope but low high-frequency energy, likely due to heavy JPEG compression.',
    colorClass:
      'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-700',
    barClass: 'bg-teal-500',
  },
  REAL_HIGH_TEXTURE: {
    label: 'Real (High Texture)',
    description:
      'Natural spectral slope but low gradient anisotropy, typical of textures like foliage or fur.',
    colorClass:
      'bg-cyan-100 text-cyan-900 border-cyan-300 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-700',
    barClass: 'bg-cyan-500',
  },
  AI_GENERATED: {
    label: 'AI-Generated',
    description:
      'Fails physical tests or exhibits synthetic generator signatures characteristic of AI models.',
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
}

export const VerdictBadge: React.FC<VerdictBadgeProps> = ({
  verdict,
  aiLikelihood,
}) => {
  const config = VERDICT_CONFIG[verdict];
  return (
    <div
      className={`rounded-2xl border px-5 py-4 ${config.colorClass}`}
      role='status'
      aria-live='polite'
    >
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <p className='text-xs font-semibold uppercase tracking-widest opacity-70'>
            Pixel Forensics Verdict
          </p>
          <p className='mt-1 text-2xl font-bold'>{config.label}</p>
          <p className='mt-1 text-sm opacity-80'>{config.description}</p>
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
    </div>
  );
};
