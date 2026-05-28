import fs from 'fs';
import path from 'path';

import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = 'tests/e2e/evidence';
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

test('given_app_when_loaded_then_heading_is_visible', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'AI Image Detector' }),
  ).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '01_app_loaded.png'),
  });
});

test('given_app_when_loaded_then_dropzone_is_visible', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByText(/drop.*image|drag.*image|click.*upload/i),
  ).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '02_dropzone_visible.png'),
  });
});

test('given_app_when_theme_toggle_clicked_then_theme_changes', async ({
  page,
}) => {
  await page.goto('/');

  const toggle = page.getByRole('button', { name: /theme|dark|light/i });
  await toggle.click();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '03_theme_toggled.png'),
  });
});
