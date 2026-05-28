param($E2E)
pnpm exec vitest --run
if ($E2E -eq "--e2e") {
    pnpm run test:e2e
}
