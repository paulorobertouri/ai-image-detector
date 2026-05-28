export interface GradientMetrics {
  /** Anisotropy (ρ): ratio of principal eigenvalues λ₁/λ₂ */
  anisotropy: number;
  /** Coherence (κ): normalized eigenvalue separation ((λ₁−λ₂)/(λ₁+λ₂))² */
  coherence: number;
  /** Energy (E): total gradient magnitude λ₁+λ₂ */
  energy: number;
}

export interface FrequencyMetrics {
  /** Spectral slope (β): power-law exponent of radially-averaged power spectrum */
  spectralSlope: number;
  /** High-frequency ratio (η): fraction of energy above Nyquist/4 */
  highFreqRatio: number;
}

export interface PhysicalTests {
  /** β ∈ [1.6, 2.6] — consistent with natural light physics */
  lightConsistency: boolean;
  /** ρ > 1.15 — directional gradients from physical lighting */
  gradientStructure: boolean;
  /** η ∈ [0.01, 0.25] — normal high-frequency energy */
  frequencyNormal: boolean;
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
  physicalTests: PhysicalTests;
  /** Raw gradient magnitude values (same size as analysed image) */
  gradientMagnitude: Float32Array;
  /** Width of the analysed image */
  width: number;
  /** Height of the analysed image */
  height: number;
}
