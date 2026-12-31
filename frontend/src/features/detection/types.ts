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
  editingSoftwareHints?: string[];
  drawingSoftwareHints?: string[];
  hasEditHistory?: boolean;
}

export type MediaTypeClassification =
  'PHOTOGRAPH' | 'HYBRID_GRAPHIC' | 'ILLUSTRATION_OR_DRAWING';

export interface IllustrationAnalysis {
  /** True when the image appears to be a drawing, illustration, or non-photographic artwork. */
  isDrawing: boolean;
  /** Heuristic likelihood (0-100) that the image is a drawing/illustration rather than a photograph. */
  drawingLikelihood: number;
  classification: MediaTypeClassification;
  /** Fraction of pixels in flat/uniform-color regions. */
  flatRegionRatio: number;
  /** Fraction of pixels concentrated in the top 16 quantized color bins. */
  topColorConcentration: number;
  /** Ratio of flat + sharp ink/vector edge pixels vs natural micro-texture pixels. */
  bimodalEdgeRatio: number;
  /** Median residual noise floor inside smooth regions. */
  smoothNoiseFloor: number;
  /** Human-readable signals supporting the media classification. */
  signals: string[];
}

export interface EditedRegion {
  id: number;
  /** Normalized bounding box [0, 1] relative to image dimensions. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Anomaly intensity score (0-100). */
  score: number;
  /** Peak edge-normalized ELA z-score inside the region. */
  elaZScore: number;
  /** Local noise deviation relative to the image median. */
  noiseDeviation: number;
  /** Human-readable reason explaining why this region was flagged. */
  reason: string;
}

export interface TamperingAnalysis {
  /** True when localized editing, splicing, or retouching anomalies are detected. */
  isEdited: boolean;
  /** Heuristic likelihood (0-100) that the image was edited or locally tampered. */
  editLikelihood: number;
  /** Percentage of image area covered by flagged regions (0-100). */
  editedAreaPercent: number;
  /** Flagged suspicious regions sorted by anomaly score descending. */
  regions: EditedRegion[];
  /** Pixel-resolution normalized anomaly intensity map [0, 1] (width x height). */
  tamperingMap: Float32Array;
  /** Human-readable forensic cues explaining the edit assessment. */
  signals: string[];
}

export type VerdictType =
  | 'REAL'
  | 'REAL_COMPRESSED'
  | 'REAL_HIGH_TEXTURE'
  | 'EDITED'
  | 'DRAWING'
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
  illustrationAnalysis: IllustrationAnalysis;
  tamperingAnalysis: TamperingAnalysis;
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
  'gemini' | 'openai' | 'claude' | 'openai-compatible';

export type VisionStorageMode = 'memory' | 'session' | 'local';

export interface VisionProviderConfig {
  provider: VisionProviderId;
  apiKey: string;
  model: string;
  storageMode: VisionStorageMode;
  baseUrl?: string;
}

export type AiVisionVerdict = 'LIKELY_REAL' | 'UNCERTAIN' | 'LIKELY_AI';

export type AiVisionMediaType =
  'PHOTOGRAPH' | 'DRAWING_OR_ILLUSTRATION' | 'DIGITAL_GRAPHIC';

export interface AiVisionOpinion {
  provider: VisionProviderId;
  model: string;
  verdict: AiVisionVerdict;
  confidence: number;
  summary: string;
  visualArtifacts: string[];
  authenticityCues: string[];
  mediaType?: AiVisionMediaType;
  isEdited?: boolean;
  editedAreas?: string[];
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
