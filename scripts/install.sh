#!/bin/bash
set -e
pnpm install
pnpm exec playwright install chromium
