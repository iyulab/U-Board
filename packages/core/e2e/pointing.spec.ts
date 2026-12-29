import { test, expect, type Page } from '@playwright/test';

// What the host points at is seen: a ring and a label of the same size on the screen at any zoom, inside the view.
const inView = async (page: Page, part: string) => {
  const box = (await page.locator(`[data-node-id="${part}"]`).boundingBox())!;
  const view = (await page.locator('.ub-viewer__surface').boundingBox())!;
  return box.x >= view.x && box.y >= view.y && box.x + box.width <= view.x + view.width && box.y + box.height <= view.y + view.height;
};

for (const [mode, parts, labels] of [['Point', ['pump-a', 'pump-b'], ['1', 'Check this']], ['Point in a grid', ['pump-b'], ['1']]] as const) {
  test(`${mode}: the parts are ringed, labelled and in view, the rest faded, until it ends`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: mode, exact: true }).click();
    await expect(page.locator('[data-node-id="pump-a"] u-widget')).toBeVisible();
    await page.getByRole('button', { name: 'Point', exact: true }).last().click();
    await expect(page.locator('[data-pointed]')).toHaveCount(parts.length);
    await expect(page.locator('[data-pointed-label]')).toHaveText([...labels]);
    expect(await page.locator('[data-faded]').count()).toBeGreaterThan(0);
    for (const part of parts) await expect.poll(() => inView(page, part)).toBe(true);
    for (const label of await page.locator('[data-pointed-label]').all()) expect(Math.round((await label.boundingBox())!.height)).toBe(24);
    await page.screenshot({ path: test.info().outputPath('pointing.png') });
    await page.getByRole('button', { name: 'Stop pointing' }).click();
    await expect(page.locator('[data-pointed], [data-faded], [data-pointed-label]')).toHaveCount(0);
  });
}
