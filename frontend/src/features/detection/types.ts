export interface GradientMetrics {
  /** Anisotropy (ρ): ratio of principal eigenvalues λ1/λ2. Measures directionality of gradients. */
  anisotropy: number;
  /** Coherence (κ): normalized eigenvalue separation ((λ1-λ2)/(λ1+λ2))^2. Measures how well-aligned gradients are. */
  coherence: number;
  /** Energy (E): total gradient magnitude λ1+λ2. Measures overall texture intensity. */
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
  /** β in [1.6, 2.6]: consistent with natural light physics */
  lightConsistency: boolean;
  /** ρ > 1.15: directional gradients from physical lighting */
  gradientStructure: boolean;
  /** η in [0.01, 0.25]: normal high-frequency energy */
  frequencyNormal: boolean;
  /** χ < 0.02: absence of periodic upsampling artifacts */
  noCheckerboarding: boolean;
}

export interface MetadataFindings {
  format: string;
  fileSizeBytes: number;
  originalWidth: number;
  originalHeight: number;
  hasExif: boolean;
  hasC2pa: boolean;
  cameraMake?: string;
  cameraModel?: string;
  software?: string;
  aiGeneratorHints: string[];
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
  /** Heuristic AI likelihood score from 0 (very likely real) to 100 (very likely AI). */
  aiLikelihood: number;
  gradientMetrics: GradientMetrics;
  frequencyMetrics: FrequencyMetrics;
  elaMetrics: ELAMetrics;
  noiseMetrics: NoiseMetrics;
  physicalTests: PhysicalTests;
  metadata?: MetadataFindings;
  /** Raw gradient magnitude values (same size as analysed image). */
  gradientMagnitude: Float32Array;
  /** Pixel-wise amplified ELA difference map (same size as analysed image). */
  elaDiffMap: Float32Array;
  /** Centered 2D log power spectrum normalized to [0, 1] (fftPreviewSize x fftPreviewSize). */
  fftSpectrum: Float32Array;
  fftPreviewSize: number;
  /** Width of the analysed image. */
  width: number;
  /** Height of the analysed image. */
  height: number;
}

export type VisionProviderId =
  | 'gemini'
  | 'openai'
  | 'claude'
  | 'openai-compatible';

export type VisionStorageMode = 'memory' | 'session' | 'local';

export interface VisionProviderConfig {
  provider: VisionProviderId;
  apiKey: string;
  model: string;
  storageMode: VisionStorageMode;
  baseUrl?: string;
}

export type AiVisionVerdict = 'LIKELY_REAL' | 'UNCERTAIN' | 'LIKELY_AI';

export interface AiVisionOpinion {
  provider: VisionProviderId;
  model: string;
  verdict: AiVisionVerdict;
  confidence: number;
  summary: string;
  visualArtifacts: string[];
  authenticityCues: string[];
  analyzedAt: string;
}

export interface AnalysisHistoryItem {
  id: string;
  filename: string;
  previewUrl: string;
  verdict: VerdictType;
  aiLikelihood: number;
  analyzedAt: string;
  result: AnalysisResult;
  aiOpinion?: AiVisionOpinion;
}
