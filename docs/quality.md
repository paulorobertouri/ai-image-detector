# Code Quality & Verification

How **AI Image Detector** is formatted, linted, type-checked, tested, benchmarked, and verified locally and in CI.

## Commands

The table below lists all local verification, benchmarking, and asset-generation commands.

Legend: 🟢 Automated in CI | 🟡 Local study / optional live verification

| 📋 Goal                              | 💻 Command                                                   | 🎯 Scope |
| ------------------------------------ | ------------------------------------------------------------ | :------: |
| Format all files                     | `pnpm run format` (or `make format`)                         |    🟢    |
| Lint TypeScript & React              | `pnpm run lint` (or `make lint`)                             |    🟢    |
| Typecheck and production build       | `pnpm run build` (or `make build`)                           |    🟢    |
| Build GitHub Pages bundle            | `pnpm run build:pages` (or `make build-pages`)               |    🟢    |
| Unit & component tests               | `make test-unit` (`pnpm exec vitest run`)                    |    🟢    |
| Unit tests with coverage thresholds  | `pnpm run test:coverage` (or `make test`)                    |    🟢    |
| Offline/mocked Playwright E2E        | `pnpm run test:e2e` (or `make test-e2e`)                     |    🟢    |
| Validate repository contract         | `bash scripts/validate-contract.sh`                          |    🟢    |
| Run 48-case forensic study benchmark | `pnpm run benchmark`                                         |    🟡    |
| Regenerate 12 locally edited samples | `pnpm run samples:edit`                                      |    🟡    |
| Live Gemini Vision E2E               | `pnpm run test:e2e:live` (`E2E_AI=1`)                        |    🟡    |
| Full E2E + refresh docs screenshots  | `pnpm run test:e2e:docs` (`E2E_AI=1 E2E_DOCS_SCREENSHOTS=1`) |    🟡    |

## Coverage Thresholds

The table below compares Vitest coverage thresholds enforced in [vitest.config.ts](../vitest.config.ts) against the latest measured run (33 tests across 6 suites).

Legend: 🟢 Above threshold | 🟡 At threshold | 🔴 Below threshold

| 📊 Metric  | 📏 Threshold | ✅ Latest Measured (2026-12-31) | 🎯 Status |
| ---------- | :----------: | :-----------------------------: | :-------: |
| Statements |     75%      |             84.94%              |    🟢     |
| Branches   |     65%      |             73.03%              |    🟢     |
| Functions  |     70%      |             71.28%              |    🟢     |
| Lines      |     75%      |             86.00%              |    🟢     |

## 48-Case Forensic Study Benchmark

Run `pnpm run benchmark` (`scripts/benchmark-forensics.mjs`) to evaluate `analyzeImage` and `inspectImageMetadata` across all 48 curated laboratory assets (12 subjects x Real pre-AI photo, Similar local `Z-Image-Turbo` AI twin, Locally Edited photo, and Drawing/Illustration).

Legend: 🟢 >= 90% accuracy | 🟡 75-89% accuracy | 🔴 < 75% accuracy

| 📂 Category                            |    📊 Accuracy    | 🎯 Status | 📝 Notes                                                                       |
| -------------------------------------- | :---------------: | :-------: | ------------------------------------------------------------------------------ |
| Authentic Real Photos (`*_real.jpg`)   |  12 / 12 (100%)   |    🟢     | Zero false positives across all 12 subjects                                    |
| Similar AI Twins (`*_ai.jpg`)          |  12 / 12 (100%)   |    🟢     | Pure pixel-forensics test (zero C2PA or AI metadata tags)                      |
| Non-AI Drawings (`*_drawing.jpg`)      |  12 / 12 (100%)   |    🟢     | Ink etchings, charcoal, engravings, plates, and vector art                     |
| Diverse Edited Photos (`*_edited.jpg`) |   11 / 12 (92%)   |    🟢     | Covers splicing, hue/contrast, copy-move, blur, median, mosaic, and dodge/burn |
| **Overall Study Benchmark**            | **47 / 48 (98%)** |    🟢     | Deterministic local Node execution using production TS modules                 |

## End-to-End Test Layers

The table below summarizes the Playwright browser test suites.

Legend: 🟢 Runs in CI on every push/PR | 🟡 Requires live API key

| 🧪 Layer           | 📄 Spec                         | 🔑 Requirements                 | 🎯 Mode | 📝 Coverage                                                                                                                                                                                                                                                                                                         |
| ------------------ | ------------------------------- | ------------------------------- | :-----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline & Mocked   | `tests/e2e/app.spec.ts`         | None (runs in CI)               |   🟢    | Landing light & dark themes, 4-type sample lab loading, Real, Edited (with Edit Localization bounding boxes), Drawing, and Similar AI verdicts, ELA & 2D FFT visualization tabs, Side-by-Side Comparison, Session History, `390x844` mobile overflow check, mocked Gemini Vision with memory-only key verification. |
| Live Gemini Vision | `tests/e2e/live-gemini.spec.ts` | `E2E_AI=1` and `GEMINI_API_KEY` |   🟡    | Runs local pixel forensics on an AI sample, calls real `gemini-3.5-flash-lite` Vision API, verifies structured verdict + memory-only storage + key clearing, and captures scrubbed screenshots into `docs/screenshots/`.                                                                                            |

## CI Workflows

- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): runs `quality` (format check, lint, typecheck/build, Pages base-path build, unit tests + coverage) and `e2e` (Playwright Chromium suite) on pushes to `main` and all pull requests.
- [`.github/workflows/contract.yml`](../.github/workflows/contract.yml): verifies Makefile targets (`install`, `build`, `build-pages`, `publish`, `run`, `test`, `lint`, `format`, `clean`) and standard layout via `scripts/validate-contract.sh`.
- [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml): runs on pushes to `main` and manual dispatch; builds the `/ai-image-detector/` bundle, uploads it as a workflow artifact, and publishes to `paulorobertouri/paulorobertouri.github.io` when `PAGES_DEPLOY_TOKEN` is configured (falling back to local `make publish` otherwise).
- [`.github/dependabot.yml`](../.github/dependabot.yml): weekly grouped npm dev-dependencies and GitHub Actions updates.
