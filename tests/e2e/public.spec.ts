import { expect, test } from '@playwright/test';
import { collectConsoleErrors, skipBoot } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipBoot(page);
});

test('home renders profile from the database without console errors', async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', /en|ar/);
  expect(errors).toEqual([]);
});

test('deep links work on first load and after reload (static hosting routing)', async ({ page }) => {
  await page.goto('/playground');
  await expect(page.getByRole('heading', { name: 'AI Playground' }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'AI Playground' }).first()).toBeVisible();
});

test('unknown routes show a not-found view', async ({ page }) => {
  await page.goto('/definitely-not-here');
  await expect(page.getByText(/not found/i).first()).toBeVisible();
});

test('language switch to Arabic flips direction and persists', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /العربية|عربي/ }).first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('theme toggle switches between dark and light', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('class');
  await page.getByRole('button', { name: /theme|dark|light|appearance/i }).first().click();
  await expect.poll(async () => html.getAttribute('class')).not.toBe(before);
});

test('terminal runs commands', async ({ page }) => {
  await page.goto('/terminal');
  const input = page.getByRole('textbox', { name: /command/i });
  await input.fill('help');
  await input.press('Enter');
  await expect(page.getByText('whoami').first()).toBeVisible();
  await input.fill('nonexistent-cmd');
  await input.press('Enter');
  await expect(page.getByText(/command not found/)).toBeVisible();
});

test('digit recognizer runs the real ONNX model in the browser', async ({ page, isMobile }) => {
  test.skip(isMobile, 'drawing gesture covered on desktop');
  await page.goto('/playground/handwritten-digit-recognizer');
  const pad = page.locator('canvas[aria-label*="Drawing"]');
  await expect(pad).toBeVisible();
  const box = (await pad.boundingBox())!;
  // Draw a "1": a single vertical stroke.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.15);
  await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * (0.15 + 0.7 * (i / 20)));
  await page.mouse.up();
  await page.getByRole('button', { name: 'Recognise' }).click();
  await expect(page.getByText(/Inference: [\d.]+ ms/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Top predictions')).toBeVisible();
});

test('vision lab processes a generated test pattern locally', async ({ page }) => {
  await page.goto('/vision');
  await page.getByRole('button', { name: 'Generate test pattern' }).click();
  await expect(page.getByText(/Processed \d+×\d+ px in [\d.]+ ms/)).toBeVisible();
  await page.getByLabel('Operation').selectOption('threshold');
  await expect(page.getByText(/Otsu threshold: \d+/)).toBeVisible();
});

test('recruiter mode is a standalone printable page', async ({ page }) => {
  await page.goto('/recruiter');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /print/i })).toBeVisible();
});

test('admin area requires sign-in and offers no registration', async ({ page }) => {
  await page.goto('/admin/projects');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole('link', { name: /sign up|register|create account/i })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('mobile launcher opens apps as full pages', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/');
  await page.getByRole('link', { name: 'Projects' }).first().click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole('heading', { name: 'Projects' }).first()).toBeVisible();
});
