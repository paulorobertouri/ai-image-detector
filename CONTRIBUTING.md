# Contributing

## Development Setup

1. Install dependencies:
   - `pnpm install`
2. Start dev server:
   - `pnpm run dev`

## Quality Gates

Before opening a PR, run:

1. `pnpm run format`
2. `pnpm run lint`
3. `pnpm test --run`
4. `pnpm test:coverage`
5. `pnpm run build`
6. `pnpm run test:e2e`

## Architecture Rules

- Keep detection algorithm in `frontend/src/detector` and framework-agnostic.
- Keep React components focused on presentation and user interaction.
- All image processing runs entirely in the browser — no backend, no server uploads.
- Do not introduce network calls for image analysis.

## Testing Rules (TDD + BDD style)

- Write/update tests before changing behavior.
- Use behavior-oriented test names.
- Add tests for any new detection logic.
- Keep algorithm unit tests independent of React components.

## Privacy Rules

- Images are never uploaded to any server.
- No telemetry or analytics by default.
- Do not introduce external API calls for image processing.

## Pull Request Checklist

- [ ] Tests added/updated
- [ ] Coverage gates pass
- [ ] Lint and build pass
- [ ] E2E smoke flows pass
