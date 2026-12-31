import { describe, expect, it } from 'vitest';

import { analyzeImage } from '@/features/detection/imageAnalyzer';
import {
  buildForensicReport,
  toForensicReportMarkdown,
} from '@/features/detection/reportExport';

describe('reportExport', () => {
  it('builds structured report payload and markdown with metadata and AI second opinion', () => {
    const result = analyzeImage(
      {
        data: new Uint8ClampedArray(32 * 32 * 4).fill(140),
        width: 32,
        height: 32,
        colorSpace: 'srgb',
      } as ImageData,
      undefined,
      {
        format: 'PNG',
        fileSizeBytes: 20480,
        originalWidth: 1024,
        originalHeight: 1024,
        hasExif: false,
        hasC2pa: true,
        software: 'ComfyUI',
        aiGeneratorHints: ['ComfyUI'],
        editingSoftwareHints: ['Adobe Photoshop'],
        drawingSoftwareHints: ['Procreate'],
        hasEditHistory: true,
      },
    );

    const report = buildForensicReport('sample.png', result, {
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      verdict: 'LIKELY_AI',
      confidence: 92,
      mediaType: 'PHOTOGRAPH',
      isEdited: true,
      editedAreas: ['Lower-right corner object splice'],
      summary: 'Synthetic lighting and upsampling traces.',
      visualArtifacts: ['Irregular finger geometry'],
      authenticityCues: [],
      analyzedAt: '2026-12-20T00:00:00.000Z',
    });

    const md = toForensicReportMarkdown(report);
    expect(md).toContain('# AI Image Forensic Report');
    expect(md).toContain('sample.png');
    expect(md).toContain('## Photo vs Drawing Analysis');
    expect(md).toContain('## Edit & Tampering Localization');
    expect(md).toContain('## Metadata & Provenance');
    expect(md).toContain('ComfyUI');
    expect(md).toContain('Adobe Photoshop');
    expect(md).toContain('Procreate');
    expect(md).toContain('## AI Vision Second Opinion');
    expect(md).toContain('LIKELY_AI (92% confidence)');
    expect(md).toContain('Lower-right corner object splice');
    expect(md).toContain('Irregular finger geometry');
  });
});
