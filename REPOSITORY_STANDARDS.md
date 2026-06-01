# Repository Standards

This repository must stay aligned with the **`vite-react-template` frontend profile**.

## 1) Architecture baseline

- Use **Adapter Architecture** and organize by feature/domain.
- Keep React entrypoints thin and business logic inside feature modules.
- Keep shared reusable code in `shared/`.

### Target structure

```text
frontend/
  src/
    shared/
    features/
      <feature-name>/
        domain/
        application/
        infrastructure/
        ui/
tests/
  e2e/
  integration/
```

## 2) Script and Make contract

- Required targets:
  `install build run test test-unit test-e2e lint format clean`
- Optional:
  `e2e-evidence`, `publish`

Scripts in `scripts/` should include:
`install.* build.* run.* test.* e2e.* lint.* format.* clean.*`

## 3) Production baseline

- Type-safe data flows for model inference and image processing boundaries.
- Explicit loading/progress/error states for user interactions.
- Deterministic tests and stable CI quality gates.

## 4) Migration policy

1. Move current modules into `features/<feature-name>/`.
2. Keep common UI/helpers in `shared/`.
3. Preserve current behavior while normalizing architecture.

## 5) CI enforcement

- Keep `scripts/validate-contract.sh` and `.github/workflows/contract.yml` aligned with this contract.
