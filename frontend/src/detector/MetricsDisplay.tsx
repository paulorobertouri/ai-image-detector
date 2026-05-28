import { CheckCircle, XCircle } from 'lucide-react';
import React from 'react';

import type { FrequencyMetrics, GradientMetrics, PhysicalTests } from './types';

interface MetricRowProps {
  symbol: string;
  name: string;
  value: number;
  normalRange: string;
  pass: boolean;
}

const MetricRow: React.FC<MetricRowProps> = ({
  symbol,
  name,
  value,
  normalRange,
  pass,
}) => (
  <div className='grid grid-cols-[2.5rem_1fr_auto_auto] items-center gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 even:bg-slate-50 dark:even:bg-slate-800/40'>
    <span className='font-mono text-base font-bold text-sky-600 dark:text-sky-400'>
      {symbol}
    </span>
    <div>
      <p className='text-sm font-medium text-slate-800 dark:text-slate-200'>
        {name}
      </p>
      <p className='text-xs text-slate-500 dark:text-slate-400'>
        Normal: {normalRange}
      </p>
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
  </div>
);

interface MetricsDisplayProps {
  gradientMetrics: GradientMetrics;
  frequencyMetrics: FrequencyMetrics;
  physicalTests: PhysicalTests;
}

export const MetricsDisplay: React.FC<MetricsDisplayProps> = ({
  gradientMetrics,
  frequencyMetrics,
  physicalTests,
}) => (
  <div className='grid gap-1'>
    <h3 className='mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
      Analysis Metrics
    </h3>

    <MetricRow
      symbol='β'
      name='Spectral Slope'
      value={frequencyMetrics.spectralSlope}
      normalRange='1.6 – 2.6'
      pass={physicalTests.lightConsistency}
    />
    <MetricRow
      symbol='ρ'
      name='Anisotropy'
      value={gradientMetrics.anisotropy}
      normalRange='> 1.15'
      pass={physicalTests.gradientStructure}
    />
    <MetricRow
      symbol='η'
      name='High-Freq Ratio'
      value={frequencyMetrics.highFreqRatio}
      normalRange='0.01 – 0.25'
      pass={physicalTests.frequencyNormal}
    />
    <MetricRow
      symbol='E'
      name='Gradient Energy'
      value={gradientMetrics.energy}
      normalRange='> 0'
      pass={gradientMetrics.energy > 0}
    />
    <MetricRow
      symbol='κ'
      name='Coherence'
      value={gradientMetrics.coherence}
      normalRange='0 – 1'
      pass={gradientMetrics.coherence >= 0 && gradientMetrics.coherence <= 1}
    />
  </div>
);
