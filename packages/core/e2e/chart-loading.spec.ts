import { test, expect, type Page } from '@playwright/test';

// The charts' code is a chunk of its own, fetched when a board names a chart: on a slow line the board is drawn before it.
const CHART_CODE = /\/assets\/u-widgets-charts-.*\.js$/;

async function openGrid(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Grid', exact: true }).click();
  return page.locator('[data-item-id="pump-a-load-trend"]');
}

test('a chart waits in its place, about as tall as it will be, while its code loads', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route(CHART_CODE, async route => {
    await held;
    await route.continue();
  });
  const chart = await openGrid(page);
  await expect(chart.locator('[data-waiting]')).toBeVisible();
  await expect(page.locator('[data-missing-entry]')).toHaveCount(0);
  const height = () => chart.evaluate(cell => cell.getBoundingClientRect().height);
  const waiting = await height();
  release();
  await expect(chart.locator('canvas').first()).toBeAttached({ timeout: 20_000 });
  await expect(chart.locator('[data-waiting]')).toHaveCount(0);
  expect(Math.abs((await height()) - waiting)).toBeLessThan(40);
});

test('a chart whose code cannot be loaded says what is missing', async ({ page }) => {
  await page.route(CHART_CODE, route => route.abort());
  const chart = await openGrid(page);
  await expect(chart.locator('[data-missing-entry]')).toBeVisible();
  await expect(chart.locator('[data-waiting]')).toHaveCount(0);
});
