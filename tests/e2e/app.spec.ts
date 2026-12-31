import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

const EVIDENCE_DIR = 'tests/e2e/evidence';
const DOCS_SCREENSHOTS_DIR = 'docs/screenshots';
const CAPTURE_DOCS = process.env.E2E_DOCS_SCREENSHOTS === '1';

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
if (CAPTURE_DOCS) {
  fs.mkdirSync(DOCS_SCREENSHOTS_DIR, { recursive: true });
}

const saveDocShot = async (
  page: import('@playwright/test').Page,
  filename: string,
) => {
  if (!CAPTURE_DOCS) return;
  await page.screenshot({
    path: path.join(DOCS_SCREENSHOTS_DIR, filename),
    fullPage: true,
  });
};

test.describe('AI Image Detector', () => {
  test('loads landing page, verifies 4-type sample lab assets, and toggles dark theme', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(
      page.getByRole('heading', { name: 'AI Image Detector' }),
    ).toBeVisible();
    await expect(
      page.getByText(/drop an image or click to upload/i),
    ).toBeVisible();

    // Ensure Interactive Forensic Laboratory sample images load cleanly for all 4 types
    for (const alt of [
      'cat real 1',
      'cat ai 1',
      'cat edited 1',
      'cat drawing 1',
    ]) {
      const sampleImg = page.getByAltText(alt);
      await expect(sampleImg).toBeVisible();
      const naturalWidth = await sampleImg.evaluate(
        (img: HTMLImageElement) => img.naturalWidth,
      );
      expect(naturalWidth).toBeGreaterThan(0);
    }

    await page.screenshot({
      path: path.join(EVIDENCE_DIR, '01_app_loaded.png'),
    });
    await saveDocShot(page, '01-landing-light.png');

    await page.getByRole('button', { name: /theme|dark|light/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await saveDocShot(page, '02-landing-dark.png');
  });

  test('analyses real, AI, edited (with localized boxes), and drawing cases plus side-by-side comparison', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // 1. Analyze authentic real sample photo
    await page.getByRole('button', { name: /cat real 1/i }).click();
    await expect(page.getByText('Pixel Forensics Verdict')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('Photo vs Drawing Check')).toBeVisible();
    await expect(page.getByText('No Localized Edits Detected')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export Markdown' }),
    ).toBeVisible();
    await saveDocShot(page, '03-forensic-results-real.png');

    // 2. Analyze locally edited photo and verify Edit Localization overlay + detected region
    await page.getByRole('button', { name: /cat edited 1/i }).click();
    await expect(page.getByText('Edited / Tampered Photo')).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByLabel('Localized edit anomaly overlay'),
    ).toBeVisible();
    await expect(page.getByText(/Detected Edit Regions/i)).toBeVisible();
    await saveDocShot(page, '07-edit-localization.png');

    // 3. Analyze hand-drawn / non-photo illustration and verify Drawing verdict
    await page.getByRole('button', { name: /car drawing 1/i }).click();
    await expect(
      page
        .getByRole('status')
        .getByText('Drawing / Illustration', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    // 4. Analyze similar AI sample and switch visualization tabs
    await page.getByRole('button', { name: /cat ai 1/i }).click();
    await expect(page.getByText('Session History (4)')).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByRole('status').getByText('AI-Generated'),
    ).toBeVisible();

    await page.getByRole('tab', { name: 'ELA Map' }).click();
    await expect(page.getByLabel('Error level analysis heatmap')).toBeVisible();
    await page.getByRole('tab', { name: '2D FFT Spectrum' }).click();
    await expect(page.getByLabel('2D FFT power spectrum')).toBeVisible();
    await saveDocShot(page, '04-forensic-ela-fft.png');

    // 5. Run Side-by-Side Comparison (Real vs Similar AI)
    await page
      .getByRole('button', { name: 'Compare Real vs AI' })
      .first()
      .click();
    await expect(
      page.getByRole('heading', { name: 'Side-by-Side Forensic Comparison' }),
    ).toBeVisible({ timeout: 15_000 });
    await saveDocShot(page, '08-side-by-side-comparison.png');

    // Verify 390x844 mobile viewport has zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasOverflow).toBe(false);
    await saveDocShot(page, '06-mobile-results.png');
  });

  test('runs mocked AI Vision second opinion with memory-only key storage', async ({
    page,
  }) => {
    await page.route(
      'https://generativelanguage.googleapis.com/v1beta/models/*:generateContent',
      async route => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        verdict: 'LIKELY_AI',
                        mediaType: 'PHOTOGRAPH',
                        isEdited: false,
                        editedAreas: [],
                        confidence: 87,
                        summary:
                          'Unusually uniform fur texture and synthetic lighting gradients.',
                        visualArtifacts: ['Over-smoothed background bokeh'],
                        authenticityCues: ['Plausible eye reflections'],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        });
      },
    );

    await page.goto('/');
    await page.getByRole('button', { name: /cat ai 1/i }).click();
    await expect(page.getByText('Pixel Forensics Verdict')).toBeVisible({
      timeout: 15_000,
    });

    await page
      .getByRole('button', { name: /AI Vision Second Opinion/i })
      .click();
    await expect(page.getByLabel('Model')).toHaveValue('gemini-3.5-flash-lite');
    await page.getByLabel('API key', { exact: true }).fill('mock-gemini-key');
    await page.getByRole('button', { name: 'Run AI Second Opinion' }).click();

    await expect(
      page.getByText(/Likely AI-Generated \(87% confidence\)/),
    ).toBeVisible();

    const stored = await page.evaluate(() => ({
      local: window.localStorage.getItem('ai-image-detector.visionConfig.v1'),
      session: window.sessionStorage.getItem(
        'ai-image-detector.visionConfig.v1',
      ),
    }));
    expect(stored.local).toBeNull();
    expect(stored.session).toBeNull();
  });
});
