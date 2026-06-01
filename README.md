# AI Image Detector

Browser-first tool for detecting AI-generated images using gradient field PCA and frequency domain analysis. All processing runs entirely in the browser — images are never uploaded to any server.

## Architecture

- **Detection Algorithm**: Gradient field PCA (Sobel + eigendecomposition) and 2D FFT spectral analysis.
- **Infrastructure**: Pure TypeScript, no backend, no AI model required.
- **Presentation**: React components for image upload, verdict display, metric breakdown, and gradient heatmap.

## Features

- **Gradient PCA**: Anisotropy (ρ), coherence (κ), and energy (E) via 2×2 covariance eigendecomposition.
- **Spectral Analysis**: Power-law spectral slope (β) via radially-averaged 2D FFT.
- **High-Frequency Ratio**: Detects diffusion model artefacts (η > 0.25) and heavy compression (η < 0.01).
- **Verdicts**: REAL, REAL (Compressed), REAL (High Texture), AI-GENERATED, SUSPICIOUS, POSSIBLE AI.
- **Heatmap Visualisation**: Gradient magnitude rendered as a viridis-palette canvas heatmap.
- **Privacy Focused**: No data leaves the browser.

## Setup

```bash
make install
```

## Build

```bash
make build
```

## Run

```bash
make run
```

## Testing

- **Unit/Component**: `make test-unit`
- **Coverage**: `make test`
- **E2E**: `make test-e2e`
- **Linting**: `make lint`

## Detection Method

The detector applies three independent signals derived from pixel data:

| Metric          | Symbol | Normal Range | Interpretation                                   |
| --------------- | ------ | ------------ | ------------------------------------------------ |
| Spectral Slope  | β      | 1.6 – 2.6    | Natural 1/f² law; diffusion models deviate       |
| Anisotropy      | ρ      | > 1.15       | Directional gradients from physical lighting     |
| High-Freq Ratio | η      | 0.01 – 0.25  | Below: heavy compression; above: diffusion noise |

## References

- Field, D. J. (1987). Relations between the statistics of natural images and the response properties of cortical cells.
- Simoncelli, E. P., & Olshausen, B. A. (2001). Natural image statistics and neural representation.
- [gradient-field-pca-detector](https://github.com/kowshik24/gradient-field-pca-detector) by Koshik Debanath.

## Structure

```text
frontend/
├── app/
├── common/
├── features/
│   └── detection/
└── shared/
```

The detector implementation now lives in `frontend/src/features/detection`.
