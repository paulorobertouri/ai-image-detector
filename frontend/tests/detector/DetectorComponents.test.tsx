import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '@/app/App';
import { AiSecondOpinionPanel } from '@/features/detection/AiSecondOpinionPanel';
import { ComparisonPanel } from '@/features/detection/ComparisonPanel';
import { ForensicVisualizations } from '@/features/detection/ForensicVisualizations';
import { ImageDropzone } from '@/features/detection/ImageDropzone';
import { MediaAndEditPanel } from '@/features/detection/MediaAndEditPanel';
import { MetadataPanel } from '@/features/detection/MetadataPanel';
import { MetricsDisplay } from '@/features/detection/MetricsDisplay';
import { VerdictBadge } from '@/features/detection/VerdictBadge';
import * as visionProviders from '@/features/detection/aiVisionProviders';
import * as imageAnalyzer from '@/features/detection/imageAnalyzer';

const sampleResult = imageAnalyzer.analyzeImage(
  {
    data: new Uint8ClampedArray(32 * 32 * 4).fill(120),
    width: 32,
    height: 32,
    colorSpace: 'srgb',
  } as ImageData,
  undefined,
  {
    format: 'JPEG',
    fileSizeBytes: 51200,
    originalWidth: 1200,
    originalHeight: 800,
    hasExif: true,
    hasC2pa: false,
    cameraMake: 'Nikon',
    cameraModel: 'Z8',
    aiGeneratorHints: [],
  },
);

describe('Detection UI components', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders App, toggles theme, analyzes an uploaded file, shows history, and resets', async () => {
    const user = userEvent.setup();
    vi.spyOn(imageAnalyzer, 'loadImageData').mockResolvedValue({
      imageData: {
        data: new Uint8ClampedArray(32 * 32 * 4).fill(120),
        width: 32,
        height: 32,
        colorSpace: 'srgb',
      } as ImageData,
      resavedImageData: {
        data: new Uint8ClampedArray(32 * 32 * 4).fill(122),
        width: 32,
        height: 32,
        colorSpace: 'srgb',
      } as ImageData,
      objectUrl: 'blob:mock-preview',
      originalWidth: 1200,
      originalHeight: 800,
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-download');

    const { container } = render(<App />);

    expect(
      screen.getByRole('heading', { name: 'AI Image Detector' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Interactive Forensic Laboratory' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: /theme|dark|light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'photo.jpg', {
      type: 'image/jpeg',
    });
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer,
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Pixel Forensics Verdict')).toBeVisible();
    });

    expect(screen.getByText('Session History (1)')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Export JSON' }));
    await user.click(screen.getByRole('button', { name: 'Export Markdown' }));

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(
      screen.getByRole('heading', { name: 'Detect AI, Edits & Drawings' }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(screen.queryByText(/Session History/)).not.toBeInTheDocument();
  });

  it('renders VerdictBadge for REAL, EDITED, and DRAWING verdicts with media and edit pills', async () => {
    const user = userEvent.setup();
    const onInspectEdits = vi.fn();
    const { rerender } = render(
      <VerdictBadge verdict='REAL' aiLikelihood={15} />,
    );

    expect(screen.getByText('Real')).toBeVisible();
    expect(screen.getByText('15%')).toBeVisible();

    rerender(
      <VerdictBadge
        verdict='EDITED'
        aiLikelihood={24}
        illustrationAnalysis={sampleResult.illustrationAnalysis}
        tamperingAnalysis={{
          ...sampleResult.tamperingAnalysis,
          isEdited: true,
          editLikelihood: 82,
          editedAreaPercent: 6.4,
          regions: [
            {
              id: 1,
              x: 0.7,
              y: 0.7,
              width: 0.2,
              height: 0.2,
              score: 91,
              elaZScore: 5.4,
              noiseDeviation: 2.1,
              reason: 'Elevated JPEG error level.',
            },
          ],
        }}
        onInspectEdits={onInspectEdits}
      />,
    );

    expect(screen.getByText('Edited / Tampered Photo')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /1 Edited Region/i }));
    expect(onInspectEdits).toHaveBeenCalledTimes(1);

    rerender(
      <VerdictBadge
        verdict='DRAWING'
        aiLikelihood={28}
        illustrationAnalysis={{
          ...sampleResult.illustrationAnalysis,
          isDrawing: true,
          drawingLikelihood: 94,
          classification: 'ILLUSTRATION_OR_DRAWING',
        }}
      />,
    );
    expect(screen.getByText('Drawing / Illustration')).toBeVisible();
    expect(screen.getByText('Drawing / Illustration (94%)')).toBeVisible();
  });

  it('toggles accessible metric tooltips via click in MetricsDisplay', async () => {
    const user = userEvent.setup();
    render(<MetricsDisplay result={sampleResult} />);

    const infoBtn = screen.getByRole('button', {
      name: 'More information about Spectral Slope',
    });
    await user.click(infoBtn);
    expect(screen.getByText('How it is calculated:')).toBeVisible();

    await user.click(infoBtn);
    await user.unhover(infoBtn);
    expect(screen.queryByText('How it is calculated:')).not.toBeInTheDocument();
  });

  it('renders MetadataPanel camera and AI hint details', () => {
    render(
      <MetadataPanel
        metadata={{
          format: 'PNG',
          fileSizeBytes: 1536,
          originalWidth: 1024,
          originalHeight: 1024,
          hasExif: false,
          hasC2pa: true,
          cameraMake: 'Sony',
          cameraModel: 'A7 IV',
          software: 'ComfyUI',
          aiGeneratorHints: ['ComfyUI'],
          editingSoftwareHints: ['Adobe Photoshop'],
          drawingSoftwareHints: ['Procreate'],
          hasEditHistory: true,
        }}
      />,
    );

    expect(screen.getByText('PNG · 1.5 KB')).toBeVisible();
    expect(screen.getByText('Detected')).toBeVisible();
    expect(screen.getByText('Sony A7 IV')).toBeVisible();
    expect(screen.getByText('AI Generator Signature Found')).toBeVisible();
    expect(screen.getByText('Photo Editing Traces in Metadata')).toBeVisible();
    expect(screen.getByText('Illustration Software Signature')).toBeVisible();
  });

  it('switches between Edit Localization, Gradient PCA, ELA Map, and 2D FFT Spectrum tabs', async () => {
    const user = userEvent.setup();
    render(
      <ForensicVisualizations
        result={sampleResult}
        previewUrl='blob:mock-preview'
      />,
    );

    expect(
      screen.getByLabelText('Gradient magnitude heatmap'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Edit Localization/i }));
    expect(
      screen.getByLabelText('Localized edit anomaly overlay'),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Hide Region Boxes/i }),
    );
    expect(
      screen.getByRole('button', { name: /Show Region Boxes/i }),
    ).toBeVisible();

    await user.click(screen.getByRole('tab', { name: 'ELA Map' }));
    expect(
      screen.getByLabelText('Error level analysis heatmap'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '2D FFT Spectrum' }));
    expect(screen.getByLabelText('2D FFT power spectrum')).toBeInTheDocument();
  });

  it('renders MediaAndEditPanel and ComparisonPanel interactions', async () => {
    const user = userEvent.setup();
    const onJump = vi.fn();
    const editedResult = {
      ...sampleResult,
      verdict: 'EDITED' as const,
      tamperingAnalysis: {
        ...sampleResult.tamperingAnalysis,
        isEdited: true,
        editLikelihood: 79,
        editedAreaPercent: 5.5,
        regions: [
          {
            id: 1,
            x: 0.2,
            y: 0.3,
            width: 0.25,
            height: 0.2,
            score: 88,
            elaZScore: 5.1,
            noiseDeviation: 1.9,
            reason: 'Elevated JPEG error level.',
          },
        ],
      },
    };

    render(
      <MediaAndEditPanel result={editedResult} onJumpToEditMap={onJump} />,
    );
    expect(screen.getByText('Photo vs Drawing Check')).toBeVisible();
    expect(screen.getByText('Edits Detected')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: /Show Where Edited on Image/i }),
    );
    expect(onJump).toHaveBeenCalledTimes(1);

    const onInspect = vi.fn();
    const onClose = vi.fn();
    const mockFile = new File(['x'], 'cat_real.jpg', { type: 'image/jpeg' });
    render(
      <ComparisonPanel
        left={{
          filename: 'cat_real.jpg',
          label: 'Real Photo',
          previewUrl: 'blob:left',
          result: sampleResult,
          file: mockFile,
        }}
        right={{
          filename: 'cat_edited.jpg',
          label: 'Edited Photo',
          previewUrl: 'blob:right',
          result: editedResult,
          file: mockFile,
        }}
        onInspect={onInspect}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Side-by-Side Forensic Comparison')).toBeVisible();
    await user.click(
      screen.getAllByRole('button', { name: /Inspect Full/i })[0],
    );
    expect(onInspect).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /Close Comparison/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('validates unsupported and oversized files and accepts valid drops in ImageDropzone', () => {
    const onFile = vi.fn();
    const { container } = render(<ImageDropzone onFile={onFile} />);
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Unsupported format');

    const hugeFile = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(hugeFile, 'size', { value: 25 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [hugeFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent('File too large');

    const validFile = new File(['ok'], 'good.jpg', { type: 'image/jpeg' });
    const dropzone = screen.getByRole('button', {
      name: 'Upload image for analysis',
    });
    fireEvent.dragOver(dropzone);
    fireEvent.drop(dropzone, { dataTransfer: { files: [validFile] } });
    expect(onFile).toHaveBeenCalledWith(validFile);
  });

  it('expands AiSecondOpinionPanel, runs vision analysis, displays results, and clears key', async () => {
    const user = userEvent.setup();
    const onOpinion = vi.fn();
    vi.spyOn(visionProviders, 'encodeFileForVision').mockResolvedValue({
      base64: 'AAAA',
      mimeType: 'image/jpeg',
    });
    vi.spyOn(visionProviders, 'analyzeImageWithAiVision').mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      verdict: 'LIKELY_AI',
      confidence: 89,
      summary: 'Synthetic skin highlights and repeated texture patterns.',
      visualArtifacts: ['Uniform background bokeh'],
      authenticityCues: ['Coherent horizon'],
      analyzedAt: '2026-12-20T00:00:00.000Z',
    });

    const file = new File(['img'], 'test.jpg', { type: 'image/jpeg' });
    const { rerender } = render(
      <AiSecondOpinionPanel
        file={file}
        result={sampleResult}
        onOpinion={onOpinion}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /AI Vision Second Opinion/i }),
    );
    expect(screen.getByLabelText('Model')).toHaveValue('gemini-3.5-flash-lite');

    await user.click(
      screen.getByRole('button', { name: 'Run AI Second Opinion' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an API key');

    await user.type(screen.getByLabelText('API key'), 'test-gemini-key-1234');
    await user.click(
      screen.getByRole('button', { name: 'Run AI Second Opinion' }),
    );

    await waitFor(() => {
      expect(onOpinion).toHaveBeenCalledTimes(1);
    });

    const returnedOpinion = onOpinion.mock.calls[0][0];
    rerender(
      <AiSecondOpinionPanel
        file={file}
        result={sampleResult}
        opinion={returnedOpinion}
        onOpinion={onOpinion}
      />,
    );

    expect(
      screen.getByText(/Likely AI-Generated \(89% confidence\)/),
    ).toBeVisible();
    expect(screen.getByText('Uniform background bokeh')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Clear saved key' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Saved AI key cleared',
    );
  });
});
