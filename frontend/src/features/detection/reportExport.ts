import type { AiVisionOpinion, AnalysisResult } from './types';

export interface ForensicReportPayload {
  filename: string;
  analyzedAt: string;
  verdict: AnalysisResult['verdict'];
  aiLikelihood: number;
  dimensions: {
    analyzedWidth: number;
    analyzedHeight: number;
    originalWidth?: number;
    originalHeight?: number;
  };
  physicalTests: AnalysisResult['physicalTests'];
  gradientMetrics: AnalysisResult['gradientMetrics'];
  frequencyMetrics: AnalysisResult['frequencyMetrics'];
  elaMetrics: AnalysisResult['elaMetrics'];
  noiseMetrics: AnalysisResult['noiseMetrics'];
  metadata?: AnalysisResult['metadata'];
  aiVisionOpinion?: AiVisionOpinion;
}

export function buildForensicReport(
  filename: string,
  result: AnalysisResult,
  aiVisionOpinion?: AiVisionOpinion,
): ForensicReportPayload {
  return {
    filename,
    analyzedAt: new Date().toISOString(),
    verdict: result.verdict,
    aiLikelihood: result.aiLikelihood,
    dimensions: {
      analyzedWidth: result.width,
      analyzedHeight: result.height,
      ...(result.metadata
        ? {
            originalWidth: result.metadata.originalWidth,
            originalHeight: result.metadata.originalHeight,
          }
        : {}),
    },
    physicalTests: result.physicalTests,
    gradientMetrics: result.gradientMetrics,
    frequencyMetrics: result.frequencyMetrics,
    elaMetrics: result.elaMetrics,
    noiseMetrics: result.noiseMetrics,
    ...(result.metadata ? { metadata: result.metadata } : {}),
    ...(aiVisionOpinion ? { aiVisionOpinion } : {}),
  };
}

export function toForensicReportMarkdown(
  report: ForensicReportPayload,
): string {
  const lines = [
    '# AI Image Forensic Report',
    '',
    `- **File:** ${report.filename}`,
    `- **Analyzed at:** ${report.analyzedAt}`,
    `- **Pixel Forensics Verdict:** ${report.verdict}`,
    `- **Estimated AI Likelihood:** ${report.aiLikelihood}%`,
    `- **Analyzed Size:** ${report.dimensions.analyzedWidth}x${report.dimensions.analyzedHeight}px`,
    '',
    '## Physical Tests',
    '',
    `- Light Consistency (β): ${report.physicalTests.lightConsistency ? 'PASS' : 'FAIL'} (${report.frequencyMetrics.spectralSlope.toFixed(3)})`,
    `- Gradient Structure (ρ): ${report.physicalTests.gradientStructure ? 'PASS' : 'FAIL'} (${report.gradientMetrics.anisotropy.toFixed(3)})`,
    `- Frequency Normal (η): ${report.physicalTests.frequencyNormal ? 'PASS' : 'FAIL'} (${report.frequencyMetrics.highFreqRatio.toFixed(3)})`,
    `- No Checkerboarding (χ): ${report.physicalTests.noCheckerboarding ? 'PASS' : 'FAIL'} (${report.frequencyMetrics.checkerboardStat.toFixed(3)})`,
    `- Error Level Mean (ELA): ${report.elaMetrics.meanError.toFixed(3)} (peak ${report.elaMetrics.peakError.toFixed(1)})`,
    `- Signal-to-Noise (SNR): ${report.noiseMetrics.snr.toFixed(3)}`,
  ];

  if (report.metadata) {
    lines.push(
      '',
      '## Metadata & Provenance',
      '',
      `- Format: ${report.metadata.format}`,
      `- EXIF present: ${report.metadata.hasExif ? 'Yes' : 'No'}`,
      `- C2PA / Content Credentials marker: ${report.metadata.hasC2pa ? 'Yes' : 'No'}`,
      ...(report.metadata.cameraMake
        ? [`- Camera Make: ${report.metadata.cameraMake}`]
        : []),
      ...(report.metadata.cameraModel
        ? [`- Camera Model: ${report.metadata.cameraModel}`]
        : []),
      ...(report.metadata.software
        ? [`- Software: ${report.metadata.software}`]
        : []),
      ...(report.metadata.aiGeneratorHints.length > 0
        ? [
            `- AI Generator Signatures: ${report.metadata.aiGeneratorHints.join(', ')}`,
          ]
        : []),
    );
  }

  if (report.aiVisionOpinion) {
    lines.push(
      '',
      '## AI Vision Second Opinion',
      '',
      `- Provider / Model: ${report.aiVisionOpinion.provider} (${report.aiVisionOpinion.model})`,
      `- Verdict: ${report.aiVisionOpinion.verdict} (${report.aiVisionOpinion.confidence}% confidence)`,
      `- Summary: ${report.aiVisionOpinion.summary}`,
      '',
      '### Visual Artifacts',
      ...(report.aiVisionOpinion.visualArtifacts.length > 0
        ? report.aiVisionOpinion.visualArtifacts.map(item => `- ${item}`)
        : ['- None reported']),
      '',
      '### Authenticity Cues',
      ...(report.aiVisionOpinion.authenticityCues.length > 0
        ? report.aiVisionOpinion.authenticityCues.map(item => `- ${item}`)
        : ['- None reported']),
    );
  }

  return lines.join('\n');
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadForensicJson(report: ForensicReportPayload) {
  const base = report.filename.replace(/\.[^.]+$/, '') || 'image';
  triggerDownload(
    `${base}-forensic-report.json`,
    JSON.stringify(report, null, 2),
    'application/json;charset=utf-8',
  );
}

export function downloadForensicMarkdown(report: ForensicReportPayload) {
  const base = report.filename.replace(/\.[^.]+$/, '') || 'image';
  triggerDownload(
    `${base}-forensic-report.md`,
    toForensicReportMarkdown(report),
    'text/markdown;charset=utf-8',
  );
}
