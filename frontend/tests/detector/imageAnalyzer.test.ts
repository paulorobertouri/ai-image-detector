import { describe, expect, it } from 'vitest';

import { analyzeImage } from '@/features/detection/imageAnalyzer';

/**
 * Build a synthetic ImageData-like object for testing.
 * jsdom does not provide ImageData so we construct a plain object.
 */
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
  it('returns an AnalysisResult with all expected fields', () => {
    // Uniform grey — simple smoke test
    const imgData = makeImageData(64, 64, () => [128, 128, 128]);
    const result = analyzeImage(imgData);

    expect(result).toHaveProperty('verdict');
    expect(result).toHaveProperty('gradientMetrics');
    expect(result).toHaveProperty('frequencyMetrics');
    expect(result).toHaveProperty('physicalTests');
    expect(result).toHaveProperty('gradientMagnitude');
    expect(result.width).toBe(64);
    expect(result.height).toBe(64);
  });

  it('reports near-zero gradient energy for a uniform image', () => {
    const imgData = makeImageData(64, 64, () => [200, 200, 200]);
    const result = analyzeImage(imgData);
    expect(result.gradientMetrics.energy).toBeCloseTo(0, 3);
  });

  it('detects non-zero gradients for a striped image', () => {
    // Alternating black/white columns — high horizontal gradient
    const imgData = makeImageData(64, 64, x =>
      x % 2 === 0 ? [0, 0, 0] : [255, 255, 255],
    );
    const result = analyzeImage(imgData);
    expect(result.gradientMetrics.energy).toBeGreaterThan(0);
  });

  it('anisotropy is positive for any image', () => {
    const imgData = makeImageData(64, 64, (x, y) => [
      (x * 4) % 256,
      (y * 4) % 256,
      128,
    ]);
    const result = analyzeImage(imgData);
    expect(result.gradientMetrics.anisotropy).toBeGreaterThan(0);
  });

  it('spectral slope is a finite positive number', () => {
    const imgData = makeImageData(64, 64, (x, y) => [
      (x + y) % 256,
      (x + y) % 256,
      (x + y) % 256,
    ]);
    const result = analyzeImage(imgData);
    expect(Number.isFinite(result.frequencyMetrics.spectralSlope)).toBe(true);
    expect(result.frequencyMetrics.spectralSlope).toBeGreaterThan(0);
  });

  it('highFreqRatio is between 0 and 1', () => {
    const imgData = makeImageData(64, 64, (x, y) => [
      (x * y) % 256,
      128,
      (x + y) % 256,
    ]);
    const result = analyzeImage(imgData);
    expect(result.frequencyMetrics.highFreqRatio).toBeGreaterThanOrEqual(0);
    expect(result.frequencyMetrics.highFreqRatio).toBeLessThanOrEqual(1);
  });

  it('physicalTests are booleans', () => {
    const imgData = makeImageData(64, 64, () => [100, 150, 200]);
    const result = analyzeImage(imgData);
    expect(typeof result.physicalTests.lightConsistency).toBe('boolean');
    expect(typeof result.physicalTests.gradientStructure).toBe('boolean');
    expect(typeof result.physicalTests.frequencyNormal).toBe('boolean');
  });
});
