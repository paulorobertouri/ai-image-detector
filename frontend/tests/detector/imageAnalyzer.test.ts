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

  it('classifies flat-shaded vector artwork with crisp outlines as a DRAWING', () => {
    // 128x128 clean flat-color cartoon scene with crisp black outlines
    const imgData = makeImageData(128, 128, (x, y) => {
      // Crisp dark outline box around a flat red car shape on flat blue sky + gray road
      if (y < 70) {
        if (x > 20 && x < 50 && y > 15 && y < 35) return [255, 255, 255];
        return [60, 140, 220];
      }
      if (y >= 70 && y <= 73) return [20, 20, 20];
      if (x >= 30 && x <= 98 && y >= 76 && y <= 106) {
        if (x <= 33 || x >= 95 || y <= 79 || y >= 103) return [18, 18, 18];
        return [215, 35, 42];
      }
      return [120, 126, 134];
    });

    const result = analyzeImage(imgData);
    expect(result.illustrationAnalysis.isDrawing).toBe(true);
    expect(result.illustrationAnalysis.classification).toBe(
      'ILLUSTRATION_OR_DRAWING',
    );
    expect(
      result.illustrationAnalysis.drawingLikelihood,
    ).toBeGreaterThanOrEqual(58);
    expect(result.verdict).toBe('DRAWING');
    expect(result.tamperingAnalysis.isEdited).toBe(false);
  });

  it('detects and localizes a spliced high-ELA edited region on a textured photo', () => {
    // Textured photographic-like background with consistent low ELA (diff ~1),
    // plus a localized spliced patch at x in [80..112], y in [80..112] with high ELA (diff ~18).
    const w = 128;
    const h = 128;
    const original = makeImageData(w, h, (x, y) => {
      const r = (x * 13 + y * 29 + ((x * y) % 47)) % 256;
      const g = (x * 19 + y * 11 + ((x + y * 3) % 61)) % 256;
      const b = (x * 7 + y * 23 + ((x * 5 + y) % 53)) % 256;
      return [r, g, b];
    });
    const resaved = makeImageData(w, h, (x, y) => {
      const i = (y * w + x) * 4;
      const inPatch = x >= 80 && x < 112 && y >= 80 && y < 112;
      const delta = inPatch ? 18 : 1;
      return [
        Math.max(0, original.data[i] - delta),
        Math.max(0, original.data[i + 1] - delta),
        Math.max(0, original.data[i + 2] - delta),
      ];
    });

    const result = analyzeImage(original, resaved);
    expect(result.tamperingAnalysis.isEdited).toBe(true);
    expect(result.tamperingAnalysis.regions.length).toBeGreaterThan(0);
    const region = result.tamperingAnalysis.regions[0];
    // Region bounding box should overlap the bottom-right edited quadrant [0.625..0.875]
    expect(region.x).toBeGreaterThan(0.45);
    expect(region.y).toBeGreaterThan(0.45);
    expect(region.score).toBeGreaterThanOrEqual(50);
  });

  it('detects pure copy-move clone-stamp duplication even with zero ELA difference', () => {
    // 256x256 richly textured 2D synthetic scene with a 48x48 patch copied verbatim
    // from (32, 32) to (160, 144), and resaved === original (zero ELA signal).
    const w = 256;
    const h = 256;
    const base = makeImageData(w, h, (x, y) => {
      const wave =
        Math.sin(x * 0.27 + Math.cos(y * 0.19) * 3.1) * 70 +
        Math.cos(y * 0.31 - x * 0.13) * 55;
      const hash = ((x * 73856093) ^ (y * 19349663)) & 63;
      const r = Math.max(0, Math.min(255, Math.round(128 + wave + hash - 32)));
      const g = Math.max(
        0,
        Math.min(255, Math.round(120 + wave * 0.8 + ((hash * 3) & 63) - 32)),
      );
      const b = Math.max(
        0,
        Math.min(255, Math.round(135 - wave * 0.6 + ((hash * 5) & 63) - 32)),
      );
      return [r, g, b];
    });

    // Clone 56x56 patch from (24, 24) to (152, 136)
    for (let dy = 0; dy < 56; dy++) {
      for (let dx = 0; dx < 56; dx++) {
        const sIdx = ((24 + dy) * w + (24 + dx)) * 4;
        const dIdx = ((136 + dy) * w + (152 + dx)) * 4;
        base.data[dIdx] = base.data[sIdx];
        base.data[dIdx + 1] = base.data[sIdx + 1];
        base.data[dIdx + 2] = base.data[sIdx + 2];
      }
    }

    const result = analyzeImage(base, base);
    expect(result.tamperingAnalysis.isEdited).toBe(true);
    expect(
      result.tamperingAnalysis.regions.some(r =>
        r.reason.toLowerCase().includes('copy-move'),
      ),
    ).toBe(true);
  });

  it('detects localized mosaic/pixelation redaction on a textured scene', () => {
    const w = 192;
    const h = 192;
    const img = makeImageData(w, h, (x, y) => {
      const hash = ((x * 2654435761) ^ (y * 2246822519)) >>> 24;
      const r = (x * 3 + y * 5 + (hash % 70)) % 256;
      const g = (x * 7 + y * 2 + ((hash * 3) % 70)) % 256;
      const b = (x * 2 + y * 6 + ((hash * 5) % 70)) % 256;
      return [r, g, b];
    });

    // Apply crisp 6x6 mosaic pixelation in [96..156, 96..156]
    const tile = 6;
    for (let y = 96; y < 156; y++) {
      for (let x = 96; x < 156; x++) {
        const tx = 96 + Math.floor((x - 96) / tile) * tile;
        const ty = 96 + Math.floor((y - 96) / tile) * tile;
        const isDark = ((tx / tile + ty / tile) & 1) === 0;
        const val = isDark ? 45 : 210;
        const idx = (y * w + x) * 4;
        img.data[idx] = val;
        img.data[idx + 1] = val;
        img.data[idx + 2] = val;
      }
    }

    const result = analyzeImage(img, img);
    expect(result.tamperingAnalysis.isEdited).toBe(true);
    expect(
      result.tamperingAnalysis.regions.some(r =>
        r.reason.toLowerCase().includes('mosaic'),
      ),
    ).toBe(true);
  });
});
