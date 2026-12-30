import { test, expect, type Page } from '@playwright/test';

// A click on a row of a table or a list, drawn in a browser: the row is what is pressed, not the part — so only here do the widget's own
// rows, their keyboard and the canvas that pans under them meet.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Rows', exact: true }).click();
  await expect(part(page, 'chosen')).toContainText('North');
});

const part = (page: Page, id: string) => page.locator(`[data-node-id="${id}"]`);

test('a click on a row of the table shows that item, and the list inside it', async ({ page }) => {
  await expect(part(page, 'log')).toContainText('1.5');
  await part(page, 'wells').getByText('South').click();
  await expect(part(page, 'chosen')).toContainText('South');
  await expect(part(page, 'log')).toContainText('7.25');
  await expect(part(page, 'log')).not.toContainText('1.5');
});

test('a row of a list does the same', async ({ page }) => {
  await part(page, 'names').getByText('South').click();
  await expect(part(page, 'chosen')).toContainText('South');
});

test('a row takes Enter, and the part itself is no button', async ({ page }) => {
  await expect(part(page, 'wells')).not.toHaveAttribute('role', 'button');
  const rows = part(page, 'wells').locator('tbody tr');
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(part(page, 'chosen')).toContainText('South');
});

test('sorting the table chooses nothing', async ({ page }) => {
  await part(page, 'wells').locator('thead th').first().click();
  await expect(part(page, 'chosen')).toContainText('North');
});

test('a drag that starts on a row pans the board and chooses nothing', async ({ page }) => {
  const box = (await part(page, 'wells').getByText('South').boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 65, box.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(part(page, 'chosen')).toContainText('North');
});

test('a chart that says "empty": false is gone while its list has no items, and back when it has', async ({ page }) => {
  await expect(part(page, 'levels')).toBeVisible();
  await part(page, 'wells').getByText('East').click();
  await expect(part(page, 'chosen')).toContainText('East');
  await expect(part(page, 'levels')).toHaveCount(0);
  await expect(part(page, 'log')).toBeVisible();
  await part(page, 'wells').getByText('North').click();
  await expect(part(page, 'levels')).toBeVisible();
});

test('a press anywhere over a bar chooses its item, and the bar of the item chosen is the one picked out', async ({ page }) => {
  const bars = part(page, 'depths').getByRole('option');
  await expect(bars).toHaveCount(3);
  await expect(bars.nth(0)).toHaveAttribute('aria-selected', 'true');
  // High in the band, over the bar and not on it.
  const south = (await bars.nth(1).boundingBox())!;
  await page.mouse.click(south.x + south.width / 2, south.y + 12);
  await expect(part(page, 'chosen')).toContainText('South');
  await expect(bars.nth(1)).toHaveAttribute('aria-selected', 'true');
  // What another part chose is picked out as well.
  await part(page, 'names').getByText('East').click();
  await expect(bars.nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(bars.nth(1)).toHaveAttribute('aria-selected', 'false');
});

test('a bar is chosen from the keyboard, and the chart itself is no button', async ({ page }) => {
  await expect(part(page, 'depths')).not.toHaveAttribute('role', 'button');
  await part(page, 'depths').getByRole('option').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(part(page, 'chosen')).toContainText('South');
});
