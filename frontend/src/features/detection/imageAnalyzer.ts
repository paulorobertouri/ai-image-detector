/**
 * Gradient Field PCA, Spectral, Illustration & Tampering Forensics Detector
 * (browser implementation).
 *
 * Implements BT.709 luminance conversion, Sobel gradient PCA, 2D FFT spectral
 * slope & checkerboard detection, Error Level Analysis (ELA), noise SNR,
 * drawing/illustration vs photograph classification, and block-grid localized
 * edit/tampering detection.
 */
import type {
  AnalysisResult,
  ELAMetrics,
  EditedRegion,
  FrequencyMetrics,
  GradientMetrics,
  IllustrationAnalysis,
  MediaTypeClassification,
  MetadataFindings,
  NoiseMetrics,
  PhysicalTests,
  TamperingAnalysis,
  VerdictType,
} from './types';

/** Maximum dimension (px) for analysis; larger images are downscaled. */
const MAX_DIM = 512;

/** Maximum number of gradient vectors sampled for PCA. */
const MAX_PCA_SAMPLES = 50_000;

/** Square resolution for the rendered 2D FFT log power spectrum preview. */
const FFT_PREVIEW_SIZE = 128;

// ---------------------------------------------------------------------------
// 1. Luminance conversion (BT.709)
// ---------------------------------------------------------------------------

function toLuminance(imageData: ImageData): Float32Array {
  const { data, width, height } = imageData;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return lum;
}

// ---------------------------------------------------------------------------
// 2. Sobel gradient field
// ---------------------------------------------------------------------------

interface GradientField {
  gx: Float32Array;
  gy: Float32Array;
  magnitude: Float32Array;
}

function computeGradients(
  lum: Float32Array,
  w: number,
  h: number,
): GradientField {
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const magnitude = new Float32Array(w * h);

  const at = (x: number, y: number) =>
    lum[Math.min(Math.max(y, 0), h - 1) * w + Math.min(Math.max(x, 0), w - 1)];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const vGx =
        -at(x - 1, y - 1) +
        at(x + 1, y - 1) +
        -2 * at(x - 1, y) +
        2 * at(x + 1, y) +
        -at(x - 1, y + 1) +
        at(x + 1, y + 1);

      const vGy =
        -at(x - 1, y - 1) -
        2 * at(x, y - 1) -
        at(x + 1, y - 1) +
        at(x - 1, y + 1) +
        2 * at(x, y + 1) +
        at(x + 1, y + 1);

      const idx = y * w + x;
      gx[idx] = vGx;
      gy[idx] = vGy;
      magnitude[idx] = Math.sqrt(vGx * vGx + vGy * vGy);
    }
  }
  return { gx, gy, magnitude };
}

// ---------------------------------------------------------------------------
// 3. Gradient PCA (2x2 covariance analytic eigendecomposition)
// ---------------------------------------------------------------------------

function computeGradientPCA(
  gx: Float32Array,
  gy: Float32Array,
): GradientMetrics {
  const n = gx.length;
  const sampleSize = Math.min(n, MAX_PCA_SAMPLES);
  const step = Math.max(1, Math.floor(n / sampleSize));

  let c11 = 0;
  let c12 = 0;
  let c22 = 0;
  let count = 0;

  for (let i = 0; i < n; i += step) {
    c11 += gx[i] * gx[i];
    c12 += gx[i] * gy[i];
    c22 += gy[i] * gy[i];
    count++;
  }

  const safeCount = Math.max(1, count);
  c11 /= safeCount;
  c12 /= safeCount;
  c22 /= safeCount;

  const trace = c11 + c22;
  const det = c11 * c22 - c12 * c12;
  const disc = Math.sqrt(Math.max(0, (trace / 2) ** 2 - det));

  const lambda1 = trace / 2 + disc;
  const lambda2 = trace / 2 - disc;
  const safeL2 = Math.max(lambda2, 1e-10);

  const anisotropy = lambda1 / safeL2;
  const coherence =
    lambda1 + lambda2 > 1e-10
      ? ((lambda1 - lambda2) / (lambda1 + lambda2)) ** 2
      : 0;
  const energy = lambda1 + lambda2;

  return { anisotropy, coherence, energy };
}

// ---------------------------------------------------------------------------
// 4. 1-D Cooley-Tukey FFT (in-place, radix-2 DIT)
// ---------------------------------------------------------------------------

function fft1d(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  if (n <= 1) return;

  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tmp = real[i];
      real[i] = real[j];
      real[j] = tmp;
      tmp = imag[i];
      imag[i] = imag[j];
      imag[j] = tmp;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wCosBase = Math.cos(ang);
    const wSinBase = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wCos = 1;
      let wSin = 0;
      for (let k = 0; k < len >> 1; k++) {
        const uRe = real[i + k];
        const uIm = imag[i + k];
        const vRe =
          real[i + k + (len >> 1)] * wCos - imag[i + k + (len >> 1)] * wSin;
        const vIm =
          real[i + k + (len >> 1)] * wSin + imag[i + k + (len >> 1)] * wCos;
        real[i + k] = uRe + vRe;
        imag[i + k] = uIm + vIm;
        real[i + k + (len >> 1)] = uRe - vRe;
        imag[i + k + (len >> 1)] = uIm - vIm;
        const newWCos = wCos * wCosBase - wSin * wSinBase;
        wSin = wCos * wSinBase + wSin * wCosBase;
        wCos = newWCos;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 5. 2-D FFT power spectrum via row-then-column 1-D FFT
// ---------------------------------------------------------------------------

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

interface PowerSpectrum {
  power: Float64Array;
  fftW: number;
  fftH: number;
}

function computePowerSpectrum(
  lum: Float32Array,
  w: number,
  h: number,
): PowerSpectrum {
  const fftW = nextPow2(w);
  const fftH = nextPow2(h);

  const realBuf = new Float64Array(fftH * fftW);
  const imagBuf = new Float64Array(fftH * fftW);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      realBuf[y * fftW + x] = lum[y * w + x];
    }
  }

  const rowReal = new Float64Array(fftW);
  const rowImag = new Float64Array(fftW);
  for (let y = 0; y < fftH; y++) {
    for (let x = 0; x < fftW; x++) {
      rowReal[x] = realBuf[y * fftW + x];
      rowImag[x] = imagBuf[y * fftW + x];
    }
    fft1d(rowReal, rowImag);
    for (let x = 0; x < fftW; x++) {
      realBuf[y * fftW + x] = rowReal[x];
      imagBuf[y * fftW + x] = rowImag[x];
    }
  }

  const colReal = new Float64Array(fftH);
  const colImag = new Float64Array(fftH);
  for (let x = 0; x < fftW; x++) {
    for (let y = 0; y < fftH; y++) {
      colReal[y] = realBuf[y * fftW + x];
      colImag[y] = imagBuf[y * fftW + x];
    }
    fft1d(colReal, colImag);
    for (let y = 0; y < fftH; y++) {
      realBuf[y * fftW + x] = colReal[y];
      imagBuf[y * fftW + x] = colImag[y];
    }
  }

  const power = new Float64Array(fftH * fftW);
  for (let i = 0; i < fftH * fftW; i++) {
    power[i] = realBuf[i] * realBuf[i] + imagBuf[i] * imagBuf[i];
  }

  return { power, fftW, fftH };
}

function buildFftSpectrumPreview(
  ps: PowerSpectrum,
  size: number,
): Float32Array {
  const { power, fftW, fftH } = ps;
  const preview = new Float32Array(size * size);
  let maxLog = 0;

  for (let py = 0; py < size; py++) {
    const sy = Math.floor(((py + size / 2) % size) * (fftH / size));
    for (let px = 0; px < size; px++) {
      const sx = Math.floor(((px + size / 2) % size) * (fftW / size));
      const logVal = Math.log1p(power[sy * fftW + sx]);
      preview[py * size + px] = logVal;
      if (logVal > maxLog) maxLog = logVal;
    }
  }

  if (maxLog > 0) {
    for (let i = 0; i < preview.length; i++) {
      preview[i] /= maxLog;
    }
  }

  return preview;
}

// ---------------------------------------------------------------------------
// 6. Median Filter & Noise Analysis
// ---------------------------------------------------------------------------

function computeNoiseMetrics(
  lum: Float32Array,
  w: number,
  h: number,
): { metrics: NoiseMetrics; residual: Float32Array } {
  const noise = new Float32Array(w * h);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const neighbors = [
        lum[(y - 1) * w + (x - 1)],
        lum[(y - 1) * w + x],
        lum[(y - 1) * w + (x + 1)],
        lum[y * w + (x - 1)],
        lum[y * w + x],
        lum[y * w + (x + 1)],
        lum[(y + 1) * w + (x - 1)],
        lum[(y + 1) * w + x],
        lum[(y + 1) * w + (x + 1)],
      ].sort((a, b) => a - b);

      const idx = y * w + x;
      noise[idx] = Math.abs(lum[idx] - neighbors[4]);
    }
  }

  let sumLum = 0;
  let sumNoise = 0;
  let nonZeroCount = 0;

  for (let i = 0; i < lum.length; i++) {
    sumLum += lum[i];
    if (noise[i] > 0) {
      sumNoise += noise[i];
      nonZeroCount++;
    }
  }

  if (nonZeroCount === 0) {
    return { metrics: { snr: 100, uniformity: 0 }, residual: noise };
  }

  const avgLum = sumLum / Math.max(1, lum.length);
  const avgNoise = sumNoise / nonZeroCount;
  const snr = avgNoise > 1e-6 ? Math.min(100, avgLum / avgNoise) : 100;

  let sumSqDiff = 0;
  for (let i = 0; i < lum.length; i++) {
    if (noise[i] > 0) {
      sumSqDiff += (noise[i] - avgNoise) ** 2;
    }
  }
  const uniformity = Math.sqrt(sumSqDiff / nonZeroCount);

  return { metrics: { snr, uniformity }, residual: noise };
}

// ---------------------------------------------------------------------------
// 7. Error Level Analysis (ELA)
// ---------------------------------------------------------------------------

function computeELAMetrics(
  original: ImageData,
  resaved?: ImageData,
): {
  metrics: ELAMetrics;
  diffMap: Float32Array;
  lumDiffMap: Float32Array;
  chromaDiffMap: Float32Array;
} {
  const pixelCount = original.width * original.height;
  const diffMap = new Float32Array(pixelCount);
  const lumDiffMap = new Float32Array(pixelCount);
  const chromaDiffMap = new Float32Array(pixelCount);

  if (!resaved || resaved.data.length !== original.data.length) {
    return {
      metrics: { meanError: 0, peakError: 0 },
      diffMap,
      lumDiffMap,
      chromaDiffMap,
    };
  }

  let sumErr = 0;
  let maxErr = 0;

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    const oR = original.data[i];
    const oG = original.data[i + 1];
    const oB = original.data[i + 2];
    const rR = resaved.data[i];
    const rG = resaved.data[i + 1];
    const rB = resaved.data[i + 2];

    const dR = oR - rR;
    const dG = oG - rG;
    const dB = oB - rB;

    const err = (Math.abs(dR) + Math.abs(dG) + Math.abs(dB)) / 3;
    const lumErr = Math.abs(0.2126 * dR + 0.7152 * dG + 0.0722 * dB);
    const chromaErr =
      (Math.abs(dR - dG) + Math.abs(dG - dB) + Math.abs(dR - dB)) / 3;

    diffMap[p] = err;
    lumDiffMap[p] = lumErr;
    chromaDiffMap[p] = chromaErr;
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }

  return {
    metrics: {
      meanError: sumErr / Math.max(1, pixelCount),
      peakError: maxErr,
    },
    diffMap,
    lumDiffMap,
    chromaDiffMap,
  };
}

// ---------------------------------------------------------------------------
// 8. Radial profile & spectral slope
// ---------------------------------------------------------------------------

interface SpectralMetrics {
  spectralSlope: number;
  highFreqRatio: number;
  checkerboardStat: number;
}

function computeSpectralMetrics(ps: PowerSpectrum): SpectralMetrics {
  const { power, fftW, fftH } = ps;
  const cx = fftW / 2;
  const cy = fftH / 2;
  const maxR = Math.min(fftW, fftH) / 2;
  const rcutoff = maxR / 2;

  const binCount = Math.ceil(maxR);
  const binSum = new Float64Array(binCount);
  const binN = new Int32Array(binCount);

  let totalPower = 0;
  let highFreqPower = 0;
  let spikePower = 0;
  let nonSpikePower = 0;

  for (let y = 0; y < fftH; y++) {
    for (let x = 0; x < fftW; x++) {
      const fx = ((x + cx) % fftW) - cx;
      const fy = ((y + cy) % fftH) - cy;
      const r = Math.sqrt(fx * fx + fy * fy);
      if (r === 0 || r >= maxR) continue;
      const p = power[y * fftW + x];
      const bin = Math.floor(r);
      binSum[bin] += p;
      binN[bin]++;
      totalPower += p;
      if (r > rcutoff) highFreqPower += p;

      const isGrid =
        Math.abs(fx) % (fftW / 4) < 1 && Math.abs(fy) % (fftH / 4) < 1;
      if (isGrid) spikePower += p;
      else nonSpikePower += p;
    }
  }

  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  let fitN = 0;

  for (let bin = 1; bin < binCount; bin++) {
    if (binN[bin] === 0) continue;
    const r = bin + 0.5;
    if (r >= maxR / 2) continue;
    const s = binSum[bin] / binN[bin];
    if (s <= 0) continue;
    const lx = Math.log(r);
    const ly = Math.log(s);
    sumX += lx;
    sumY += ly;
    sumXX += lx * lx;
    sumXY += lx * ly;
    fitN++;
  }

  let spectralSlope = 2.0;
  if (fitN > 2) {
    const denom = fitN * sumXX - sumX * sumX;
    if (Math.abs(denom) > 1e-10) {
      const slope = (fitN * sumXY - sumX * sumY) / denom;
      spectralSlope = -slope;
    }
  }

  const highFreqRatio = totalPower > 0 ? highFreqPower / totalPower : 0;
  const checkerboardStat = nonSpikePower > 0 ? spikePower / nonSpikePower : 0;

  return { spectralSlope, highFreqRatio, checkerboardStat };
}

// ---------------------------------------------------------------------------
// 9. Drawing / Illustration vs Photograph Classification
// ---------------------------------------------------------------------------

function computeIllustrationAnalysis(
  imageData: ImageData,
  magnitude: Float32Array,
  noiseResidual: Float32Array,
  metadata?: MetadataFindings,
): IllustrationAnalysis {
  const { data, width, height } = imageData;
  const totalPixels = Math.max(1, width * height);

  // 1. Local flat-color region ratio, 5-bit RGB palette & 6-bit luminance histogram
  // Exclude pure-black studio backdrop pixels (r,g,b < 14) from flat/palette concentration
  // so black-backdrop studio photography is not mistaken for flat vector artwork.
  const colorBins = new Uint32Array(32768);
  const lumBins = new Uint32Array(64);
  let flatCount = 0;
  let veryFlatCount = 0;
  let interiorCount = 0;
  let brightPaperCount = 0;
  let warmParchmentCount = 0;
  let lowSaturationCount = 0;
  let nonBlackPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const isPureBlack = r < 14 && g < 14 && b < 14;
      if (!isPureBlack) {
        nonBlackPixels++;
        const bin = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        colorBins[bin]++;
        const lumByte = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
        lumBins[lumByte >> 2]++;
      }

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC - minC <= 24) {
        lowSaturationCount++;
        if (maxC >= 205) brightPaperCount++;
      }
      if (maxC >= 195 && minC >= 145 && maxC - minC <= 72) {
        warmParchmentCount++;
      }

      if (!isPureBlack && x < width - 1 && y < height - 1) {
        interiorCount++;
        const ir = i + 4;
        const ib = i + width * 4;
        const diff = Math.max(
          Math.abs(r - data[ir]),
          Math.abs(g - data[ir + 1]),
          Math.abs(b - data[ir + 2]),
          Math.abs(r - data[ib]),
          Math.abs(g - data[ib + 1]),
          Math.abs(b - data[ib + 2]),
        );
        if (diff <= 4) flatCount++;
        if (diff <= 1) veryFlatCount++;
      }
    }
  }

  const activePixels = Math.max(1, nonBlackPixels);
  const flatRegionRatio = flatCount / Math.max(1, interiorCount);
  const veryFlatRatio = veryFlatCount / Math.max(1, interiorCount);
  const brightPaperRatio = brightPaperCount / totalPixels;
  const warmParchmentRatio = warmParchmentCount / totalPixels;
  const lowSatRatio = lowSaturationCount / totalPixels;

  // Top-16 quantized 5-bit RGB bin concentration & unique color count
  const nonZeroCounts: number[] = [];
  for (let b = 0; b < colorBins.length; b++) {
    if (colorBins[b] > 0) nonZeroCounts.push(colorBins[b]);
  }
  const unique5BitColors = nonZeroCounts.length;
  nonZeroCounts.sort((a, b) => b - a);
  let top16Sum = 0;
  for (let k = 0; k < Math.min(16, nonZeroCounts.length); k++) {
    top16Sum += nonZeroCounts[k];
  }
  const topColorConcentration = top16Sum / activePixels;

  // Top-8 6-bit luminance concentration (separates drawings/etchings from B&W photos)
  const sortedLum = Array.from(lumBins).sort((a, b) => b - a);
  let top8LumSum = 0;
  for (let k = 0; k < 8; k++) {
    top8LumSum += sortedLum[k];
  }
  const top8LumConcentration = top8LumSum / activePixels;

  // 2. Bimodal edge distribution (flat fills + sharp ink/vector strokes vs mid micro-texture)
  let flatEdgePx = 0;
  let sharpEdgePx = 0;
  let smoothNoiseSum = 0;
  let smoothNoiseN = 0;

  for (let p = 0; p < totalPixels; p++) {
    const m = magnitude[p];
    if (m < 0.04) {
      flatEdgePx++;
      smoothNoiseSum += noiseResidual[p];
      smoothNoiseN++;
    } else if (m > 0.24) {
      sharpEdgePx++;
    }
  }

  const bimodalEdgeRatio = (flatEdgePx + sharpEdgePx) / totalPixels;
  const sharpEdgeRatio = sharpEdgePx / totalPixels;
  const smoothNoiseFloor = smoothNoiseN > 0 ? smoothNoiseSum / smoothNoiseN : 0;

  // 3. Score combination
  let score = 0;
  const signals: string[] = [];

  if (veryFlatRatio >= 0.45 && unique5BitColors <= 1600) {
    score += 36;
    signals.push(
      `Large ultra-flat color regions (${Math.round(veryFlatRatio * 100)}% uniform fills)`,
    );
  } else if (flatRegionRatio >= 0.62 && unique5BitColors <= 1300) {
    score += 28;
    signals.push(
      `High proportion of smooth, flat fills (${Math.round(flatRegionRatio * 100)}%)`,
    );
  } else if (flatRegionRatio >= 0.48 && unique5BitColors <= 1100) {
    score += 14;
    signals.push(
      `Elevated flat-region coverage (${Math.round(flatRegionRatio * 100)}%)`,
    );
  }

  if (topColorConcentration >= 0.62 && unique5BitColors <= 1400) {
    score += 32;
    signals.push(
      `Compact color palette (${Math.round(topColorConcentration * 100)}% of pixels in top 16 tones)`,
    );
  } else if (topColorConcentration >= 0.42 && unique5BitColors <= 1200) {
    score += 18;
    signals.push(
      `Concentrated tone palette (${Math.round(topColorConcentration * 100)}% in top 16 tones)`,
    );
  } else if (topColorConcentration >= 0.3 && unique5BitColors <= 900) {
    score += 8;
  }

  // Ink/pencil/etching or sepia illustration signature:
  // Narrow 5-bit color gamut combined with concentrated paper/ink luminance modes
  if (
    unique5BitColors <= 700 &&
    top8LumConcentration >= 0.41 &&
    topColorConcentration >= 0.42
  ) {
    score += 42;
    signals.push(
      `Restricted ink/sketch tonal gamut (${unique5BitColors} quantized tones, ${Math.round(top8LumConcentration * 100)}% luminance concentration)`,
    );
  } else if (
    warmParchmentRatio >= 0.22 &&
    topColorConcentration >= 0.34 &&
    unique5BitColors <= 1750 &&
    smoothNoiseFloor <= 0.006 &&
    !metadata?.hasExif
  ) {
    score += 60;
    signals.push(
      `Illustrated paper/parchment canvas signature (${Math.round(warmParchmentRatio * 100)}% paper tones with concentrated illustration palette)`,
    );
  } else if (
    brightPaperRatio >= 0.35 &&
    lowSatRatio >= 0.75 &&
    sharpEdgeRatio >= 0.04
  ) {
    score += 26;
    signals.push(
      `Paper/line-art luminance signature (${Math.round(brightPaperRatio * 100)}% light canvas with crisp ink strokes)`,
    );
  }

  if (top8LumConcentration >= 0.65 && unique5BitColors <= 1400) {
    score += 22;
    signals.push(
      `Posterized/stepped luminance bands (${Math.round(top8LumConcentration * 100)}% in top 8 brightness levels)`,
    );
  }

  if (
    bimodalEdgeRatio >= 0.8 &&
    sharpEdgeRatio >= 0.06 &&
    unique5BitColors <= 1600
  ) {
    score += 22;
    signals.push(
      `Bimodal ink/vector edge profile (${Math.round(bimodalEdgeRatio * 100)}% flat or hard strokes)`,
    );
  } else if (
    bimodalEdgeRatio >= 0.72 &&
    sharpEdgeRatio >= 0.04 &&
    unique5BitColors <= 1400
  ) {
    score += 12;
  }

  if (
    smoothNoiseFloor <= 0.0018 &&
    flatRegionRatio >= 0.32 &&
    unique5BitColors <= 1500
  ) {
    score += 20;
    signals.push(
      'Near-zero optical sensor noise in smooth areas (digital/vector rendering)',
    );
  } else if (
    smoothNoiseFloor <= 0.0032 &&
    flatRegionRatio >= 0.45 &&
    unique5BitColors <= 1300
  ) {
    score += 10;
  }

  if (
    metadata?.drawingSoftwareHints &&
    metadata.drawingSoftwareHints.length > 0
  ) {
    score += 45;
    signals.push(
      `Illustration software signature: ${metadata.drawingSoftwareHints.join(', ')}`,
    );
  }

  // Authentic camera EXIF reduces drawing likelihood unless pixel evidence is extreme
  if (metadata && (metadata.cameraMake || metadata.cameraModel)) {
    score -= 22;
  }

  // Guard against solid uniform 1-color synthetic images without strokes or drawing metadata
  if (
    sharpEdgeRatio < 0.001 &&
    unique5BitColors <= 2 &&
    !(
      metadata?.drawingSoftwareHints && metadata.drawingSoftwareHints.length > 0
    )
  ) {
    score = Math.min(score, 30);
  }

  // Uniform solid single-color test images without edges should not trigger strong photo verdicts
  const drawingLikelihood = Math.max(0, Math.min(100, Math.round(score)));

  let classification: MediaTypeClassification = 'PHOTOGRAPH';
  if (drawingLikelihood >= 58) {
    classification = 'ILLUSTRATION_OR_DRAWING';
  } else if (drawingLikelihood >= 38) {
    classification = 'HYBRID_GRAPHIC';
  }

  if (signals.length === 0) {
    signals.push(
      'Continuous optical tonal gradients and natural micro-texture consistent with a camera photograph.',
    );
  }

  return {
    isDrawing: classification === 'ILLUSTRATION_OR_DRAWING',
    drawingLikelihood,
    classification,
    flatRegionRatio,
    topColorConcentration,
    bimodalEdgeRatio,
    smoothNoiseFloor,
    signals,
  };
}

// ---------------------------------------------------------------------------
// 10. Localized Edit / Tampering Detection
// ---------------------------------------------------------------------------

function computeMedian(values: Float64Array | number[]): number {
  if (values.length === 0) return 0;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function computeMad(values: Float64Array | number[], med: number): number {
  if (values.length === 0) return 0;
  const absDevs = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    absDevs[i] = Math.abs(values[i] - med);
  }
  return computeMedian(absDevs);
}

function detectCopyMoveRegions(
  lum: Float32Array,
  gx: Float32Array,
  gy: Float32Array,
  imageData: ImageData,
  width: number,
  height: number,
  blockSize: number,
  cols: number,
  rows: number,
): {
  regions: Omit<EditedRegion, 'id'>[];
  cloneMask: Float32Array;
} {
  const cloneMask = new Float32Array(cols * rows);
  if (cols < 6 || rows < 6) {
    return { regions: [], cloneMask };
  }

  // Use 50% overlapping patches (stride = blockSize/2) so clones pasted at arbitrary
  // pixel offsets still align closely enough for high-correlation matching.
  const stride = Math.max(4, blockSize >> 1);
  const sCols = Math.floor((width - blockSize) / stride) + 1;
  const sRows = Math.floor((height - blockSize) / stride) + 1;
  const patchCount = sCols * sRows;

  const FEAT_DIM = 8;
  const activeIndices: number[] = [];
  const feats = new Float32Array(patchCount * FEAT_DIM);
  const half = Math.max(1, blockSize >> 1);
  const qArea = half * half;
  const data = imageData.data;

  for (let sy = 0; sy < sRows; sy++) {
    for (let sx = 0; sx < sCols; sx++) {
      const x0 = sx * stride;
      const y0 = sy * stride;
      let q0 = 0;
      let q1 = 0;
      let q2 = 0;
      let q3 = 0;
      let rgSum = 0;
      let bgSum = 0;
      let sum = 0;
      let sumSq = 0;
      let c11 = 0;
      let c12 = 0;
      let c22 = 0;

      for (let dy = 0; dy < blockSize; dy++) {
        for (let dx = 0; dx < blockSize; dx++) {
          const p = (y0 + dy) * width + (x0 + dx);
          const v = lum[p];
          sum += v;
          sumSq += v * v;
          const vx = gx[p];
          const vy = gy[p];
          c11 += vx * vx;
          c12 += vx * vy;
          c22 += vy * vy;
          if (dy < half) {
            if (dx < half) q0 += v;
            else q1 += v;
          } else {
            if (dx < half) q2 += v;
            else q3 += v;
          }
          const i = p * 4;
          rgSum += (data[i] - data[i + 1]) / 255;
          bgSum += (data[i + 2] - data[i + 1]) / 255;
        }
      }

      const n = blockSize * blockSize;
      const mean = sum / n;
      const variance = Math.max(0, sumSq / n - mean * mean);
      if (variance < 0.003) continue;

      // Require genuine 2D texture/cornerness (both structure-tensor eigenvalues non-trivial)
      // to reject 1D straight edges like hoses, horizons, fences, or building lines.
      c11 /= n;
      c12 /= n;
      c22 /= n;
      const trace = c11 + c22;
      const det = c11 * c22 - c12 * c12;
      const disc = Math.sqrt(Math.max(0, (trace / 2) ** 2 - det));
      const l1 = trace / 2 + disc;
      const l2 = trace / 2 - disc;
      if (l1 < 0.005 || l2 < 0.0008 || l2 / (l1 + 1e-8) < 0.1) continue;

      const idx = sy * sCols + sx;
      const off = idx * FEAT_DIM;
      feats[off] = q0 / qArea;
      feats[off + 1] = q1 / qArea;
      feats[off + 2] = q2 / qArea;
      feats[off + 3] = q3 / qArea;
      feats[off + 4] = rgSum / n;
      feats[off + 5] = bgSum / n;
      feats[off + 6] = mean;
      feats[off + 7] = Math.sqrt(variance);
      activeIndices.push(idx);
    }
  }

  if (activeIndices.length < 8) {
    return { regions: [], cloneMask };
  }

  activeIndices.sort(
    (a, b) => feats[a * FEAT_DIM + 6] - feats[b * FEAT_DIM + 6],
  );

  const shiftVotes = new Map<string, Array<[number, number]>>();
  const WINDOW = 72;

  for (let i = 0; i < activeIndices.length; i++) {
    const p1 = activeIndices[i];
    const off1 = p1 * FEAT_DIM;
    const x1 = p1 % sCols;
    const y1 = Math.floor(p1 / sCols);

    const limit = Math.min(activeIndices.length, i + WINDOW);
    for (let j = i + 1; j < limit; j++) {
      const p2 = activeIndices[j];
      const off2 = p2 * FEAT_DIM;
      if (Math.abs(feats[off1 + 6] - feats[off2 + 6]) > 0.032) break;

      const x2 = p2 % sCols;
      const y2 = Math.floor(p2 / sCols);
      if (Math.hypot(x2 - x1, y2 - y1) < 5) continue;

      let l1 = 0;
      for (let k = 0; k < FEAT_DIM; k++) {
        l1 += Math.abs(feats[off1 + k] - feats[off2 + k]);
      }
      if (l1 > 0.22) continue;

      const swap = x2 < x1 || (x2 === x1 && y2 < y1);
      const srcP = swap ? p2 : p1;
      const dstP = swap ? p1 : p2;
      const dx = (dstP % sCols) - (srcP % sCols);
      const dy = Math.floor(dstP / sCols) - Math.floor(srcP / sCols);
      const key = `${dx},${dy}`;
      let list = shiftVotes.get(key);
      if (!list) {
        list = [];
        shiftVotes.set(key, list);
      }
      list.push([srcP, dstP]);
    }
  }

  const verifiedRegions: Omit<EditedRegion, 'id'>[] = [];
  const usedPatches = new Set<number>();

  const candidates = Array.from(shiftVotes.entries())
    .filter(([, pairs]) => pairs.length >= 4)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 24);

  for (const [key, pairs] of candidates) {
    // Refine sub-stride pixel alignment in [-4, +4] (step 2) on the first 2 pairs
    const [dxStr, dyStr] = key.split(',');
    const baseDxPx = Number(dxStr) * stride;
    const baseDyPx = Number(dyStr) * stride;

    let bestSubDx = 0;
    let bestSubDy = 0;
    let bestProbeCorr = -1;
    const probePairs = pairs.slice(0, 3);
    for (let ody = -4; ody <= 4; ody += 2) {
      for (let odx = -4; odx <= 4; odx += 2) {
        let corrSum = 0;
        let valid = 0;
        for (const [srcP] of probePairs) {
          const sx0 = (srcP % sCols) * stride;
          const sy0 = Math.floor(srcP / sCols) * stride;
          const dx0 = sx0 + baseDxPx + odx;
          const dy0 = sy0 + baseDyPx + ody;
          if (
            dx0 < 0 ||
            dy0 < 0 ||
            dx0 + blockSize > width ||
            dy0 + blockSize > height
          )
            continue;
          let sA = 0;
          let sB = 0;
          let sAA = 0;
          let sBB = 0;
          let sAB = 0;
          const n = blockSize * blockSize;
          for (let py = 0; py < blockSize; py++) {
            for (let px = 0; px < blockSize; px++) {
              const a = lum[(sy0 + py) * width + (sx0 + px)];
              const b = lum[(dy0 + py) * width + (dx0 + px)];
              sA += a;
              sB += b;
              sAA += a * a;
              sBB += b * b;
              sAB += a * b;
            }
          }
          const cov = sAB / n - (sA / n) * (sB / n);
          const varA = Math.max(1e-8, sAA / n - (sA / n) ** 2);
          const varB = Math.max(1e-8, sBB / n - (sB / n) ** 2);
          corrSum += cov / Math.sqrt(varA * varB);
          valid++;
        }
        if (valid > 0 && corrSum / valid > bestProbeCorr) {
          bestProbeCorr = corrSum / valid;
          bestSubDx = odx;
          bestSubDy = ody;
        }
      }
    }

    if (bestProbeCorr < 0.85) continue;

    const shiftPxX = baseDxPx + bestSubDx;
    const shiftPxY = baseDyPx + bestSubDy;

    const confirmedPairs: Array<[number, number, number]> = [];
    for (const [srcP, dstP] of pairs) {
      if (usedPatches.has(dstP)) continue;
      const sx0 = (srcP % sCols) * stride;
      const sy0 = Math.floor(srcP / sCols) * stride;
      const dx0 = sx0 + shiftPxX;
      const dy0 = sy0 + shiftPxY;
      if (
        dx0 < 0 ||
        dy0 < 0 ||
        dx0 + blockSize > width ||
        dy0 + blockSize > height
      )
        continue;

      let sumAbs = 0;
      let sA = 0;
      let sB = 0;
      let sAA = 0;
      let sBB = 0;
      let sAB = 0;
      const n = blockSize * blockSize;
      for (let py = 0; py < blockSize; py++) {
        for (let px = 0; px < blockSize; px++) {
          const a = lum[(sy0 + py) * width + (sx0 + px)];
          const b = lum[(dy0 + py) * width + (dx0 + px)];
          sumAbs += Math.abs(a - b);
          sA += a;
          sB += b;
          sAA += a * a;
          sBB += b * b;
          sAB += a * b;
        }
      }

      const mad = sumAbs / n;
      const cov = sAB / n - (sA / n) * (sB / n);
      const varA = Math.max(1e-8, sAA / n - (sA / n) ** 2);
      const varB = Math.max(1e-8, sBB / n - (sB / n) ** 2);
      const corr = cov / Math.sqrt(varA * varB);

      if (mad < 0.042 && corr > 0.935) {
        confirmedPairs.push([srcP, dstP, corr]);
      }
    }

    if (confirmedPairs.length < 6) continue;

    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let corrSum = 0;
    for (const [srcP, dstP, corr] of confirmedPairs) {
      usedPatches.add(dstP);
      const sx0 = (srcP % sCols) * stride;
      const sy0 = Math.floor(srcP / sCols) * stride;
      const dx0 = sx0 + shiftPxX;
      const dy0 = sy0 + shiftPxY;
      if (dx0 < minX) minX = dx0;
      if (dx0 + blockSize > maxX) maxX = dx0 + blockSize;
      if (dy0 < minY) minY = dy0;
      if (dy0 + blockSize > maxY) maxY = dy0 + blockSize;

      const dBx = Math.min(cols - 1, Math.floor((dx0 + half) / blockSize));
      const dBy = Math.min(rows - 1, Math.floor((dy0 + half) / blockSize));
      const sBx = Math.min(cols - 1, Math.floor((sx0 + half) / blockSize));
      const sBy = Math.min(rows - 1, Math.floor((sy0 + half) / blockSize));
      cloneMask[dBy * cols + dBx] = Math.max(cloneMask[dBy * cols + dBx], 1);
      cloneMask[sBy * cols + sBx] = Math.max(cloneMask[sBy * cols + sBx], 0.5);
      corrSum += corr;
    }

    const avgCorr = corrSum / confirmedPairs.length;
    const score = Math.min(98, Math.max(78, Math.round(avgCorr * 97)));

    verifiedRegions.push({
      x: minX / width,
      y: minY / height,
      width: Math.min(1, (maxX - minX) / width),
      height: Math.min(1, (maxY - minY) / height),
      score,
      elaZScore: 0,
      noiseDeviation: Number((avgCorr * 5).toFixed(2)),
      reason: `Copy-move clone-stamp duplication detected (${confirmedPairs.length} matched 2D texture patches, ${Math.round(avgCorr * 100)}% pixel correlation, offset ${shiftPxX}px,${shiftPxY}px).`,
    });
  }

  return { regions: verifiedRegions, cloneMask };
}

function computeTamperingAnalysis(
  imageData: ImageData,
  lum: Float32Array,
  gx: Float32Array,
  gy: Float32Array,
  width: number,
  height: number,
  elaDiffMap: Float32Array,
  lumDiffMap: Float32Array,
  chromaDiffMap: Float32Array,
  magnitude: Float32Array,
  noiseResidual: Float32Array,
  elaMetrics: ELAMetrics,
  illustration: IllustrationAnalysis,
  metadata?: MetadataFindings,
): TamperingAnalysis {
  const tamperingMap = new Float32Array(width * height);
  const signals: string[] = [];

  const hasEditingMetadata = Boolean(
    (metadata?.editingSoftwareHints &&
      metadata.editingSoftwareHints.length > 0) ||
    metadata?.hasEditHistory,
  );

  if (
    metadata?.editingSoftwareHints &&
    metadata.editingSoftwareHints.length > 0
  ) {
    signals.push(
      `Photo-editing software tag detected: ${metadata.editingSoftwareHints.join(', ')}`,
    );
  }
  if (metadata?.hasEditHistory) {
    signals.push('XMP document edit history markers detected in file metadata');
  }

  // Pure drawings/illustrations have artificial flat-fill vs ink-stroke ELA contrast;
  // do not report photographic tampering unless photo-editing metadata is present.
  if (illustration.isDrawing && !hasEditingMetadata) {
    return {
      isEdited: false,
      editLikelihood: 0,
      editedAreaPercent: 0,
      regions: [],
      tamperingMap,
      signals: [
        'Localized photo-tampering check skipped for non-photographic drawing/illustration.',
      ],
    };
  }

  const blockSize = Math.max(
    8,
    Math.min(16, Math.floor(Math.min(width, height) / 10)),
  );
  const cols = Math.floor(width / blockSize);
  const rows = Math.floor(height / blockSize);
  const blockCount = cols * rows;

  if (cols < 3 || rows < 3) {
    const metaScore = hasEditingMetadata ? 40 : 0;
    return {
      isEdited: false,
      editLikelihood: metaScore,
      editedAreaPercent: 0,
      regions: [],
      tamperingMap,
      signals:
        signals.length > 0
          ? signals
          : [
              'Image resolution too small for localized block-grid tampering analysis.',
            ],
    };
  }

  const blockEla = new Float64Array(blockCount);
  const blockChroma = new Float64Array(blockCount);
  const blockEdge = new Float64Array(blockCount);
  const blockNoise = new Float64Array(blockCount);

  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let sEla = 0;
      let sChroma = 0;
      let sEdge = 0;
      let sNoise = 0;
      let n = 0;

      const y0 = by * blockSize;
      const x0 = bx * blockSize;
      for (let y = y0; y < y0 + blockSize; y++) {
        for (let x = x0; x < x0 + blockSize; x++) {
          const p = y * width + x;
          sEla += 0.62 * elaDiffMap[p] + 0.38 * lumDiffMap[p];
          sChroma += chromaDiffMap[p];
          sEdge += magnitude[p];
          sNoise += noiseResidual[p];
          n++;
        }
      }

      const bIdx = by * cols + bx;
      blockEla[bIdx] = sEla / n;
      blockChroma[bIdx] = sChroma / n;
      blockEdge[bIdx] = sEdge / n;
      blockNoise[bIdx] = sNoise / n;
    }
  }

  // Copy-move (clone-stamp) detection catches duplicated regions even with zero ELA difference
  const copyMove = detectCopyMoveRegions(
    lum,
    gx,
    gy,
    imageData,
    width,
    height,
    blockSize,
    cols,
    rows,
  );

  const hasElaSignal =
    elaMetrics.peakError > 0.5 && elaMetrics.meanError > 0.02;

  // Edge-normalized Luminance ELA: subtract global linear trend expectedEla(edge)
  // Using luminance (Y) eliminates JPEG 4:2:0 chroma-subsampling false positives on
  // vivid blue/red objects in genuine unedited photographs.
  const elaResidual = new Float64Array(blockCount);
  if (hasElaSignal) {
    let meanX = 0;
    let meanY = 0;
    for (let b = 0; b < blockCount; b++) {
      meanX += blockEdge[b];
      meanY += blockEla[b];
    }
    meanX /= blockCount;
    meanY /= blockCount;

    let num = 0;
    let den = 0;
    for (let b = 0; b < blockCount; b++) {
      const dx = blockEdge[b] - meanX;
      num += dx * (blockEla[b] - meanY);
      den += dx * dx;
    }
    const slope = den > 1e-8 ? Math.max(0, num / den) : 0;
    const intercept = meanY - slope * meanX;

    for (let b = 0; b < blockCount; b++) {
      elaResidual[b] = blockEla[b] - (intercept + slope * blockEdge[b]);
    }
  }

  // Compute median/MAD ELA baseline on textured foreground blocks (excluding pure-black
  // studio backdrops and ultra-smooth telephoto bokeh) so sharp real subjects aren't flagged!
  const texturedElaRes: number[] = [];
  const texturedChroma: number[] = [];
  for (let b = 0; b < blockCount; b++) {
    if (blockEdge[b] >= 0.05) {
      texturedElaRes.push(elaResidual[b]);
      texturedChroma.push(blockChroma[b]);
    }
  }
  const elaSample = texturedElaRes.length >= 16 ? texturedElaRes : elaResidual;
  const chromaSample =
    texturedChroma.length >= 16 ? texturedChroma : blockChroma;

  const medElaRes = computeMedian(elaSample);
  const madElaRes = Math.max(0.38, 1.4826 * computeMad(elaSample, medElaRes));

  const medChroma = computeMedian(chromaSample);
  const madChroma = Math.max(
    0.45,
    1.4826 * computeMad(chromaSample, medChroma),
  );

  const logNoise = new Float64Array(blockCount);
  for (let b = 0; b < blockCount; b++) {
    logNoise[b] = Math.log(blockNoise[b] + 0.002);
  }
  const medLogNoise = computeMedian(logNoise);
  const madLogNoise = Math.max(
    0.28,
    1.4826 * computeMad(logNoise, medLogNoise),
  );

  const elaZ = new Float64Array(blockCount);
  const chromaZ = new Float64Array(blockCount);
  const noiseZ = new Float64Array(blockCount);
  const blurDropZ = new Float64Array(blockCount);
  const localSpikeZ = new Float64Array(blockCount);
  const ringNoise = new Float64Array(blockCount);
  const rawScore = new Float64Array(blockCount);

  for (let b = 0; b < blockCount; b++) {
    elaZ[b] = hasElaSignal ? (elaResidual[b] - medElaRes) / madElaRes : 0;
    chromaZ[b] = hasElaSignal ? (blockChroma[b] - medChroma) / madChroma : 0;
    const edgeWeight = Math.min(1, blockEdge[b] / 0.08);
    noiseZ[b] =
      (Math.abs(logNoise[b] - medLogNoise) / madLogNoise) *
      (0.4 + 0.6 * edgeWeight);
  }

  // Local-ring noise contrast: compares each block against its 4 surrounding directional
  // neighborhoods (top, bottom, left, right averaged across radius 3-5 blocks).
  // Natural sky/water stays smooth in at least one direction (minSide < 0.0055), whereas an
  // enclosed airbrushed/blurred patch is surrounded by natural texture on all 4 sides.
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let sTop = 0;
      let cTop = 0;
      let sBot = 0;
      let cBot = 0;
      let sLeft = 0;
      let cLeft = 0;
      let sRight = 0;
      let cRight = 0;

      for (let step = 3; step <= 5; step++) {
        if (by - step >= 0) {
          sTop += blockNoise[(by - step) * cols + bx];
          cTop++;
        }
        if (by + step < rows) {
          sBot += blockNoise[(by + step) * cols + bx];
          cBot++;
        }
        if (bx - step >= 0) {
          sLeft += blockNoise[by * cols + (bx - step)];
          cLeft++;
        }
        if (bx + step < cols) {
          sRight += blockNoise[by * cols + (bx + step)];
          cRight++;
        }
      }

      const b = by * cols + bx;
      ringNoise[b] = blockNoise[b];

      // Enclosed localized blur / airbrushing / smudge check (all 4 directions have texture)
      if (cTop > 0 && cBot > 0 && cLeft > 0 && cRight > 0) {
        const minSide = Math.min(
          sTop / cTop,
          sBot / cBot,
          sLeft / cLeft,
          sRight / cRight,
        );
        if (minSide >= 0.0055 && blockNoise[b] < 0.0014) {
          const dropRatio = minSide / (blockNoise[b] + 0.00025);
          if (dropRatio >= 8.5) {
            blurDropZ[b] = Math.min(8, (dropRatio - 4.0) * 0.95);
          }
        }
      }

      // Localized mosaic / pixelation redaction check (axis-aligned tile-grid detector):
      // True mosaic/pixelation produces sharp horizontal AND vertical step boundaries
      // separated by flat tile interiors (row/col mean jumps >= 2.6x median interior diff).
      if (blockEdge[b] > 0.08 && blockSize >= 12) {
        const x0 = bx * blockSize;
        const y0 = by * blockSize;
        const rowDiffs: number[] = [];
        const colDiffs: number[] = [];
        for (let dy = 0; dy < blockSize - 1; dy++) {
          let sRow = 0;
          for (let dx = 0; dx < blockSize; dx++) {
            const p = (y0 + dy) * width + (x0 + dx);
            sRow += Math.abs(lum[p] - lum[p + width]);
          }
          rowDiffs.push(sRow / blockSize);
        }
        for (let dx = 0; dx < blockSize - 1; dx++) {
          let sCol = 0;
          for (let dy = 0; dy < blockSize; dy++) {
            const p = (y0 + dy) * width + (x0 + dx);
            sCol += Math.abs(lum[p] - lum[p + 1]);
          }
          colDiffs.push(sCol / blockSize);
        }
        const medRow = computeMedian(rowDiffs);
        const medCol = computeMedian(colDiffs);
        if (medRow < 0.02 && medCol < 0.02) {
          let strongRows = 0;
          let strongCols = 0;
          for (const v of rowDiffs) {
            if (v > Math.max(0.032, medRow * 3.0)) strongRows++;
          }
          for (const v of colDiffs) {
            if (v > Math.max(0.032, medCol * 3.0)) strongCols++;
          }
          if (
            strongRows >= 2 &&
            strongCols >= 2 &&
            strongRows <= 6 &&
            strongCols <= 6
          ) {
            localSpikeZ[b] = Math.min(
              7.5,
              4.5 + (strongRows + strongCols) * 0.45,
            );
          }
        }
      }

      rawScore[b] = Math.max(
        Math.max(0, elaZ[b]) * 0.72 +
          Math.max(0, chromaZ[b] - 0.8) * 0.1 +
          Math.max(0, noiseZ[b] - 1.3) * 0.18,
        Math.max(0, noiseZ[b] - 4.0) * 0.45,
        blurDropZ[b] * 0.9,
        localSpikeZ[b] * 0.9,
        copyMove.cloneMask[b] * 4.4,
      );
    }
  }

  // Spatial smoothing to suppress isolated 1-block edge noise
  const smoothed = new Float64Array(blockCount);
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = by + dy;
          const nx = bx + dx;
          if (ny >= 0 && ny < rows && nx >= 0 && nx < cols) {
            sum += rawScore[ny * cols + nx];
            count++;
          }
        }
      }
      const center = rawScore[by * cols + bx];
      smoothed[by * cols + bx] = 0.55 * center + 0.45 * (sum / count);
    }
  }

  // Upsample block anomaly score to pixel-resolution tamperingMap [0, 1]
  for (let y = 0; y < height; y++) {
    const gy = Math.min(rows - 1, Math.max(0, y / blockSize - 0.5));
    const y0 = Math.floor(gy);
    const y1 = Math.min(rows - 1, y0 + 1);
    const ty = gy - y0;
    for (let x = 0; x < width; x++) {
      const gx = Math.min(cols - 1, Math.max(0, x / blockSize - 0.5));
      const x0 = Math.floor(gx);
      const x1 = Math.min(cols - 1, x0 + 1);
      const tx = gx - x0;

      const v00 = smoothed[y0 * cols + x0];
      const v10 = smoothed[y0 * cols + x1];
      const v01 = smoothed[y1 * cols + x0];
      const v11 = smoothed[y1 * cols + x1];
      const interp =
        (v00 * (1 - tx) + v10 * tx) * (1 - ty) +
        (v01 * (1 - tx) + v11 * tx) * ty;

      // Map z-score range [1.2, 5.4] -> [0, 1]
      tamperingMap[y * width + x] = Math.max(
        0,
        Math.min(1, (interp - 1.2) / 4.2),
      );
    }
  }

  // Connected-component clustering for edited regions
  const zThreshold = 2.35;
  const suspicious = new Uint8Array(blockCount);
  for (let b = 0; b < blockCount; b++) {
    const strongEla = hasElaSignal && elaResidual[b] >= 1.15 && elaZ[b] >= 2.25;
    const strongNoise =
      noiseZ[b] >= 3.5 &&
      Math.abs(blockNoise[b] - Math.exp(medLogNoise)) > 0.009;
    const strongBlur = blurDropZ[b] >= 2.8 && blockNoise[b] < 0.0035;
    const strongLocalSpike = localSpikeZ[b] >= 3.2;
    if (
      smoothed[b] >= zThreshold &&
      (strongEla || strongNoise || strongBlur || strongLocalSpike)
    ) {
      suspicious[b] = 1;
    }
  }

  const visited = new Uint8Array(blockCount);
  const rawRegions: Omit<EditedRegion, 'id'>[] = [];

  for (let start = 0; start < blockCount; start++) {
    if (!suspicious[start] || visited[start]) continue;

    const queue = [start];
    visited[start] = 1;
    let minBx = cols;
    let maxBx = 0;
    let minBy = rows;
    let maxBy = 0;
    let compBlocks = 0;
    let peakZ = 0;
    let sumZ = 0;
    let peakElaZ = 0;
    let peakNoiseZ = 0;
    let peakBlurZ = 0;
    let peakMosaicZ = 0;

    while (queue.length > 0) {
      const cur = queue.pop()!;
      const cx = cur % cols;
      const cy = Math.floor(cur / cols);
      compBlocks++;

      if (cx < minBx) minBx = cx;
      if (cx > maxBx) maxBx = cx;
      if (cy < minBy) minBy = cy;
      if (cy > maxBy) maxBy = cy;

      const sVal = smoothed[cur];
      sumZ += sVal;
      if (sVal > peakZ) peakZ = sVal;
      if (elaZ[cur] > peakElaZ) peakElaZ = elaZ[cur];
      if (noiseZ[cur] > peakNoiseZ) peakNoiseZ = noiseZ[cur];
      if (blurDropZ[cur] > peakBlurZ) peakBlurZ = blurDropZ[cur];
      if (localSpikeZ[cur] > peakMosaicZ) peakMosaicZ = localSpikeZ[cur];

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const nIdx = ny * cols + nx;
          if (suspicious[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }
    }

    const areaFraction = compBlocks / blockCount;
    const boxW = Math.min(1, ((maxBx - minBx + 1) * blockSize) / width);
    const boxH = Math.min(1, ((maxBy - minBy + 1) * blockSize) / height);
    // Skip tiny 1-block specks, skip global >55% bands/silhouettes, and require >= 4 blocks for mosaic-only hits
    const isMosaicOnly =
      peakMosaicZ >= 3.2 && peakElaZ < 2.4 && peakBlurZ < 2.8;
    if (isMosaicOnly && compBlocks < 4) continue;
    if (compBlocks < 2 && peakZ < 4.4) continue;
    if (areaFraction > 0.55 || boxW * boxH > 0.65) continue;

    const meanZ = sumZ / compBlocks;
    const regionScore = Math.max(
      35,
      Math.min(99, Math.round((peakZ * 0.55 + meanZ * 0.45) * 18)),
    );

    let reason = `Combined compression (+${peakElaZ.toFixed(1)}σ) and local noise mismatch (${peakNoiseZ.toFixed(1)}σ).`;
    if (peakMosaicZ >= 3.2 && peakElaZ < 2.4) {
      reason = `Localized mosaic/pixelation step-grid artifact detected (${peakMosaicZ.toFixed(1)}σ flat-tile and hard-step discontinuity).`;
    } else if (peakBlurZ >= 2.8 && peakElaZ < 2.4) {
      reason = `Localized smoothing/blurring anomaly (${peakBlurZ.toFixed(1)}σ drop in micro-texture), consistent with airbrushing, smudge, or denoising.`;
    } else if (peakElaZ >= 2.8 && peakNoiseZ < 2.2) {
      reason = `Elevated JPEG re-compression residual (+${peakElaZ.toFixed(1)}σ above edge-expected baseline), consistent with splicing, recoloring, sharpening, or pixelation.`;
    } else if (peakNoiseZ >= 2.8 && peakElaZ < 2.2) {
      reason = `Localized noise-floor discontinuity (${peakNoiseZ.toFixed(1)}σ), consistent with retouching, blurring, or AI inpainting.`;
    }

    rawRegions.push({
      x: (minBx * blockSize) / width,
      y: (minBy * blockSize) / height,
      width: Math.min(1, ((maxBx - minBx + 1) * blockSize) / width),
      height: Math.min(1, ((maxBy - minBy + 1) * blockSize) / height),
      score: regionScore,
      elaZScore: Number(peakElaZ.toFixed(2)),
      noiseDeviation: Number(Math.max(peakNoiseZ, peakBlurZ).toFixed(2)),
      reason,
    });
  }

  for (const cmRegion of copyMove.regions) {
    rawRegions.push(cmRegion);
  }

  rawRegions.sort((a, b) => b.score - a.score);
  const regions: EditedRegion[] = rawRegions
    .slice(0, 5)
    .map((r, index) => ({ ...r, id: index + 1 }));

  const editedAreaPercent = Number(
    Math.min(
      100,
      regions.reduce((acc, r) => acc + r.width * r.height * 100, 0),
    ).toFixed(1),
  );

  let editScore = 0;
  if (regions.length > 0) {
    const topScore = regions[0].score;
    editScore += Math.round(topScore * 0.78);
    if (regions.length >= 2) editScore += 8;
    signals.push(
      `${regions.length} localized forensic anomaly ${regions.length === 1 ? 'region' : 'regions'} detected (~${editedAreaPercent}% of image area).`,
    );
  }
  if (
    metadata?.editingSoftwareHints &&
    metadata.editingSoftwareHints.length > 0
  ) {
    editScore += 26;
  }
  if (metadata?.hasEditHistory) {
    editScore += 14;
  }

  const editLikelihood = Math.max(0, Math.min(100, editScore));
  const isEdited =
    (regions.length > 0 && editLikelihood >= 58) || editLikelihood >= 68;

  if (signals.length === 0) {
    signals.push(
      'Consistent JPEG re-compression and sensor noise levels across the image; no localized tampering hotspots detected.',
    );
  }

  return {
    isEdited,
    editLikelihood,
    editedAreaPercent,
    regions,
    tamperingMap,
    signals,
  };
}

// ---------------------------------------------------------------------------
// 11. Modern Diffusion / Synthetic Rendering Pixel Cues
// ---------------------------------------------------------------------------

interface SyntheticRenderingCues {
  /** Heuristic diffusion/synthetic score (0-100) from dynamic range, hyper-saturation, and residual kurtosis. */
  diffusionScore: number;
  satP90: number;
  clippedRatio: number;
  residualKurtosis: number;
}

function computeSyntheticRenderingCues(
  imageData: ImageData,
  lum: Float32Array,
  metadata?: MetadataFindings,
): SyntheticRenderingCues {
  const { data, width, height } = imageData;
  const total = Math.max(1, width * height);
  const satBins = new Uint32Array(101);
  let clipped = 0;

  for (let i = 0; i < total; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx > 0.02 ? (mx - mn) / mx : 0;
    satBins[Math.min(100, Math.round(sat * 100))]++;
    if (mx >= 0.992 || mn <= 0.008) clipped++;
  }

  let acc = 0;
  let satP90 = 0;
  const target = total * 0.9;
  for (let b = 0; b <= 100; b++) {
    acc += satBins[b];
    if (acc >= target) {
      satP90 = b / 100;
      break;
    }
  }
  const clippedRatio = clipped / total;

  // Laplacian residual kurtosis (diffusion models produce spiky high-kurtosis edge residuals
  // paired with overly smooth mid-regions)
  let sum2 = 0;
  let sum4 = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      const ly =
        lum[p] -
        0.25 * (lum[p - 1] + lum[p + 1] + lum[p - width] + lum[p + width]);
      const l2 = ly * ly;
      sum2 += l2;
      sum4 += l2 * l2;
      count++;
    }
  }
  const mean2 = sum2 / Math.max(1, count);
  const residualKurtosis =
    mean2 > 1e-10 ? sum4 / Math.max(1, count) / (mean2 * mean2) : 0;

  let score = 0;
  // Diffusion/CFG tone-mapping pushes simultaneous high saturation & shadow/highlight clipping
  // without authentic camera EXIF headers.
  if (satP90 >= 0.85 && clippedRatio >= 0.042) {
    score += 58;
  } else if (satP90 >= 0.89) {
    score += 24;
  } else if (clippedRatio >= 0.12) {
    score += 24;
  }

  if (residualKurtosis >= 29 && clippedRatio >= 0.06) {
    score += 56;
  } else if (residualKurtosis >= 26 && clippedRatio >= 0.08) {
    score += 28;
  }

  if (metadata) {
    if (metadata.cameraMake || metadata.cameraModel) {
      score = Math.max(0, score - 45);
    } else if (metadata.hasExif) {
      score = Math.max(0, score - 35);
    }
  }

  return {
    diffusionScore: Math.max(0, Math.min(100, Math.round(score))),
    satP90,
    clippedRatio,
    residualKurtosis,
  };
}

// ---------------------------------------------------------------------------
// 12. Verdict & AI Likelihood classification
// ---------------------------------------------------------------------------

function classifyVerdict(
  phys: PhysicalTests,
  beta: number,
  eta: number,
  ela: ELAMetrics,
  checkerboard: number,
  illustration: IllustrationAnalysis,
  tampering: TamperingAnalysis,
  syntheticCues: SyntheticRenderingCues,
  metadata?: MetadataFindings,
): VerdictType {
  if (metadata && metadata.aiGeneratorHints.length > 0) {
    return 'AI_GENERATED';
  }

  if (illustration.isDrawing) {
    return 'DRAWING';
  }

  // High-confidence localized tampering (e.g., copy-move clone-stamp, mosaic redaction,
  // airbrushing, or strong ELA splice) takes precedence over global tone heuristics.
  if (
    tampering.isEdited &&
    tampering.regions.length > 0 &&
    phys.noCheckerboarding &&
    (tampering.editLikelihood >= 68 ||
      Boolean(metadata?.cameraMake || metadata?.cameraModel))
  ) {
    return 'EDITED';
  }

  if (syntheticCues.diffusionScore >= 55 && !metadata?.hasExif) {
    return 'AI_GENERATED';
  }

  if (
    tampering.isEdited &&
    tampering.regions.length > 0 &&
    phys.noCheckerboarding &&
    phys.lightConsistency
  ) {
    return 'EDITED';
  }

  const allPass =
    phys.lightConsistency &&
    phys.gradientStructure &&
    phys.frequencyNormal &&
    phys.noCheckerboarding;

  if (allPass && ela.meanError > 0.5) return 'REAL';

  if (phys.lightConsistency && !phys.frequencyNormal && eta < 0.01) {
    return 'REAL_COMPRESSED';
  }

  if (phys.lightConsistency && !phys.gradientStructure) {
    return 'REAL_HIGH_TEXTURE';
  }

  if (checkerboard > 0.05 || !phys.noCheckerboarding) {
    return 'AI_GENERATED';
  }

  if (!phys.lightConsistency && eta > 0.25) {
    return 'AI_GENERATED';
  }

  if (ela.meanError < 0.1 && beta < 1.4) {
    return 'AI_GENERATED';
  }

  if (!phys.lightConsistency) {
    if (beta > 3.1 && beta <= 3.25 && metadata?.hasExif && eta < 0.01) {
      return 'REAL_COMPRESSED';
    }
    return beta < 1.6 || (beta > 3.1 && !metadata?.hasExif)
      ? 'AI_GENERATED'
      : 'SUSPICIOUS';
  }

  return 'POSSIBLE_AI';
}

function computeAiLikelihood(
  verdict: VerdictType,
  phys: PhysicalTests,
  ela: ELAMetrics,
  checkerboard: number,
  illustration: IllustrationAnalysis,
  syntheticCues: SyntheticRenderingCues,
  metadata?: MetadataFindings,
): number {
  let score = 20;

  if (!phys.lightConsistency) score += 28;
  if (!phys.noCheckerboarding) score += 30;
  if (checkerboard > 0.05) score += 15;
  if (!phys.gradientStructure) score += 12;
  if (!phys.frequencyNormal) score += 12;
  if (ela.meanError > 0 && ela.meanError < 0.15) score += 10;
  if (syntheticCues.diffusionScore >= 40) {
    score += Math.round(syntheticCues.diffusionScore * 0.55);
  }

  if (metadata) {
    if (metadata.aiGeneratorHints.length > 0) score += 45;
    if (metadata.cameraMake || metadata.cameraModel) score -= 18;
  }

  if (verdict === 'REAL') score = Math.min(score, 22);
  if (verdict === 'REAL_COMPRESSED' || verdict === 'REAL_HIGH_TEXTURE') {
    score = Math.min(score, 35);
  }
  if (verdict === 'EDITED') {
    score = Math.min(score, 45);
  }
  if (verdict === 'DRAWING' && !metadata?.aiGeneratorHints.length) {
    // Camera-physics tests are less conclusive for non-photographic drawings
    score = Math.min(score, 42);
  }
  if (verdict === 'AI_GENERATED') score = Math.max(score, 72);

  // Subtle adjustment if graphic hybrid has no camera EXIF
  if (
    illustration.classification === 'HYBRID_GRAPHIC' &&
    verdict === 'POSSIBLE_AI'
  ) {
    score = Math.min(score, 55);
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

// ---------------------------------------------------------------------------
// 12. Public entry points
// ---------------------------------------------------------------------------

export function analyzeImage(
  imageData: ImageData,
  resavedImageData?: ImageData,
  metadata?: MetadataFindings,
): AnalysisResult {
  const { width, height } = imageData;

  const lum = toLuminance(imageData);
  const { gx, gy, magnitude } = computeGradients(lum, width, height);
  const gradientMetrics = computeGradientPCA(gx, gy);

  const ps = computePowerSpectrum(lum, width, height);
  const { spectralSlope, highFreqRatio, checkerboardStat } =
    computeSpectralMetrics(ps);
  const fftSpectrum = buildFftSpectrumPreview(ps, FFT_PREVIEW_SIZE);

  const frequencyMetrics: FrequencyMetrics = {
    spectralSlope,
    highFreqRatio,
    checkerboardStat,
  };

  const { metrics: noiseMetrics, residual: noiseResidual } =
    computeNoiseMetrics(lum, width, height);
  const {
    metrics: elaMetrics,
    diffMap: elaDiffMap,
    lumDiffMap,
    chromaDiffMap,
  } = computeELAMetrics(imageData, resavedImageData);

  const physicalTests: PhysicalTests = {
    lightConsistency: spectralSlope >= 1.6 && spectralSlope <= 3.1,
    gradientStructure: gradientMetrics.anisotropy > 1.15,
    frequencyNormal: highFreqRatio >= 0.01 && highFreqRatio <= 0.25,
    noCheckerboarding: checkerboardStat < 0.02,
  };

  const illustrationAnalysis = computeIllustrationAnalysis(
    imageData,
    magnitude,
    noiseResidual,
    metadata,
  );

  const tamperingAnalysis = computeTamperingAnalysis(
    imageData,
    lum,
    gx,
    gy,
    width,
    height,
    elaDiffMap,
    lumDiffMap,
    chromaDiffMap,
    magnitude,
    noiseResidual,
    elaMetrics,
    illustrationAnalysis,
    metadata,
  );

  const syntheticCues = computeSyntheticRenderingCues(imageData, lum, metadata);

  const verdict = classifyVerdict(
    physicalTests,
    spectralSlope,
    highFreqRatio,
    elaMetrics,
    checkerboardStat,
    illustrationAnalysis,
    tamperingAnalysis,
    syntheticCues,
    metadata,
  );

  const aiLikelihood = computeAiLikelihood(
    verdict,
    physicalTests,
    elaMetrics,
    checkerboardStat,
    illustrationAnalysis,
    syntheticCues,
    metadata,
  );

  return {
    verdict,
    aiLikelihood,
    gradientMetrics,
    frequencyMetrics,
    elaMetrics,
    noiseMetrics,
    physicalTests,
    illustrationAnalysis,
    tamperingAnalysis,
    ...(metadata ? { metadata } : {}),
    gradientMagnitude: magnitude,
    elaDiffMap,
    fftSpectrum,
    fftPreviewSize: FFT_PREVIEW_SIZE,
    width,
    height,
  };
}

export async function loadImageData(file: File): Promise<{
  imageData: ImageData;
  resavedImageData: ImageData;
  objectUrl: string;
  originalWidth: number;
  originalHeight: number;
}> {
  const objectUrl = URL.createObjectURL(file);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const originalWidth = img.naturalWidth;
      const originalHeight = img.naturalHeight;
      let w = originalWidth;
      let h = originalHeight;

      if (w > MAX_DIM || h > MAX_DIM) {
        if (w >= h) {
          h = Math.round((h / w) * MAX_DIM);
          w = MAX_DIM;
        } else {
          w = Math.round((w / h) * MAX_DIM);
          h = MAX_DIM;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not initialize 2D canvas context.'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const resavedUrl = canvas.toDataURL('image/jpeg', 0.9);
      const resavedImg = new Image();
      resavedImg.onload = () => {
        ctx.drawImage(resavedImg, 0, 0);
        const resavedImageData = ctx.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        resolve({
          imageData,
          resavedImageData,
          objectUrl,
          originalWidth,
          originalHeight,
        });
      };
      resavedImg.onerror = () => {
        // Fallback to original imageData if JPEG re-encoding fails
        resolve({
          imageData,
          resavedImageData: imageData,
          objectUrl,
          originalWidth,
          originalHeight,
        });
      };
      resavedImg.src = resavedUrl;
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}
