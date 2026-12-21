/**
 * Gradient Field PCA & Spectral Forensics Detector (browser implementation).
 *
 * Implements BT.709 luminance conversion, Sobel gradient PCA, 2D FFT spectral
 * slope & checkerboard detection, Error Level Analysis (ELA), and noise SNR
 * estimation to distinguish real photographs from AI-generated images.
 */
import type {
  AnalysisResult,
  ELAMetrics,
  FrequencyMetrics,
  GradientMetrics,
  MetadataFindings,
  NoiseMetrics,
  PhysicalTests,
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
): NoiseMetrics {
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
    return { snr: 100, uniformity: 0 };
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

  return { snr, uniformity };
}

// ---------------------------------------------------------------------------
// 7. Error Level Analysis (ELA)
// ---------------------------------------------------------------------------

function computeELAMetrics(
  original: ImageData,
  resaved?: ImageData,
): { metrics: ELAMetrics; diffMap: Float32Array } {
  const pixelCount = original.width * original.height;
  const diffMap = new Float32Array(pixelCount);

  if (!resaved || resaved.data.length !== original.data.length) {
    return { metrics: { meanError: 0, peakError: 0 }, diffMap };
  }

  let sumErr = 0;
  let maxErr = 0;

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    const rDiff = Math.abs(original.data[i] - resaved.data[i]);
    const gDiff = Math.abs(original.data[i + 1] - resaved.data[i + 1]);
    const bDiff = Math.abs(original.data[i + 2] - resaved.data[i + 2]);

    const err = (rDiff + gDiff + bDiff) / 3;
    diffMap[p] = err;
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }

  return {
    metrics: {
      meanError: sumErr / Math.max(1, pixelCount),
      peakError: maxErr,
    },
    diffMap,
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
// 9. Verdict & AI Likelihood classification
// ---------------------------------------------------------------------------

function classifyVerdict(
  phys: PhysicalTests,
  beta: number,
  eta: number,
  ela: ELAMetrics,
  checkerboard: number,
  metadata?: MetadataFindings,
): VerdictType {
  if (metadata && metadata.aiGeneratorHints.length > 0) {
    return 'AI_GENERATED';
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
    return beta < 1.6 ? 'AI_GENERATED' : 'SUSPICIOUS';
  }

  return 'POSSIBLE_AI';
}

function computeAiLikelihood(
  verdict: VerdictType,
  phys: PhysicalTests,
  ela: ELAMetrics,
  checkerboard: number,
  metadata?: MetadataFindings,
): number {
  let score = 20;

  if (!phys.lightConsistency) score += 28;
  if (!phys.noCheckerboarding) score += 30;
  if (checkerboard > 0.05) score += 15;
  if (!phys.gradientStructure) score += 12;
  if (!phys.frequencyNormal) score += 12;
  if (ela.meanError > 0 && ela.meanError < 0.15) score += 10;

  if (metadata) {
    if (metadata.aiGeneratorHints.length > 0) score += 45;
    if (metadata.cameraMake || metadata.cameraModel) score -= 18;
  }

  if (verdict === 'REAL') score = Math.min(score, 22);
  if (verdict === 'REAL_COMPRESSED' || verdict === 'REAL_HIGH_TEXTURE') {
    score = Math.min(score, 35);
  }
  if (verdict === 'AI_GENERATED') score = Math.max(score, 72);

  return Math.max(0, Math.min(100, Math.round(score)));
}

// ---------------------------------------------------------------------------
// 10. Public entry points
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

  const noiseMetrics = computeNoiseMetrics(lum, width, height);
  const { metrics: elaMetrics, diffMap: elaDiffMap } = computeELAMetrics(
    imageData,
    resavedImageData,
  );

  const physicalTests: PhysicalTests = {
    lightConsistency: spectralSlope >= 1.6 && spectralSlope <= 2.6,
    gradientStructure: gradientMetrics.anisotropy > 1.15,
    frequencyNormal: highFreqRatio >= 0.01 && highFreqRatio <= 0.25,
    noCheckerboarding: checkerboardStat < 0.02,
  };

  const verdict = classifyVerdict(
    physicalTests,
    spectralSlope,
    highFreqRatio,
    elaMetrics,
    checkerboardStat,
    metadata,
  );

  const aiLikelihood = computeAiLikelihood(
    verdict,
    physicalTests,
    elaMetrics,
    checkerboardStat,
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
