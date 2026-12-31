# AI Image Detector: Features and Screenshots

Visual overview of **AI Image Detector**, with screenshots captured by Playwright (`tests/e2e/app.spec.ts` and `tests/e2e/live-gemini.spec.ts`). The AI Vision second-opinion screenshot comes from a live Google Gemini (`gemini-3.5-flash-lite`) multimodal API call with API key characters scrubbed from the screenshot.

## Feature Summary

The table below maps each capability area to its visual section.

Legend: 🟢 Verified by automated E2E | 🟡 Optional live BYOK provider

| 📋 Area                                 | ⚙️ Capabilities                                                                                                                                                                                                                                                    | 🎯 Status | 🔗 Section                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------: | ------------------------------------------------------------------------------------- |
| Landing, Themes, i18n & Sample Lab      | Drag-and-drop upload, clipboard paste (`Ctrl+V`), light/dark themes, multi-language switcher (EN/PT/ES/FR), and a 48-case Interactive Forensic Laboratory across 12 subjects (Real photo, Similar AI twin, Locally Edited photo, and Drawing/Illustration).        |    🟢     | [Landing Page and Dark Mode](#landing-page-and-dark-mode)                             |
| Pixel Forensics, Media Check & Metadata | Verdict badge with 0-100% AI Likelihood meter, Photo vs Drawing Check, Edit & Tampering Check, 7 mathematical metrics with accessible tooltips, 4 physical consistency checks, binary EXIF/C2PA/AI/editor/drawing metadata panel, and JSON/Markdown report export. |    🟢     | [Pixel Forensics and Metadata Results](#pixel-forensics-and-metadata-results)         |
| Edit & Tampering Localization           | Multi-detector localization overlay rendering numbered bounding boxes and an adjustable anomaly heatmap directly on top of the uploaded photo for splicing, recoloring, copy-move clone-stamp, enclosed blur/airbrushing, and mosaic/pixelation edits.             |    🟢     | [Edit and Tampering Localization](#edit-and-tampering-localization)                   |
| Forensic Visualizations & History       | Switchable viridis canvas views for **Edit Localization**, **Gradient PCA Magnitude**, **ELA Difference Map**, and **2D FFT Log Power Spectrum**, plus an in-memory Session History comparison strip.                                                              |    🟢     | [ELA, 2D FFT Spectrum, and Session History](#ela-2d-fft-spectrum-and-session-history) |
| Side-by-Side Comparison                 | One-click Real vs Similar AI and Real vs Edited comparison panel with synchronized metric deltas, verdict badges, and live localized edit overlays.                                                                                                                |    🟢     | [Side-by-Side Forensic Comparison](#side-by-side-forensic-comparison)                 |
| Optional AI Vision Second Opinion       | BYOK multimodal verification supporting Google Gemini (`gemini-3.5-flash-lite`), OpenAI (`gpt-6-luna`), Anthropic Claude (`claude-haiku-5-5`), and OpenAI-compatible/local vision servers (`qwen3-vl:8b`) with memory-only default key storage.                    |    🟡     | [AI Vision Second Opinion (Live Gemini)](#ai-vision-second-opinion-live-gemini)       |
| Mobile Responsiveness                   | Verified at `390x844` smartphone viewport with zero horizontal overflow.                                                                                                                                                                                           |    🟢     | [Mobile Experience](#mobile-experience)                                               |

---

## Landing Page and Dark Mode

Upload, drag-and-drop, or paste (`Ctrl+V`) any JPG, PNG, WebP, or GIF image, or explore all 48 matched cases (12 subjects x Real, Similar AI, Edited, Drawing) in the Interactive Forensic Laboratory with category filters.

![Landing page in light theme showing dropzone and 48-case forensic sample laboratory](screenshots/01-landing-light.png)

![Landing page in dark theme](screenshots/02-landing-dark.png)

---

## Pixel Forensics and Metadata Results

Every image produces a deterministic verdict (`REAL`, `REAL_COMPRESSED`, `REAL_HIGH_TEXTURE`, `EDITED`, `DRAWING`, `POSSIBLE_AI`, `SUSPICIOUS`, or `AI_GENERATED`), an AI likelihood gauge, Photo vs Drawing and Edit & Tampering diagnostic cards, seven pixel-forensic metrics, four physical tests, EXIF/C2PA/software provenance details, and one-click JSON and Markdown exports.

![Forensic analysis results for a real photograph showing verdict, media and edit checks, metrics, gradient heatmap, and EXIF metadata](screenshots/03-forensic-results-real.png)

---

## Edit and Tampering Localization

When localized tampering is detected (splicing, hue/contrast retouching, copy-move clone-stamp duplication, Gaussian-blur airbrushing, median denoising, or mosaic/pixelation redaction), the **Edit Localization** tab opens automatically with numbered bounding boxes, a heatmap opacity slider, and clickable per-region forensic descriptions.

![Localized edit detection overlay with numbered bounding boxes and per-region anomaly breakdown](screenshots/07-edit-localization.png)

---

## ELA, 2D FFT Spectrum, and Session History

Switch between **Edit Localization**, **Gradient PCA**, **ELA Map**, and **2D FFT Spectrum** visualizations and compare recently inspected images from the in-memory **Session History** bar.

![2D FFT power spectrum visualization and session history strip](screenshots/04-forensic-ela-fft.png)

---

## Side-by-Side Forensic Comparison

Click **Compare Real vs AI** or **Compare Real vs Edited** on any subject card in the Interactive Forensic Laboratory to inspect both images side by side with metric deltas (`β`, `ρ`, `η`, `ELA`, `SNR`, drawing score, and edit likelihood) and overlaid bounding boxes.

![Side-by-side forensic comparison of an authentic real photograph against its visually similar local AI twin](screenshots/08-side-by-side-comparison.png)

---

## AI Vision Second Opinion (Live Gemini)

Expand the optional **AI Vision Second Opinion** panel to get an independent multimodal review (verdict, media type, edit check, confidence percentage, visual artifacts, and authenticity cues) using `gemini-3.5-flash-lite` or another supported low-cost vision model. Keys remain in memory by default.

![Live Google Gemini Vision second opinion showing structured verdict, visual artifacts, and authenticity cues](screenshots/05-live-gemini-vision-opinion.png)

---

## Mobile Experience

Verified at `390x844` smartphone viewport with zero horizontal overflow.

![Forensic results rendered on a 390x844 mobile viewport](screenshots/06-mobile-results.png)

---

## Regenerating Screenshots

To refresh offline screenshots (light/dark landing, real results, edit localization, ELA/FFT, side-by-side comparison, and mobile):

```bash
E2E_DOCS_SCREENSHOTS=1 pnpm exec playwright test tests/e2e/app.spec.ts
```

To also refresh the live Gemini screenshot with `GEMINI_API_KEY` set in `.env` (or in your shell environment):

```bash
pnpm run test:e2e:docs
```

Screenshots are updated in `docs/screenshots/` and the Playwright HTML report is written to `playwright-report/`.
