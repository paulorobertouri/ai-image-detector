# Code Quality & Verification

How **AI Image Detector** is formatted, linted, type-checked, tested, and verified locally and in CI.

## Commands

| Goal                                | Command                                                      |
| ----------------------------------- | ------------------------------------------------------------ |
| Format all files                    | `pnpm run format` (or `make format`)                         |
| Lint TypeScript & React             | `pnpm run lint` (or `make lint`)                             |
| Typecheck and production build      | `pnpm run build` (or `make build`)                           |
| Unit & component tests              | `make test-unit` (`pnpm exec vitest run`)                    |
| Unit tests with coverage thresholds | `pnpm run test:coverage` (or `make test`)                    |
| Offline/mocked Playwright E2E       | `pnpm run test:e2e` (or `make test-e2e`)                     |
| Live Gemini Vision E2E              | `pnpm run test:e2e:live` (`E2E_AI=1`)                        |
| Full E2E + refresh docs screenshots | `pnpm run test:e2e:docs` (`E2E_AI=1 E2E_DOCS_SCREENSHOTS=1`) |
| Validate repository contract        | `bash scripts/validate-contract.sh`                          |

## Coverage Thresholds

Enforced in [vitest.config.ts](../vitest.config.ts) and CI:

| Metric     | Threshold | Latest Measured (2026-12-20) |
| ---------- | --------- | ---------------------------- |
| Statements | 75%       | 78.81%                       |
| Branches   | 65%       | 69.91%                       |
| Functions  | 70%       | 72.53%                       |
| Lines      | 75%       | 80.75%                       |

## End-to-End Test Layers

| Layer              | Spec                            | Requirements                    | Coverage                                                                                                                                                                                                                    |
| ------------------ | ------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline & Mocked   | `tests/e2e/app.spec.ts`         | None (runs in CI)               | Landing light & dark themes, sample lab asset loading, Real & AI pixel analysis, ELA & 2D FFT visualization tabs, Session History, `390x844` mobile overflow check, mocked Gemini Vision with memory-only key verification. |
| Live Gemini Vision | `tests/e2e/live-gemini.spec.ts` | `E2E_AI=1` and `GEMINI_API_KEY` | Runs local pixel forensics on an AI sample, calls real `gemini-3.5-flash-lite` Vision API, verifies structured verdict + memory-only storage + key clearing, and captures scrubbed screenshots into `docs/screenshots/`.    |

## CI Workflows

- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): runs `quality` (format check, lint, typecheck/build, Pages base-path build, unit tests + coverage) and `e2e` (Playwright Chromium suite) on pushes to `main` and all pull requests.
- [`.github/workflows/contract.yml`](../.github/workflows/contract.yml): verifies Makefile targets (`install`, `build`, `build-pages`, `publish`, `run`, `test`, `lint`, `format`, `clean`) and standard layout via `scripts/validate-contract.sh`.
- [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml): runs on pushes to `main` and manual dispatch; builds the `/ai-image-detector/` bundle, uploads it as a workflow artifact, and publishes to `paulorobertouri/paulorobertouri.github.io` when `PAGES_DEPLOY_TOKEN` is configured (falling back to local `make publish` otherwise).
- [`.github/dependabot.yml`](../.github/dependabot.yml): weekly grouped npm dev-dependencies and GitHub Actions updates.
