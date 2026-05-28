#!/bin/bash
set -e
pnpm exec vitest --run
if [ "$1" == "--e2e" ]; then
    pnpm run test:e2e
fi
