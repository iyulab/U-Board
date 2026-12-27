import { test, expect, type Page } from '@playwright/test';

// A click that opens an address the data holds: only a browser opens a tab, or does not.
const part = (page: Page, id: string) => page.locator(`[data-item-id="${id}"]`);
const button = (page: Page, id: string) => part(page, `card/${id}`).getByRole('button');

async function show(page: Page, mode: string): Promise<string[]> {
  const opened: string[] = [];
  await page.context().route(/records\.example\.com|localhost:4999/, route => route.fulfill({ contentType: 'text/html', body: 'page' }));
  page.on('popup', async tab => {
    await tab.waitForURL(/^(?!about:blank)/).catch(() => undefined);
    opened.push(tab.url());
  });
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: mode, exact: true }).click();
  await expect(part(page, 'docs')).toContainText('Manual');
  return opened;
}

test('a row and a card open their own page at a site the host allows', async ({ page }) => {
  const opened = await show(page, 'Sources');
  await part(page, 'docs').getByText('Manual').click();
  await expect.poll(() => opened).toEqual(['https://records.example.com/manual?rev=2#p4']);
  await button(page, 'draft').click();
  await expect.poll(() => opened).toEqual(['https://records.example.com/manual?rev=2#p4', 'http://localhost:4999/draft']);
});

test('an address elsewhere, or that is no page, opens nothing, and its card is no button', async ({ page }) => {
  const opened = await show(page, 'Sources');
  await expect(button(page, 'manual')).toBeVisible();
  for (const [name, id] of [['Other', 'other'], ['Script', 'script']] as const) {
    await expect(button(page, id)).toHaveCount(0);
    await part(page, 'docs').getByText(name).click();
    await part(page, `card/${id}`).click();
  }
  // The allowed one, clicked last, is the only tab: the others had their chance before it.
  await part(page, 'docs').getByText('Manual').click();
  await expect.poll(() => opened).toEqual(['https://records.example.com/manual?rev=2#p4']);
});

test('where the host names no site nothing opens, and nothing is offered', async ({ page }) => {
  const opened = await show(page, 'Sources, no sites');
  await expect(button(page, 'manual')).toHaveCount(0);
  await part(page, 'docs').getByText('Manual').click();
  await part(page, 'card/manual').click();
  await page.waitForTimeout(500);
  expect(opened).toEqual([]);
});
