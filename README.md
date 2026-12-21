# AI Image Detector

Browser-first image forensics tool for distinguishing authentic photographs from AI-generated images. Core pixel forensics and binary metadata inspection run 100% locally in your browser with zero backend server, paired with an optional BYOK multimodal AI Vision second opinion using the latest low-cost vision models.

| Area                              | What it does                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pixel Forensics                   | Pure-TypeScript BT.709 luminance conversion, Sobel Gradient Field PCA (anisotropy `ρ`, coherence `κ`, energy `E`), radially-averaged 2D FFT spectral slope (`β`), high-frequency ratio (`η`), checkerboard upsampling detector (`χ`), Error Level Analysis (ELA), and median-filter noise SNR.                             |
| Interactive Visualizations        | Tabbed viridis canvas visualizations for **Gradient PCA Magnitude**, **ELA Difference Map**, and centered **2D FFT Log Power Spectrum**.                                                                                                                                                                                   |
| Metadata & Provenance             | Client-side binary parser inspecting raw JPEG/PNG/WebP/GIF bytes for EXIF camera Make/Model/Software tags, C2PA Content Credentials markers, and embedded AI generator signatures (Midjourney, Stable Diffusion, ComfyUI, DALL-E, Firefly, Flux, Imagen/SynthID).                                                          |
| Optional AI Vision Second Opinion | Collapsible BYOK multimodal check defaulting to the latest low-cost vision models: Google Gemini (`gemini-3.5-flash-lite`), OpenAI (`gpt-6-luna`), Anthropic Claude (`claude-haiku-5-5`), and OpenAI-compatible/local vision servers (`qwen3-vl:8b` via Ollama, LM Studio, or OpenRouter). Keys stay in memory by default. |
| Workflow & Exports                | Drag-and-drop upload, global clipboard paste (`Ctrl+V`), calibrated 0-100% AI Likelihood meter, 40-image Interactive Forensic Laboratory (10 subjects, Real vs AI pairs), Session History strip, light/dark theme, and JSON / Markdown forensic report export.                                                             |

See [docs/features.md](docs/features.md) for the visual feature guide with E2E-generated screenshots, [docs/architecture.md](docs/architecture.md) for system design, [docs/forensics.md](docs/forensics.md) for forensic signals and vision providers, and [docs/quality.md](docs/quality.md) for quality gates and CI.

## Architecture

```mermaid
flowchart LR
  User[Browser User] --> UI["React 19 + Vite 8 SPA<br/>(Upload, Paste, Sample Lab)"]
  UI --> Pixels["Local Pixel Forensics<br/>(Gradient PCA, 2D FFT, ELA, SNR)"]
  UI --> Meta["Binary Metadata Parser<br/>(EXIF, C2PA, AI Signatures)"]
  UI --> Canvas["Forensic Canvas Tabs<br/>(Gradient | ELA | 2D FFT)"]
  UI -.->|Optional, user-triggered| Vision["BYOK Multimodal Vision<br/>(Gemini | OpenAI | Claude | Local)"]
```

## Layout

```text
frontend/
  public/
    favicon.svg         App icon
    manifest.json       Web app manifest
    samples/all/        40-image Interactive Forensic Laboratory (10 subjects, Real vs AI)
  src/
    app/                Application shell (App.tsx)
    common/             ThemeProvider, ThemeToggle, ErrorBoundary, GlobalErrorPage
    features/detection/ Pixel analyzer, metadata inspector, forensic visualizations,
                        AI vision providers, report export, DetectorPage
  tests/                Vitest unit & component tests
tests/e2e/              Playwright suites (offline/mocked + live Gemini Vision)
docs/                   Features + screenshots, architecture, forensics & vision, quality gates
scripts/                Build, test, lint, format, E2E, contract check, and Pages publish scripts
```

## Prerequisites

- **Node.js** 22 to 24 (tested on Node 24)
- **pnpm** 10 or 11 (`corepack enable`; pinned to `pnpm@11.9.0`)

## Quick Start

```bash
make install-dev
make run
```

Open [http://localhost:5173](http://localhost:5173). Upload an image, press `Ctrl+V` to paste a screenshot, or click any pair in the **Interactive Forensic Laboratory**.

## Build & Publish

```bash
make build          # TypeScript check + production bundle in wwwroot/
make build-pages    # Build with --base=/ai-image-detector/ for GitHub Pages
make publish        # Build and copy to ../paulorobertouri.github.io/ai-image-detector
```

## Quality Gates & Testing

```bash
make format              # Prettier formatting
make lint                # ESLint (TypeScript + React Hooks)
make test-unit           # Vitest unit/component tests
make test                # Vitest with coverage thresholds
make test-e2e            # Playwright E2E (offline + mocked AI Vision)
pnpm run test:e2e:live   # Live Gemini Vision E2E (requires GEMINI_API_KEY)
pnpm run test:e2e:docs   # Full E2E + refresh docs/screenshots/
```

## Security & Privacy Notes

- **100% local by default:** Core pixel forensics, heatmaps, and metadata parsing never transmit images over the network.
- **Memory-only AI keys:** The optional AI Vision second-opinion panel keeps API keys in memory by default, with explicit opt-in for `sessionStorage` or `localStorage` and a one-click **Clear saved key** button.
- **Header-only credentials:** API keys are sent exclusively via request headers (never URL query parameters).
- **Resized outbound images:** When AI Vision is explicitly triggered, images are resized locally to at most 1024px JPEG before sending to keep bandwidth and token usage low.

## References

- Field, D. J. (1987). Relations between the statistics of natural images and the response properties of cortical cells.
- Simoncelli, E. P., & Olshausen, B. A. (2001). Natural image statistics and neural representation.
- [gradient-field-pca-detector](https://github.com/kowshik24/gradient-field-pca-detector) by Koshik Debanath.
