import { describe, expect, it } from 'vitest';

import { analyzeImage } from '@/features/detection/imageAnalyzer';
import type { MetadataFindings } from '@/features/detection/types';

function makeImageData(
  width: number,
  height: number,
  fillRgb: (x: number, y: number) => [number, number, number],
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fillRgb(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}

describe('analyzeImage', () => {
  it('returns an AnalysisResult with all expected forensic and visualization fields', () => {
    const imgData = makeImageData(64, 64, () => [128, 128, 128]);
    const result = analyzeImage(imgData);

    expect(result).toHaveProperty('verdict');
    expect(result.aiLikelihood).toBeGreaterThanOrEqual(0);
    expect(result.aiLikelihood).toBeLessThanOrEqual(100);
    expect(result.gradientMagnitude).toHaveLength(64 * 64);
    expect(result.elaDiffMap).toHaveLength(64 * 64);
    expect(result.fftSpectrum).toHaveLength(
      result.fftPreviewSize * result.fftPreviewSize,
    );
    expect(Number.isFinite(result.noiseMetrics.snr)).toBe(true);
    expect(Number.isFinite(result.noiseMetrics.uniformity)).toBe(true);
    expect(result.width).toBe(64);
    expect(result.height).toBe(64);
  });

  it('reports near-zero gradient energy and safe SNR for a uniform image', () => {
    const imgData = makeImageData(64, 64, () => [200, 200, 200]);
    const result = analyzeImage(imgData);
    expect(result.gradientMetrics.energy).toBeCloseTo(0, 3);
    expect(result.noiseMetrics.snr).toBe(100);
    expect(result.noiseMetrics.uniformity).toBe(0);
  });

  it('detects non-zero gradients for a striped image', () => {
    const imgData = makeImageData(64, 64, x =>
      x % 2 === 0 ? [0, 0, 0] : [255, 255, 255],
    );
    const result = analyzeImage(imgData);
    expect(result.gradientMetrics.energy).toBeGreaterThan(0);
    expect(result.gradientMetrics.anisotropy).toBeGreaterThan(1);
  });

  it('computes non-zero ELA metrics and diff map when resaved image differs', () => {
    const original = makeImageData(32, 32, (x, y) => [
      (x * 7) % 256,
      (y * 7) % 256,
      128,
    ]);
    const resaved = makeImageData(32, 32, (x, y) => [
      Math.max(0, ((x * 7) % 256) - 6),
      (y * 7) % 256,
      128,
    ]);

    const result = analyzeImage(original, resaved);
    expect(result.elaMetrics.meanError).toBeGreaterThan(0);
    expect(result.elaMetrics.peakError).toBeGreaterThan(0);
    expect(result.elaDiffMap.some(v => v > 0)).toBe(true);
  });

  it('flags AI_GENERATED with high likelihood when AI generator metadata is present', () => {
    const imgData = makeImageData(64, 64, (x, y) => [
      (x * 4) % 256,
      (y * 4) % 256,
      128,
    ]);
    const metadata: MetadataFindings = {
      format: 'PNG',
      fileSizeBytes: 12345,
      originalWidth: 1024,
      originalHeight: 1024,
      hasExif: false,
      hasC2pa: true,
      aiGeneratorHints: ['Midjourney'],
    };

    const result = analyzeImage(imgData, undefined, metadata);
    expect(result.verdict).toBe('AI_GENERATED');
    expect(result.aiLikelihood).toBeGreaterThanOrEqual(72);
    expect(result.metadata).toEqual(metadata);
  });

  it('returns finite spectral slope and bounded highFreqRatio', () => {
    const imgData = makeImageData(64, 64, (x, y) => [
      (x * y) % 256,
      128,
      (x + y) % 256,
    ]);
    const result = analyzeImage(imgData);
    expect(Number.isFinite(result.frequencyMetrics.spectralSlope)).toBe(true);
    expect(result.frequencyMetrics.highFreqRatio).toBeGreaterThanOrEqual(0);
    expect(result.frequencyMetrics.highFreqRatio).toBeLessThanOrEqual(1);
    expect(typeof result.physicalTests.noCheckerboarding).toBe('boolean');
  });
});
