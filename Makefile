.PHONY: help install install-dev build run dev preview test test-unit test-e2e e2e-evidence lint format clean

help:
	@echo "Available commands:"
	@echo "  install      Install production dependencies"
	@echo "  install-dev  Install development dependencies"
	@echo "  build        Build the application"
	@echo "  run          Start the development server (canonical target)"
	@echo "  dev          Start the development server"
	@echo "  preview      Preview the built application"
	@echo "  test         Run all tests"
	@echo "  test-unit    Run unit tests"
	@echo "  test-e2e     Run E2E tests with Playwright"
	@echo "  e2e-evidence Run e2e flow and refresh evidence files"
	@echo "  lint         Lint the code"
	@echo "  format       Format the code"
	@echo "  clean        Clean build artifacts"

install:
	pnpm install --prod

install-dev:
	pnpm install
	pnpm exec playwright install chromium

build:
	pnpm run build

run:
	pnpm run dev

dev:
	pnpm run dev

preview:
	pnpm run preview

test:
	pnpm exec vitest --run

test-unit:
	pnpm exec vitest --run

test-e2e:
	pnpm run test:e2e

e2e-evidence: ## Run e2e flow and refresh evidence files
	./scripts/e2e.sh evidence

lint:
	pnpm run lint

format:
	pnpm run format

clean:
	rm -rf wwwroot coverage
