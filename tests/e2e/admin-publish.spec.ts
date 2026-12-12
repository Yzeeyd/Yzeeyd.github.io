import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, collectConsoleErrors, makePng, signIn, skipBoot } from './helpers';

/**
 * The acceptance scenario: an administrator creates a project, uploads an
 * image, publishes it, and it appears on the public site — no code change,
 * no rebuild, no redeploy.
 */
test.describe('admin publishes a project', () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');

  test('create → upload image → publish → visible on public site', async ({ page, browser }) => {
    const errors = collectConsoleErrors(page);
    const stamp = Date.now().toString(36);
    const title = `E2E Vision Pipeline ${stamp}`;
    const slug = `e2e-vision-pipeline-${stamp}`;

    // The project does not exist publicly yet.
    const visitor = await browser.newContext();
    const pub = await visitor.newPage();
    await skipBoot(pub);
    await pub.goto(`/projects/${slug}`);
    await expect(pub.getByText(/does not exist or is not published/i)).toBeVisible();

    await signIn(page);
    await page.getByRole('link', { name: 'Projects', exact: true }).first().click();
    await page.getByRole('link', { name: /New · Project/ }).click();

    await page.getByRole('group', { name: /^Title/ }).getByLabel('English').fill(title);
    await page.getByRole('group', { name: /^Title/ }).getByLabel('Arabic').fill(`خط معالجة الرؤية ${stamp}`);
    await page.getByLabel('URL slug').fill(slug);
    await page.getByRole('group', { name: /^Summary/ }).getByLabel('English').fill('An end-to-end test project created from the admin dashboard.');
    await page.getByLabel(/^Category/).fill('Computer Vision');
    const tech = page.getByLabel('Technologies');
    await tech.fill('PyTorch');
    await tech.press('Enter');
    await tech.fill('ONNX');
    await tech.press('Enter');

    // Upload a real PNG as the cover image.
    await page.getByLabel('Cover image').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: makePng() });
    const coverPreview = page.locator('img[src*="/storage/v1/object/public/media/projects/"]').first();
    await expect(coverPreview).toBeVisible({ timeout: 15_000 });
    await page.getByRole('group', { name: /Cover alternative text/ }).getByLabel('English').fill('Diagram of the test pipeline');

    // Publish.
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByText('Saved').first()).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/projects\/[0-9a-f-]{36}$/);
    await expect(page.locator('#publish-status')).toHaveValue('published');

    // The public site shows it immediately (fresh anonymous visitor).
    await pub.goto('/projects');
    await expect(pub.getByRole('link', { name: title })).toBeVisible();
    await pub.goto(`/projects/${slug}`);
    await expect(pub.getByRole('heading', { name: title })).toBeVisible();
    const cover = pub.locator('img[src*="/storage/v1/object/public/media/projects/"]').first();
    await expect(cover).toBeVisible();
    expect(await cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(320);
    const coverSrc = await cover.getAttribute('src');
    await expect(pub.getByText('PyTorch').first()).toBeVisible();

    // Unpublishing hides it again.
    await page.getByRole('button', { name: 'Unpublish' }).click();
    await expect(page.getByText('Saved').first()).toBeVisible();
    await pub.goto(`/projects/${slug}`);
    await expect(pub.getByRole('heading', { name: title })).toHaveCount(0);

    // Clean up: delete the project, then the uploaded file via the media library.
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/\/admin\/projects$/);
    await page.getByRole('link', { name: 'Media library' }).click();
    await page.getByRole('button', { name: /cover\.png/ }).first().click();
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Deleted').first()).toBeVisible();
    // Wait for the delete to finish (storage object AND index row): the dialog
    // closes and the thumbnail leaves the grid. A "Deleted" toast alone could
    // still be the one from deleting the project.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const objectPath = coverSrc!.split('/object/public/media/')[1]!.split('?')[0]!;
    await expect(page.locator(`img[src*="${objectPath}"]`)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator(`img[src*="${objectPath}"]`)).toHaveCount(0);
    const gone = await pub.request.get(coverSrc!);
    expect(gone.status()).toBeGreaterThanOrEqual(400);

    await visitor.close();
    expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
  });
});
