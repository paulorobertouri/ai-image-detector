/**
 * Gradient Field PCA Detector — browser implementation.
 *
 * Implements the methodology described in the gradient-field-pca-detector
 * reference project: BT.709 luminance conversion, Sobel gradient PCA, and
 * 2-D FFT spectral analysis to distinguish real photographs from AI-generated
 * images (especially diffusion-model outputs).
 */
import type {
  AnalysisResult,
  ELAMetrics,
  FrequencyMetrics,
  GradientMetrics,
  NoiseMetrics,
  PhysicalTests,
  VerdictType,
} from './types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum dimension (px) for analysis — larger images are downscaled. */
const MAX_DIM = 512;

/** Maximum number of gradient vectors sampled for PCA. */
const MAX_PCA_SAMPLES = 50_000;

// ---------------------------------------------------------------------------
// 1. Luminance conversion  (BT.709)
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
      // Sobel-3x3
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
// 3. Gradient PCA  (2×2 covariance — analytic eigendecomposition)
// ---------------------------------------------------------------------------

function computeGradientPCA(
  gx: Float32Array,
  gy: Float32Array,
): GradientMetrics {
  const n = gx.length;

  // Sample indices for efficiency
  const sampleSize = Math.min(n, MAX_PCA_SAMPLES);
  const step = Math.max(1, Math.floor(n / sampleSize));

  // Covariance components: C = (1/N) * [[Σgx², Σgx·gy], [Σgx·gy, Σgy²]]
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
  c11 /= count;
  c12 /= count;
  c22 /= count;

  // Analytic eigenvalues of [[c11, c12], [c12, c22]]
  const trace = c11 + c22;
  const det = c11 * c22 - c12 * c12;
  const disc = Math.sqrt(Math.max(0, (trace / 2) ** 2 - det));

  const lambda1 = trace / 2 + disc; // larger eigenvalue
  const lambda2 = trace / 2 - disc; // smaller eigenvalue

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
// 4. 1-D Cooley–Tukey FFT  (in-place, radix-2 DIT)
// ---------------------------------------------------------------------------

function fft1d(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  if (n <= 1) return;

  // Bit-reversal permutation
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

  // Butterfly stages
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

/** Next power of two ≥ n */
function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

interface PowerSpectrum {
  power: Float64Array; // flat array [row * fftH + col]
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

  // Allocate 2-D real/imag buffers (fftH × fftW)
  const realBuf = new Float64Array(fftH * fftW);
  const imagBuf = new Float64Array(fftH * fftW);

  // Copy luminance into real buffer (zero-padded)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      realBuf[y * fftW + x] = lum[y * w + x];
    }
  }

  // FFT each row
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

  // FFT each column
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

  // Power spectrum P(u,v) = |F(u,v)|²
  const power = new Float64Array(fftH * fftW);
  for (let i = 0; i < fftH * fftW; i++) {
    power[i] = realBuf[i] * realBuf[i] + imagBuf[i] * imagBuf[i];
  }

  return { power, fftW, fftH };
}

// ---------------------------------------------------------------------------
// 7. Median Filter & Noise Analysis
// ---------------------------------------------------------------------------

function computeNoiseMetrics(
  lum: Float32Array,
  w: number,
  h: number,
): NoiseMetrics {
  const denoised = new Float32Array(w * h);
  const noise = new Float32Array(w * h);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      // 3x3 Median Filter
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

      const med = neighbors[4];
      const idx = y * w + x;
      denoised[idx] = med;
      noise[idx] = Math.abs(lum[idx] - med);
    }
  }

  let sumLum = 0;
  let sumNoise = 0;
  let count = 0;
  for (let i = 0; i < lum.length; i++) {
    if (
      noise[i] === 0 &&
      i % w !== 0 &&
      i % w !== w - 1 &&
      i >= w &&
      i < w * (h - 1)
    )
      continue;
    sumLum += lum[i];
    sumNoise += noise[i];
    count++;
  }

  const avgLum = sumLum / lum.length;
  const avgNoise = sumNoise / count;

  // SNR estimate (simplified)
  const snr = avgNoise > 1e-6 ? avgLum / avgNoise : 100;

  // Uniformity: standard deviation of noise
  let sumSqDiff = 0;
  for (let i = 0; i < lum.length; i++) {
    if (noise[i] === 0) continue;
    sumSqDiff += (noise[i] - avgNoise) ** 2;
  }
  const uniformity = Math.sqrt(sumSqDiff / count);

  return { snr, uniformity };
}

// ---------------------------------------------------------------------------
// 8. Error Level Analysis (ELA)
// ---------------------------------------------------------------------------

function computeELAMetrics(
  original: ImageData,
  resaved: ImageData,
): ELAMetrics {
  const n = original.data.length;
  let sumErr = 0;
  let maxErr = 0;
  let count = 0;

  for (let i = 0; i < n; i += 4) {
    const rDiff = Math.abs(original.data[i] - resaved.data[i]);
    const gDiff = Math.abs(original.data[i + 1] - resaved.data[i + 1]);
    const bDiff = Math.abs(original.data[i + 2] - resaved.data[i + 2]);

    const err = (rDiff + gDiff + bDiff) / 3;
    sumErr += err;
    if (err > maxErr) maxErr = err;
    count++;
  }

  return {
    meanError: sumErr / count,
    peakError: maxErr,
  };
}

// ---------------------------------------------------------------------------
// 9. Radial profile & spectral slope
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
  const rcutoff = maxR / 2; // Nyquist/4 = min(M,N)/4 in spec

  // Build radial bins — one bin per integer radius up to maxR
  const binCount = Math.ceil(maxR);
  const binSum = new Float64Array(binCount);
  const binN = new Int32Array(binCount);

  let totalPower = 0;
  let highFreqPower = 0;

  // For checkerboard detection: look for spikes at specific frequencies
  // Common upsampling artifacts appear at 1/2 or 1/4 of Nyquist
  let spikePower = 0;
  let nonSpikePower = 0;

  for (let y = 0; y < fftH; y++) {
    for (let x = 0; x < fftW; x++) {
      // Shift so DC is at centre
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

      // Spikes often occur at grid-like positions (upsampling artifacts)
      const isGrid =
        Math.abs(fx) % (fftW / 4) < 1 && Math.abs(fy) % (fftH / 4) < 1;
      if (isGrid) spikePower += p;
      else nonSpikePower += p;
    }
  }

  // Radially-averaged spectrum S(r)
  // Fit log(S) = -β·log(r) + c  via least-squares in log–log space
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  let fitN = 0;

  for (let bin = 1; bin < binCount; bin++) {
    if (binN[bin] === 0) continue;
    const r = bin + 0.5;
    if (r >= maxR / 2) continue; // restrict to r < min(M,N)/4 per spec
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

  let spectralSlope = 2.0; // default to natural image value
  if (fitN > 2) {
    const denom = fitN * sumXX - sumX * sumX;
    if (Math.abs(denom) > 1e-10) {
      const slope = (fitN * sumXY - sumX * sumY) / denom;
      spectralSlope = -slope; // β = -slope of log-log fit
    }
  }

  const highFreqRatio = totalPower > 0 ? highFreqPower / totalPower : 0;
  const checkerboardStat = nonSpikePower > 0 ? spikePower / nonSpikePower : 0;

  return { spectralSlope, highFreqRatio, checkerboardStat };
}

// ---------------------------------------------------------------------------
// 10. Verdict classification
// ---------------------------------------------------------------------------

function classifyVerdict(
  phys: PhysicalTests,
  beta: number,
  eta: number,
  ela: ELAMetrics,
  checkerboard: number,
): VerdictType {
  const allPass =
    phys.lightConsistency &&
    phys.gradientStructure &&
    phys.frequencyNormal &&
    phys.noCheckerboarding;

  if (allPass && ela.meanError > 0.5) return 'REAL';

  // Natural β but low η → heavy compression
  if (phys.lightConsistency && !phys.frequencyNormal && eta < 0.01) {
    return 'REAL_COMPRESSED';
  }

  // Natural β but low ρ → high-texture scene
  if (phys.lightConsistency && !phys.gradientStructure) {
    return 'REAL_HIGH_TEXTURE';
  }

  // Strong checkerboarding is a very high indicator of AI
  if (checkerboard > 0.05 || !phys.noCheckerboarding) {
    return 'AI_GENERATED';
  }

  // Fails light consistency with high-frequency noise → AI artefacts
  if (!phys.lightConsistency && eta > 0.25) {
    return 'AI_GENERATED';
  }

  // Very low ELA error in a high-res image often suggests synthetic generation
  if (ela.meanError < 0.1 && beta < 1.4) {
    return 'AI_GENERATED';
  }

  // Fails light consistency only
  if (!phys.lightConsistency) {
    return beta < 1.6 ? 'AI_GENERATED' : 'SUSPICIOUS';
  }

  return 'POSSIBLE_AI';
}

// ---------------------------------------------------------------------------
// 11. Public entry point
// ---------------------------------------------------------------------------

/**
 * Analyse an ImageData object and return the full detection result.
 */
export function analyzeImage(
  imageData: ImageData,
  resavedImageData?: ImageData,
): AnalysisResult {
  const { width, height } = imageData;

  // Luminance
  const lum = toLuminance(imageData);

  // Gradients
  const { gx, gy, magnitude } = computeGradients(lum, width, height);

  // PCA
  const gradientMetrics = computeGradientPCA(gx, gy);

  // Power spectrum
  const ps = computePowerSpectrum(lum, width, height);
  const { spectralSlope, highFreqRatio, checkerboardStat } =
    computeSpectralMetrics(ps);

  const frequencyMetrics: FrequencyMetrics = {
    spectralSlope,
    highFreqRatio,
    checkerboardStat,
  };

  // Noise Analysis
  const noiseMetrics = computeNoiseMetrics(lum, width, height);

  // ELA (if resaved data provided)
  const elaMetrics = resavedImageData
    ? computeELAMetrics(imageData, resavedImageData)
    : { meanError: 0, peakError: 0 };

  // Physical tests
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
  );

  return {
    verdict,
    gradientMetrics,
    frequencyMetrics,
    elaMetrics,
    noiseMetrics,
    physicalTests,
    gradientMagnitude: magnitude,
    width,
    height,
  };
}

/**
 * Load a File into an ImageData, downscaling to MAX_DIM if needed.
 * Returns a promise so it can be called from a React hook.
 * Now also returns a resaved version for ELA.
 */
export async function loadImageData(file: File): Promise<{
  imageData: ImageData;
  resavedImageData: ImageData;
  objectUrl: string;
}> {
  const objectUrl = URL.createObjectURL(file);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { naturalWidth: w, naturalHeight: h } = img;

      // Downscale preserving aspect ratio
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
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get 2D context'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);

      // Create resaved version for ELA
      const resavedUrl = canvas.toDataURL('image/jpeg', 0.9);
      const resavedImg = new Image();
      resavedImg.onload = () => {
        ctx.drawImage(resavedImg, 0, 0);
        const resavedImageData = ctx.getImageData(0, 0, w, h);
        resolve({ imageData, resavedImageData, objectUrl });
      };
      resavedImg.src = resavedUrl;
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = objectUrl;
  });
}
