# AI Image Detector: Features and Screenshots

Visual overview of **AI Image Detector**, with screenshots captured by Playwright (`tests/e2e/app.spec.ts` and `tests/e2e/live-gemini.spec.ts`). The AI Vision second-opinion screenshot comes from a live Google Gemini (`gemini-3.5-flash-lite`) multimodal API call with API key characters scrubbed from the screenshot.

## Feature Summary

| Area                              | Capabilities                                                                                                                                                                                                                                    | Section                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Landing, Themes & Sample Lab      | Drag-and-drop upload, clipboard paste (`Ctrl+V`), light/dark themes, and a 40-image Interactive Forensic Laboratory across 10 subjects (Real vs AI pairs).                                                                                      | [Landing Page and Dark Mode](#landing-page-and-dark-mode)                             |
| Pixel Forensics & Metadata        | Verdict badge with 0-100% AI Likelihood meter, 7 mathematical metrics with accessible tooltips, 4 physical consistency checks, binary EXIF/C2PA/AI-signature metadata panel, and JSON/Markdown report export.                                   | [Pixel Forensics & Metadata Results](#pixel-forensics-and-metadata-results)           |
| Forensic Visualizations & History | Switchable viridis canvas views for **Gradient PCA Magnitude**, **ELA Difference Map**, and **2D FFT Log Power Spectrum**, plus an in-memory Session History comparison strip.                                                                  | [ELA, 2D FFT Spectrum, and Session History](#ela-2d-fft-spectrum-and-session-history) |
| Optional AI Vision Second Opinion | BYOK multimodal verification supporting Google Gemini (`gemini-3.5-flash-lite`), OpenAI (`gpt-6-luna`), Anthropic Claude (`claude-haiku-5-5`), and OpenAI-compatible/local vision servers (`qwen3-vl:8b`) with memory-only default key storage. | [AI Vision Second Opinion (Live Gemini)](#ai-vision-second-opinion-live-gemini)       |
| Mobile Responsiveness             | Verified at `390x844` smartphone viewport with zero horizontal overflow.                                                                                                                                                                        | [Mobile Experience](#mobile-experience)                                               |

---

## Landing Page and Dark Mode

Upload, drag-and-drop, or paste (`Ctrl+V`) any JPG, PNG, WebP, or GIF image, or click any Authentic vs Synthetic pair in the Interactive Forensic Laboratory.

![Landing page in light theme showing dropzone and forensic sample laboratory](screenshots/01-landing-light.png)

![Landing page in dark theme](screenshots/02-landing-dark.png)

---

## Pixel Forensics and Metadata Results

Every image produces a deterministic verdict with an estimated AI likelihood gauge, seven pixel-forensic metrics, four physical tests, a Gradient PCA heatmap, EXIF/C2PA provenance details, and one-click JSON and Markdown exports.

![Forensic analysis results for a real photograph showing verdict, metrics, gradient heatmap, and EXIF metadata](screenshots/03-forensic-results-real.png)

---

## ELA, 2D FFT Spectrum, and Session History

Switch between **Gradient PCA**, **ELA Map**, and **2D FFT Spectrum** visualizations and compare recently inspected images from the in-memory **Session History** bar.

![2D FFT power spectrum visualization and session history strip](screenshots/04-forensic-ela-fft.png)

---

## AI Vision Second Opinion (Live Gemini)

Expand the optional **AI Vision Second Opinion** panel to get an independent multimodal review (verdict, confidence percentage, visual artifacts, and authenticity cues) using `gemini-3.5-flash-lite` or another supported low-cost vision model. Keys remain in memory by default.

![Live Google Gemini Vision second opinion showing structured verdict, visual artifacts, and authenticity cues](screenshots/05-live-gemini-vision-opinion.png)

---

## Mobile Experience

Verified at `390x844` smartphone viewport with zero horizontal overflow.

![Forensic results rendered on a 390x844 mobile viewport](screenshots/06-mobile-results.png)

---

## Regenerating Screenshots

With `GEMINI_API_KEY` set in `.env` (or in your shell environment):

```bash
pnpm run test:e2e:docs
```

Screenshots are updated in `docs/screenshots/` and the Playwright HTML report is written to `playwright-report/`.
