import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { skipBoot } from './helpers';

const PAGES = ['/', '/about', '/projects', '/playground', '/playground/handwritten-digit-recognizer', '/vision', '/certifications', '/skills', '/roadmap', '/blog', '/terminal', '/contact', '/system', '/recruiter', '/admin/login'];

for (const scheme of ['dark', 'light'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const path of PAGES) {
      test(`no serious axe violations on ${path}`, async ({ page }) => {
        await skipBoot(page);
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
      });
    }
  });
}

test('Arabic RTL pages pass axe too', async ({ page }) => {
  await skipBoot(page);
  await page.goto('/about?lang=ar');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});

test('reduced motion disables the boot animation', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/booting|initialising/i)).toHaveCount(0);
  await ctx.close();
});
