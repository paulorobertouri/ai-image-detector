import { CheckCircle, Info, XCircle } from 'lucide-react';
import React, { useState } from 'react';

import type { AnalysisResult } from './types';

interface MetricRowProps {
  symbol: string;
  name: string;
  value: number;
  normalRange: string;
  pass: boolean;
  description: string;
  calculus: string;
}

const MetricRow: React.FC<MetricRowProps> = ({
  symbol,
  name,
  value,
  normalRange,
  pass,
  description,
  calculus,
}) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const showTooltip = hovered || pinned;

  return (
    <div className='relative grid grid-cols-[2.5rem_1fr_auto_auto] items-center gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 even:bg-slate-50 dark:even:bg-slate-800/40'>
      <span className='font-mono text-base font-bold text-sky-600 dark:text-sky-400'>
        {symbol}
      </span>
      <div className='flex items-center gap-1.5'>
        <div>
          <div className='flex items-center gap-1'>
            <p className='text-sm font-medium text-slate-800 dark:text-slate-200'>
              {name}
            </p>
            <button
              type='button'
              onClick={() => setPinned(prev => !prev)}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onBlur={() => {
                setHovered(false);
                setPinned(false);
              }}
              aria-expanded={showTooltip}
              className='rounded text-slate-400 transition-colors hover:text-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500'
              aria-label={`More information about ${name}`}
            >
              <Info size={14} />
            </button>
          </div>
          <p className='text-xs text-slate-500 dark:text-slate-400'>
            Normal: {normalRange}
          </p>
        </div>
      </div>
      <span className='text-right font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300'>
        {value.toFixed(3)}
      </span>
      <span aria-label={pass ? 'Pass' : 'Fail'}>
        {pass ? (
          <CheckCircle
            size={18}
            className='text-emerald-500 dark:text-emerald-400'
          />
        ) : (
          <XCircle size={18} className='text-red-500 dark:text-red-400' />
        )}
      </span>

      {showTooltip && (
        <div className='absolute left-10 top-full z-50 mt-2 w-64 rounded-lg bg-slate-900 p-3 text-xs text-slate-100 shadow-xl border border-slate-700 pointer-events-none'>
          <p className='mb-2 font-semibold text-sky-400'>{name}</p>
          <p className='mb-2 leading-relaxed'>{description}</p>
          <div className='rounded bg-slate-800 p-2'>
            <p className='mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400'>
              How it is calculated:
            </p>
            <p className='font-mono text-[11px] leading-tight text-slate-300 italic'>
              {calculus}
            </p>
          </div>
          <div className='mt-2 border-t border-slate-800 pt-2'>
            <p className='font-semibold text-slate-300'>Evaluation:</p>
            <p className='text-slate-400'>
              {pass
                ? 'Result is within natural parameters.'
                : 'Result deviates from natural patterns, suggesting synthetic generation or heavy manipulation.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

interface MetricsDisplayProps {
  result: AnalysisResult;
}

export const MetricsDisplay: React.FC<MetricsDisplayProps> = ({ result }) => {
  const {
    gradientMetrics,
    frequencyMetrics,
    physicalTests,
    elaMetrics,
    noiseMetrics,
  } = result;

  return (
    <div className='grid gap-1'>
      <h3 className='mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
        Analysis Metrics
      </h3>

      <MetricRow
        symbol='β'
        name='Spectral Slope'
        value={frequencyMetrics.spectralSlope}
        normalRange='1.6 – 3.1'
        pass={physicalTests.lightConsistency}
        description='Natural photographs follow a 1/f^β power-law decay (typically 1.6 to 3.1 including shallow-depth portraits). AI models often deviate.'
        calculus='Linear regression on log-log Power Spectrum (2D FFT).'
      />
      <MetricRow
        symbol='ρ'
        name='Anisotropy'
        value={gradientMetrics.anisotropy}
        normalRange='> 1.15'
        pass={physicalTests.gradientStructure}
        description='Physical lighting creates directional gradients. AI images often show unnatural gradient uniformity (isotropy).'
        calculus='Ratio of principal eigenvalues (λ₁/λ₂) of the Gradient PCA.'
      />
      <MetricRow
        symbol='η'
        name='High-Freq Ratio'
        value={frequencyMetrics.highFreqRatio}
        normalRange='0.01 – 0.25'
        pass={physicalTests.frequencyNormal}
        description='Proportion of energy in high frequencies. High values suggest artificial noise or excessive sharpness.'
        calculus='Energy above 1/4 Nyquist frequency / Total Spectral Energy.'
      />
      <MetricRow
        symbol='χ'
        name='Checkerboard Stat'
        value={frequencyMetrics.checkerboardStat}
        normalRange='< 0.02'
        pass={physicalTests.noCheckerboarding}
        description='Detects grid-like artifacts caused by transposed convolutions used in AI upsampling layers.'
        calculus='Ratio of energy at harmonic grid frequencies in 2D spectrum.'
      />
      <MetricRow
        symbol='ELA'
        name='Error Level'
        value={elaMetrics.meanError}
        normalRange='> 0.1'
        pass={elaMetrics.meanError > 0.1}
        description='Error Level Analysis detects inconsistencies in compression. AI areas often show unusual local error patterns.'
        calculus='Average pixel difference between original and JPEG resaved at 90%.'
      />
      <MetricRow
        symbol='SNR'
        name='Signal-to-Noise'
        value={noiseMetrics.snr}
        normalRange='10 – 100'
        pass={noiseMetrics.snr >= 10 && noiseMetrics.snr <= 100}
        description='Estimate of signal vs sensor noise. AI images often have "too clean" or mathematically structured noise.'
        calculus='Mean luminance / Standard deviation of noise (Median subtraction).'
      />
      <MetricRow
        symbol='κ'
        name='Coherence'
        value={gradientMetrics.coherence}
        normalRange='0 – 1'
        pass={gradientMetrics.coherence >= 0 && gradientMetrics.coherence <= 1}
        description='Measures how well-aligned gradients are locally. Natural textures show varied but structured coherence.'
        calculus='Normalized eigenvalue separation: ((λ₁-λ₂)/(λ₁+λ₂))².'
      />
    </div>
  );
};
