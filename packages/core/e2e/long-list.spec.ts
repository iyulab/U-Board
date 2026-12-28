import { test, expect, type Page } from '@playwright/test';

// A canvas cell that is scrolled, and a press on a row an element draws: the page's own scrolling, sticky places and shadow roots only
// a browser has.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Long', exact: true }).click();
  await expect(row(page, 45)).toBeAttached();
});

const row = (page: Page, n: number) => page.locator(`[data-node-id$="rows/J${n}"]`);
const scroller = (page: Page) => page.locator('[data-ub-cell-scroll]');
const inView = async (page: Page, n: number) => {
  const [box, view] = [await row(page, n).boundingBox(), await scroller(page).boundingBox()];
  return box!.y >= view!.y - 1 && box!.y + box!.height <= view!.y + view!.height + 1;
};

test('the rows keep a size to read at, the wheel moves them, and the heading stays', async ({ page }) => {
  expect((await row(page, 1).boundingBox())!.height).toBeGreaterThan(34);
  const head = page.locator('[data-ub-cell-fixed] [data-node-id$="head"]');
  const before = await head.boundingBox();
  expect(await inView(page, 1)).toBe(true);
  expect(await inView(page, 45)).toBe(false);
  await scroller(page).hover();
  await page.mouse.wheel(0, 5000);
  await expect.poll(() => inView(page, 45)).toBe(true);
  expect(await inView(page, 1)).toBe(false);
  expect(await head.boundingBox()).toEqual(before);
  await expect(page.getByTestId('viewer-wheel-hint')).toHaveCount(0);
  // The last row ends the canvas: nothing blank is scrolled to under it.
  const [last, view] = [await row(page, 45).boundingBox(), await scroller(page).boundingBox()];
  expect(view!.y + view!.height - (last!.y + last!.height)).toBeLessThan(20);
});

test('the keyboard reaches a row that is out of view, and the arrows and a drag move the canvas', async ({ page }) => {
  await row(page, 30).focus();
  await expect.poll(() => inView(page, 30)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-item-id="chosen"]')).toContainText('Job 30');
  const top = () => scroller(page).evaluate(e => e.scrollTop);
  await scroller(page).evaluate(e => { e.scrollTop = 0; });
  await scroller(page).locator('[role][tabindex="0"]').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(top).toBeGreaterThan(0);
  const moved = await top();
  const view = (await scroller(page).boundingBox())!;
  await page.mouse.move(view.x + 4, view.y + 200);
  await page.mouse.down();
  await page.mouse.move(view.x + 4, view.y + 100, { steps: 4 });
  await page.mouse.up();
  await expect.poll(top).toBeGreaterThan(moved + 50);
});

test('a row an element draws chooses its job, and its list stays where it was scrolled', async ({ page }) => {
  const card = page.locator('[data-element="job-card"]');
  await card.getByText('Job 40', { exact: true }).click();
  await expect(page.locator('[data-item-id="chosen"]')).toContainText('Job 40');
  await expect(card.getByText('Job 40', { exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await card.locator('ul').evaluate(e => e.scrollTop)).toBeGreaterThan(100);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-item-id="chosen"]')).toContainText('Job 41');
});
