import { expect, test } from '@playwright/test';
import { resetDatabase } from './support';

test('expand all categories stays within the viewport in portrait and landscape', async ({ page }) => {
  resetDatabase();

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/list');

    const expandButton = page.getByRole('button', { name: 'Expand all categories' });
    await expect(expandButton).toBeVisible();

    const bounds = await expandButton.boundingBox();
    expect(bounds).not.toBeNull();
    if (!bounds) throw new Error('Expand button should have a bounding box');
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);

    const searchBounds = await page.locator('.page-header .input-group').boundingBox();
    if (!searchBounds) throw new Error('Search input group should have a bounding box');
    expect(searchBounds.x + searchBounds.width).toBeLessThanOrEqual(bounds.x);
  }
});
