import { test, expect, type Page } from '@playwright/test';

// `<u-board-view>` in a page without React: the built element, defined by importing it, given a board and adapters as properties.
const view = (page: Page) => page.locator('u-board-view');
const asset = (page: Page, id: string) => view(page).locator(`[data-node-id="asset/${id}"]`);

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  (page as Page & { errors?: string[] }).errors = errors;
  await page.goto('/plain.html');
  await expect(asset(page, 'PUMP-141')).toBeVisible();
});
test.afterEach(({ page }) => expect((page as Page & { errors?: string[] }).errors).toEqual([]));

test('draws the board in the size of its container, under the name the page gives it', async ({ page }) => {
  await page.screenshot({ path: test.info().outputPath('plain.png') });
  await expect(page.getByRole('region', { name: 'Plant' }).or(page.getByRole('application', { name: 'Plant' })).first()).toBeVisible();
  expect((await view(page).boundingBox())!.height).toBe(360);
  await expect(view(page).getByText('Line L1')).toBeVisible();
});

test('tells the page what a click on the board emits, and draws again when a property is given another value', async ({ page }) => {
  await asset(page, 'PUMP-141').click({ position: { x: 4, y: 4 }, force: true });
  await expect(page.locator('#heard')).toHaveText('asset asset/PUMP-141 of plain');
  await page.getByRole('button', { name: 'Line 2' }).click();
  await expect(view(page).getByText('Line L2')).toBeVisible();
});

test('stays as it is, and hears clicks, when it is moved into a shadow root, and lets go of its drawing when it is taken out', async ({ page }) => {
  await view(page).locator('.ub-viewer').evaluate(node => { (node as HTMLElement).dataset.mine = 'kept'; });
  await page.getByRole('button', { name: 'Move' }).click();
  await expect(page.locator('#two u-board-view .ub-viewer[data-mine="kept"]')).toBeVisible();
  await asset(page, 'PUMP-167').click({ position: { x: 4, y: 4 }, force: true });
  await expect(page.locator('#heard')).toHaveText('asset asset/PUMP-167 of plain');
  const taken = await view(page).elementHandle();
  await page.getByRole('button', { name: 'Take out' }).click();
  await expect.poll(() => taken!.evaluate(node => node.childElementCount)).toBe(0);
});
