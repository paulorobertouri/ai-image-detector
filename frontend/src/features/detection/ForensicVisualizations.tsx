import { Eye, EyeOff, MapPin } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { GradientHeatmap } from './GradientHeatmap';
import type { AnalysisResult, EditedRegion } from './types';

export type ForensicMapMode = 'tampering' | 'gradient' | 'ela' | 'fft';

interface ForensicVisualizationsProps {
  result: AnalysisResult;
  previewUrl?: string;
  requestedMode?: ForensicMapMode | null;
  sectionRef?: React.RefObject<HTMLDivElement | null>;
}

const MODE_DESCRIPTIONS: Record<
  ForensicMapMode,
  { legend: string; help: string }
> = {
  tampering: {
    legend:
      'Transparent = consistent baseline · Red/Yellow boxes = localized edit or splice anomalies',
    help: 'Overlays block-grid luminance/chroma ELA residuals and noise discontinuities directly onto the original image to highlight where edits occurred.',
  },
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

function heatColor(t: number): [number, number, number, number] {
  if (t <= 0.05) return [0, 0, 0, 0];
  const clamped = Math.min(1, Math.max(0, t));
  const r = 255;
  const g = Math.round(220 * (1 - clamped * 0.75));
  const b = Math.round(40 * (1 - clamped));
  const a = Math.round(220 * Math.pow(clamped, 0.75));
  return [r, g, b, a];
}

interface TamperingOverlayProps {
  result: AnalysisResult;
  previewUrl?: string;
  opacity: number;
  showBoxes: boolean;
  selectedRegionId: number | null;
  onSelectRegion: (id: number | null) => void;
}

const TamperingOverlay: React.FC<TamperingOverlayProps> = ({
  result,
  previewUrl,
  opacity,
  showBoxes,
  selectedRegionId,
  onSelectRegion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height, tamperingAnalysis } = result;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(width, height);
    const map = tamperingAnalysis.tamperingMap;
    for (let i = 0; i < width * height; i++) {
      const [r, g, b, a] = heatColor(map[i]);
      imgData.data[i * 4] = r;
      imgData.data[i * 4 + 1] = g;
      imgData.data[i * 4 + 2] = b;
      imgData.data[i * 4 + 3] = a;
    }
    ctx.putImageData(imgData, 0, 0);
  }, [tamperingAnalysis.tamperingMap, width, height]);

  return (
    <div className='relative flex w-full items-center justify-center overflow-hidden rounded-xl bg-slate-900/90 p-2'>
      <div
        className='relative max-h-[26rem] w-full overflow-hidden rounded-lg'
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt='Original image with edit localization overlay'
            className='h-full w-full object-contain'
          />
        ) : (
          <div className='h-full w-full bg-slate-800' />
        )}

        <canvas
          ref={canvasRef}
          aria-label='Localized edit anomaly overlay'
          style={{ opacity: opacity / 100 }}
          className='pointer-events-none absolute inset-0 h-full w-full object-contain'
        />

        {showBoxes &&
          tamperingAnalysis.regions.map((region: EditedRegion) => {
            const isSelected = selectedRegionId === region.id;
            return (
              <button
                key={region.id}
                type='button'
                onClick={() => onSelectRegion(isSelected ? null : region.id)}
                aria-label={`Edited region ${region.id}, anomaly score ${region.score}%`}
                style={{
                  left: `${region.x * 100}%`,
                  top: `${region.y * 100}%`,
                  width: `${region.width * 100}%`,
                  height: `${region.height * 100}%`,
                }}
                className={[
                  'absolute rounded-md border-2 transition focus:outline-none',
                  isSelected
                    ? 'border-yellow-300 bg-fuchsia-500/25 ring-2 ring-yellow-300/70'
                    : 'border-fuchsia-400 bg-fuchsia-500/15 hover:border-yellow-300 hover:bg-fuchsia-500/25',
                ].join(' ')}
              >
                <span className='absolute -left-0.5 -top-5 inline-flex items-center gap-0.5 rounded bg-fuchsia-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow'>
                  #{region.id} · {region.score}%
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
};

export const ForensicVisualizations: React.FC<ForensicVisualizationsProps> = ({
  result,
  previewUrl,
  requestedMode,
  sectionRef,
}) => {
  const [mode, setMode] = useState<ForensicMapMode>(() =>
    result.tamperingAnalysis.isEdited ? 'tampering' : 'gradient',
  );
  const [overlayOpacity, setOverlayOpacity] = useState(55);
  const [showBoxes, setShowBoxes] = useState(true);
  const [selectedRegionId, setSelectedRegionId] = useState<number | null>(null);

  useEffect(() => {
    setMode(result.tamperingAnalysis.isEdited ? 'tampering' : 'gradient');
    setSelectedRegionId(null);
  }, [result]);

  useEffect(() => {
    if (requestedMode) {
      setMode(requestedMode);
    }
  }, [requestedMode]);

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

  const regionCount = result.tamperingAnalysis.regions.length;

  return (
    <div
      ref={sectionRef}
      className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'
    >
      <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
          Forensic Visualizations
        </h3>
        <div
          role='tablist'
          aria-label='Forensic map type'
          className='flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800'
        >
          {(
            [
              {
                id: 'tampering',
                label:
                  regionCount > 0
                    ? `Edit Localization (${regionCount})`
                    : 'Edit Localization',
              },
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
                  ? tab.id === 'tampering' && result.tamperingAnalysis.isEdited
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'tampering' ? (
        <div className='space-y-3'>
          <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60'>
            <label className='flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300'>
              <span>Overlay opacity</span>
              <input
                type='range'
                min={0}
                max={100}
                value={overlayOpacity}
                onChange={e => setOverlayOpacity(Number(e.target.value))}
                className='w-24 accent-fuchsia-600'
                aria-label='Edit overlay opacity'
              />
              <span className='w-8 font-mono tabular-nums'>
                {overlayOpacity}%
              </span>
            </label>

            <button
              type='button'
              onClick={() => setShowBoxes(prev => !prev)}
              className='inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            >
              {showBoxes ? <Eye size={13} /> : <EyeOff size={13} />}
              {showBoxes ? 'Hide Region Boxes' : 'Show Region Boxes'}
            </button>
          </div>

          <TamperingOverlay
            result={result}
            previewUrl={previewUrl}
            opacity={overlayOpacity}
            showBoxes={showBoxes}
            selectedRegionId={selectedRegionId}
            onSelectRegion={setSelectedRegionId}
          />

          {regionCount > 0 ? (
            <div className='grid gap-2'>
              <p className='text-xs font-semibold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300'>
                Detected Edit Regions (click to highlight)
              </p>
              {result.tamperingAnalysis.regions.map(region => {
                const isSelected = selectedRegionId === region.id;
                return (
                  <button
                    key={region.id}
                    type='button'
                    onClick={() =>
                      setSelectedRegionId(isSelected ? null : region.id)
                    }
                    className={[
                      'w-full rounded-xl border p-2.5 text-left text-xs transition',
                      isSelected
                        ? 'border-fuchsia-500 bg-fuchsia-50 dark:border-fuchsia-400 dark:bg-fuchsia-950/40'
                        : 'border-slate-200 bg-slate-50 hover:border-fuchsia-300 dark:border-slate-700 dark:bg-slate-800/50',
                    ].join(' ')}
                  >
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <span className='inline-flex items-center gap-1 font-bold text-fuchsia-700 dark:text-fuchsia-300'>
                        <MapPin size={13} />
                        Region #{region.id}
                      </span>
                      <span className='font-mono text-[11px] text-slate-600 dark:text-slate-300'>
                        Pos ({Math.round(region.x * 100)}%,{' '}
                        {Math.round(region.y * 100)}%) · Size{' '}
                        {Math.round(region.width * 100)}%×
                        {Math.round(region.height * 100)}% · Score{' '}
                        {region.score}%
                      </span>
                    </div>
                    <p className='mt-1 text-slate-600 dark:text-slate-300'>
                      {region.reason}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className='rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'>
              No localized tampering hotspots detected across the block grid.
            </div>
          )}
        </div>
      ) : (
        <div className='aspect-video w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800'>
          <GradientHeatmap
            magnitude={activeData.values}
            width={activeData.width}
            height={activeData.height}
            ariaLabel={activeData.label}
          />
        </div>
      )}

      <p className='mt-2 text-xs text-slate-500 dark:text-slate-400'>
        {MODE_DESCRIPTIONS[mode].legend}
      </p>
      <p className='mt-0.5 text-xs text-slate-400 dark:text-slate-500'>
        {MODE_DESCRIPTIONS[mode].help}
      </p>
    </div>
  );
};
