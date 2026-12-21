import React, { useState } from 'react';

import { GradientHeatmap } from './GradientHeatmap';
import type { AnalysisResult } from './types';

type MapMode = 'gradient' | 'ela' | 'fft';

interface ForensicVisualizationsProps {
  result: AnalysisResult;
}

const MODE_DESCRIPTIONS: Record<MapMode, { legend: string; help: string }> = {
  gradient: {
    legend: 'Purple = low gradient · Yellow = strong edges',
    help: 'Visualizes local Sobel edge magnitude used for Gradient Field PCA.',
  },
  ela: {
    legend: 'Dark = uniform compression · Bright = high JPEG re-save error',
    help: 'Amplified Error Level Analysis (ELA) map highlighting areas with mismatched compression.',
  },
  fft: {
    legend: 'Center = low frequencies · Outer = high frequencies',
    help: 'Centered 2D FFT log power spectrum. Regular bright dots away from the center can indicate upsampling grids.',
  },
};

export const ForensicVisualizations: React.FC<ForensicVisualizationsProps> = ({
  result,
}) => {
  const [mode, setMode] = useState<MapMode>('gradient');

  const activeData =
    mode === 'gradient'
      ? {
          values: result.gradientMagnitude,
          width: result.width,
          height: result.height,
          label: 'Gradient magnitude heatmap',
        }
      : mode === 'ela'
        ? {
            values: result.elaDiffMap,
            width: result.width,
            height: result.height,
            label: 'Error level analysis heatmap',
          }
        : {
            values: result.fftSpectrum,
            width: result.fftPreviewSize,
            height: result.fftPreviewSize,
            label: '2D FFT power spectrum',
          };

  return (
    <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
      <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
          Forensic Visualizations
        </h3>
        <div
          role='tablist'
          aria-label='Forensic map type'
          className='flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800'
        >
          {(
            [
              { id: 'gradient', label: 'Gradient PCA' },
              { id: 'ela', label: 'ELA Map' },
              { id: 'fft', label: '2D FFT Spectrum' },
            ] as const
          ).map(tab => (
            <button
              key={tab.id}
              type='button'
              role='tab'
              aria-selected={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={[
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                mode === tab.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className='aspect-video w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800'>
        <GradientHeatmap
          magnitude={activeData.values}
          width={activeData.width}
          height={activeData.height}
          ariaLabel={activeData.label}
        />
      </div>

      <p className='mt-2 text-xs text-slate-500 dark:text-slate-400'>
        {MODE_DESCRIPTIONS[mode].legend}
      </p>
      <p className='mt-0.5 text-xs text-slate-400 dark:text-slate-500'>
        {MODE_DESCRIPTIONS[mode].help}
      </p>
    </div>
  );
};
