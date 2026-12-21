import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

const DOCS_SCREENSHOTS_DIR = 'docs/screenshots';
const CAPTURE_DOCS = process.env.E2E_DOCS_SCREENSHOTS === '1';

const resolveGeminiApiKey = (): string => {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }

  const candidateEnvPaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];

  for (const envPath of candidateEnvPaths) {
    if (!fs.existsSync(envPath)) continue;
    const raw = fs.readFileSync(envPath, 'utf8');
    const match = raw.match(/^GEMINI_API_KEY=(.+)$/m);
    if (match?.[1]) {
      return match[1].trim().replace(/^["']|["']$/g, '');
    }
  }

  return '';
};

const LIVE_ENABLED = process.env.E2E_AI === '1' || CAPTURE_DOCS;
const GEMINI_API_KEY = LIVE_ENABLED ? resolveGeminiApiKey() : '';

if (CAPTURE_DOCS) {
  fs.mkdirSync(DOCS_SCREENSHOTS_DIR, { recursive: true });
}

const saveDocShot = async (
  page: import('@playwright/test').Page,
  filename: string,
) => {
  if (!CAPTURE_DOCS) return;
  await page.evaluate(() => {
    const maskedKeyPattern = /\b[A-Za-z0-9_-]{4}\.\.\.[A-Za-z0-9_-]{4}\b/g;
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    let node = walker.nextNode();
    while (node) {
      if (node.nodeValue && maskedKeyPattern.test(node.nodeValue)) {
        node.nodeValue = node.nodeValue.replace(maskedKeyPattern, '••••••••');
      }
      node = walker.nextNode();
    }
  });
  await page.screenshot({
    path: path.join(DOCS_SCREENSHOTS_DIR, filename),
    fullPage: true,
  });
};

test.describe('Live Gemini Vision Second Opinion E2E', () => {
  test.skip(
    !LIVE_ENABLED || !GEMINI_API_KEY,
    'Set E2E_AI=1 and GEMINI_API_KEY to run live Gemini Vision E2E tests.',
  );

  test('runs local forensics and live Gemini Vision (gemini-3.5-flash-lite) second opinion', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Analyze an AI sample image locally first
    await page.getByRole('button', { name: /person ai 1/i }).click();
    await expect(page.getByText('Pixel Forensics Verdict')).toBeVisible({
      timeout: 15_000,
    });

    // Open optional AI Vision Second Opinion and verify default low-cost model
    await page
      .getByRole('button', { name: /AI Vision Second Opinion/i })
      .click();
    await expect(page.getByLabel('Model')).toHaveValue('gemini-3.5-flash-lite');
    await page.getByLabel('API key', { exact: true }).fill(GEMINI_API_KEY);
    await page.getByRole('button', { name: 'Run AI Second Opinion' }).click();

    await expect(
      page.getByText(
        /Likely (AI-Generated|Real Photograph)|Uncertain \/ Inconclusive/i,
      ),
    ).toBeVisible({ timeout: 60_000 });

    // Confirm memory-only key storage did not persist the key
    const persisted = await page.evaluate(() => ({
      local: window.localStorage.getItem('ai-image-detector.visionConfig.v1'),
      session: window.sessionStorage.getItem(
        'ai-image-detector.visionConfig.v1',
      ),
    }));
    expect(persisted.local).toBeNull();
    expect(persisted.session).toBeNull();

    await saveDocShot(page, '05-live-gemini-vision-opinion.png');

    await page.getByRole('button', { name: 'Clear saved key' }).click();
    await expect(page.getByText(/Saved AI key cleared/i)).toBeVisible();
  });
});
