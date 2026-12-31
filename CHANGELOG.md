# Changelog

All notable changes to this project are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- **Localized Edit and Tampering Detection:** Multi-detector engine (`computeTamperingAnalysis`) combining edge-normalized ELA and chroma residuals (splicing, recoloring, sharpening), 50%-overlapping 2D structure-tensor copy-move clone-stamp detection with sub-stride pixel correlation verification, 4-sided enclosed directional Gaussian-blur/airbrushing detection, and axis-aligned mosaic/pixelation step-grid detection.
- **Interactive Edit Localization Overlay:** New **Edit Localization** visualization tab overlaying numbered anomaly bounding boxes and an opacity-adjustable heatmap directly on top of the analyzed image, plus clickable region breakdown cards.
- **Photo vs Drawing Classifier:** `computeIllustrationAnalysis` differentiates hand-drawn sketches, ink etchings, botanical/ornithological plates, cartoons, and vector artwork from camera photographs using flat-region ratios, 5-bit RGB palette compactness, 6-bit luminance concentration, bimodal edge profiles, smooth-region sensor noise floor, and illustration tool metadata.
- **Modern Diffusion Pixel Cues:** `computeSyntheticRenderingCues` supplements spectral slope and gradient PCA with 90th-percentile saturation, highlight/shadow dynamic-range clipping, and Laplacian residual kurtosis for metadata-free diffusion-transformer outputs.
- **48-Case Interactive Forensic Laboratory:** Replaced legacy samples with 12 matched subjects (`cat`, `dog`, `person`, `landscape`, `city`, `car`, `food`, `flower`, `bird`, `architecture`, `wildlife`, `street`) x 4 categories (authentic pre-2020 real photos, visually similar local `Tongyi-MAI/Z-Image-Turbo` AI twins, diverse locally edited photos, and non-AI drawings/illustrations), with category filter buttons.
- **Side-by-Side Forensic Comparison:** New `ComparisonPanel` allowing one-click Real vs Similar AI and Real vs Edited comparisons with live edit overlays and forensic metric deltas.
- **Reproducible Study Tooling:** Added `scripts/generate-edited-samples.mjs` (`pnpm run samples:edit`) using `sharp` and `scripts/benchmark-forensics.mjs` (`pnpm run benchmark`, achieving 47/48 = 98% across the 48-case dataset).
- **Internationalization (i18n):** Added `I18n` context and `LanguageSelector` supporting English, Portuguese, Spanish, and French.
- **Extended Metadata Provenance:** Added photo-editing software hints (Photoshop, Lightroom, GIMP, Affinity, Snapseed, Photopea, Canva, Pixelmator, PicsArt, Facetune, Paint.NET), XMP edit history (`xmpMM:History`, `stEvt:action`), and illustration tool hints (Procreate, Clip Studio Paint, Krita, Illustrator, Inkscape, ibisPaint, MediBang, Aseprite, Corel Painter, Figma).

### Changed

- Added `EDITED` and `DRAWING` verdicts to `VerdictBadge`, `reportExport`, and `aiVisionProviders` structured JSON schemas (`mediaType`, `isEdited`, `editedAreas`).
- Expanded unit, component, and Playwright E2E tests (33 unit/component tests + 3 offline/mocked E2E flows) and refreshed documentation screenshots.

## [1.0.0] - 2026-01-01

### Added

- AI image detector using gradient field PCA and frequency domain analysis.
- Browser-native JavaScript implementation (no backend, no AI model required).
- React 19 + TypeScript + Vite frontend.
- Gradient heatmap visualisation (Viridis colormap).
- Verdict classification: Real / AI-Generated / Likely AI / Inconclusive.
- Metrics display: gradient entropy, spectral slope, high-frequency ratio.
- Dark mode with ThemeProvider and ThemeToggle.
- Vitest unit tests for the core analysis algorithm.
- Playwright E2E tests.
