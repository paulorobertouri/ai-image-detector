# Architecture

How **AI Image Detector** is structured, how the browser-only forensic pipeline executes, and how the optional BYOK multimodal AI Vision second opinion integrates without compromising offline privacy. See [docs/features.md](features.md) for screenshots, [docs/forensics.md](forensics.md) for signal formulas and vision providers, and [docs/quality.md](quality.md) for testing and CI.

## System Overview

The application is a static **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** single-page application deployed to GitHub Pages. All mathematical pixel analysis and binary file metadata parsing run locally in the browser.

```mermaid
flowchart LR
  Input["File Upload / Drop / Ctrl+V / Sample Lab"] --> Loader["loadImageData()<br/>(Canvas downscale <= 512px + 90% JPEG ELA)"]
  Input --> Raw["file.arrayBuffer()"]
  Raw --> Meta["inspectImageMetadata()<br/>(EXIF, C2PA, AI Generator Tags)"]
  Loader --> Core["analyzeImage()<br/>(Sobel PCA, 2D FFT, ELA Map, Noise SNR)"]
  Meta --> Core
  Core --> UI["VerdictBadge + MetricsDisplay +<br/>ForensicVisualizations + MetadataPanel"]
  Core --> Export["reportExport.ts<br/>(JSON & Markdown)"]
  Input -.->|Explicit user click| Vision["aiVisionProviders.ts<br/>(Resized <= 1024px -> Gemini/OpenAI/Claude/Local)"]
```

## Analysis Sequence

```mermaid
sequenceDiagram
  participant U as User
  participant H as useImageAnalysis
  participant M as metadataInspector
  participant A as imageAnalyzer
  participant V as aiVisionProviders (Optional)

  U->>H: Drop / Paste / Click Sample image
  par Local pixel decode & binary scan
    H->>A: loadImageData(file) (Canvas + 90% JPEG resave)
    H->>M: inspectImageMetadata(arrayBuffer)
  end
  H->>A: analyzeImage(imageData, resavedImageData, metadata)
  A-->>H: AnalysisResult (verdict, aiLikelihood, maps, metrics)
  H-->>U: Render Verdict, Heatmaps, Metadata, Session History

  opt User clicks "Run AI Second Opinion"
    U->>V: encodeFileForVision(file, 1024px) + analyzeImageWithAiVision()
    V-->>U: Structured AiVisionOpinion (verdict, confidence, artifacts, cues)
  end
```

## Module Layout (`frontend/src/features/detection/`)

| Module                                               | Responsibility                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `imageAnalyzer.ts`                                   | BT.709 luminance, Sobel 3x3 gradients, 2x2 PCA eigendecomposition, radix-2 2D FFT power spectrum, radial slope regression, checkerboard grid detector, pixel-wise ELA map, median-filter noise SNR, verdict classifier, and 0-100% AI likelihood heuristic. |
| `metadataInspector.ts`                               | Zero-dependency binary parser for JPEG/PNG/WebP/GIF magic bytes, JPEG APP1 TIFF/EXIF IFD0 tags (`Make`, `Model`, `Software`), C2PA/JUMBF markers, and AI generator signatures.                                                                              |
| `aiVisionProviders.ts`                               | Optional BYOK multimodal vision adapters (`gemini`, `openai`, `claude`, `openai-compatible`), memory-first config storage, resized JPEG base64 encoder, transient retry helper, and structured JSON response parser.                                        |
| `reportExport.ts`                                    | Forensic report serializer and browser downloader for JSON and Markdown reports.                                                                                                                                                                            |
| `useImageAnalysis.ts`                                | Async orchestration hook with stale-request race protection, automatic `URL.revokeObjectURL` lifecycle cleanup, and in-memory Session History (last 6 analyses).                                                                                            |
| `ForensicVisualizations.tsx` & `GradientHeatmap.tsx` | Tabbed viridis canvas renderer supporting Gradient PCA Magnitude, ELA Difference Map, and centered 2D FFT Log Power Spectrum.                                                                                                                               |
| `DetectorPage.tsx`                                   | Main workspace with global clipboard paste (`Ctrl+V`), upload dropzone, Verdict + AI Likelihood badge, accessible Metrics table, Metadata panel, optional AI Vision panel, Session History, and 40-image Interactive Forensic Laboratory.                   |

## Static Asset & GitHub Pages Routing

- `vite.config.ts` sets `publicDir: './frontend/public'`, ensuring `favicon.svg`, `manifest.json`, and all 40 sample images under `samples/all/` are copied into `wwwroot/`.
- All sample URLs are resolved through `import.meta.env.BASE_URL` so both root local dev (`/`) and subpath GitHub Pages (`/ai-image-detector/`) serve every asset cleanly.
