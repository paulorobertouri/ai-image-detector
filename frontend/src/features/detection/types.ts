export interface GradientMetrics {
  /** Anisotropy (ρ): ratio of principal eigenvalues λ₁/λ₂. Measures directionality of gradients. */
  anisotropy: number;
  /** Coherence (κ): normalized eigenvalue separation ((λ₁−λ₂)/(λ₁+λ₂))². Measures how well-aligned gradients are. */
  coherence: number;
  /** Energy (E): total gradient magnitude λ₁+λ₂. Measures overall texture intensity. */
  energy: number;
}

export interface FrequencyMetrics {
  /** Spectral slope (β): power-law exponent of radially-averaged power spectrum. Natural images are typically 1.6 - 2.6. */
  spectralSlope: number;
  /** High-frequency ratio (η): fraction of energy above Nyquist/4. Detects unusual high-frequency noise. */
  highFreqRatio: number;
  /** Checkerboard artifacts (χ): detects periodic spikes in the spectrum common in GAN/Diffusion upsampling. */
  checkerboardStat: number;
}

export interface ELAMetrics {
  /** Mean Error: average difference between original and resaved JPEG. */
  meanError: number;
  /** Peak Error: maximum difference found in any pixel. */
  peakError: number;
}

export interface NoiseMetrics {
  /** Signal-to-Noise Ratio (SNR): estimate of sensor noise vs signal. */
  snr: number;
  /** Noise Uniformity: measures how consistent the noise is across the image. */
  uniformity: number;
}

export interface PhysicalTests {
  /** β ∈ [1.6, 2.6] — consistent with natural light physics */
  lightConsistency: boolean;
  /** ρ > 1.15 — directional gradients from physical lighting */
  gradientStructure: boolean;
  /** η ∈ [0.01, 0.25] — normal high-frequency energy */
  frequencyNormal: boolean;
  /** χ < threshold — absence of periodic upsampling artifacts */
  noCheckerboarding: boolean;
}

export type VerdictType =
  | 'REAL'
  | 'REAL_COMPRESSED'
  | 'REAL_HIGH_TEXTURE'
  | 'AI_GENERATED'
  | 'SUSPICIOUS'
  | 'POSSIBLE_AI';

export interface AnalysisResult {
  verdict: VerdictType;
  gradientMetrics: GradientMetrics;
  frequencyMetrics: FrequencyMetrics;
  elaMetrics: ELAMetrics;
  noiseMetrics: NoiseMetrics;
  physicalTests: PhysicalTests;
  /** Raw gradient magnitude values (same size as analysed image) */
  gradientMagnitude: Float32Array;
  /** Width of the analysed image */
  width: number;
  /** Height of the analysed image */
  height: number;
}
