import { test, expect, type Page } from '@playwright/test';

// Templates styled by class words: the skin's colours and type, the status each element — and each row of a list — is in. Only a browser
// computes what the compiled CSS comes to inside an isolated root.
const open = async (page: Page, strict = false) => {
  if (strict) {
    await page.route(url => url.pathname === '/', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "style-src 'self'" } });
    });
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Class words', exact: true }).click();
  await expect(page.locator('[data-element="well"]').first()).toBeVisible();
};

const looks = (page: Page) => page.locator('[data-element]').evaluateAll(hosts => hosts.flatMap(host => [...host.shadowRoot!.querySelectorAll('.figure, li > b, section')].map(part => {
  const style = getComputedStyle(part);
  return { status: part.getAttribute('data-ub-status'), color: style.color, background: style.backgroundColor, border: `${style.borderTopWidth} ${style.borderTopStyle}`, line: style.textDecorationLine, size: style.fontSize };
})));

test('each element is drawn by its status, and each row by its own', async ({ page }) => {
  await open(page);
  const drawn = await looks(page);
  expect(drawn.map(d => d.status)).toEqual(['low', 'low', 'dry', 'dry', 'good', 'good', 'dry', 'low', 'good']);
  const [lowTile, lowFigure, dryTile, dryFigure, , goodFigure] = drawn;
  expect(new Set([lowFigure!.color, dryFigure!.color, goodFigure!.color]).size).toBe(3);
  // the emphasis is a second channel beside the colour: hatched is dashed, struck is struck
  expect(lowTile!.border).toBe('1px dashed');
  expect(dryTile!.border).toBe('4px solid');
  expect(dryFigure!.line).toBe('line-through');
  // a tenth of the tone, not the tone
  expect(lowTile!.background).toMatch(/0\.1\)$/);
  expect(goodFigure!.size).toBe('36px');
});

test('a page’s root type size does not reach in', async ({ page }) => {
  await open(page);
  await page.addStyleTag({ content: 'html{font-size:10px}' });
  expect((await looks(page))[1]!.size).toBe('36px');
});

test('drawn the same under a policy that refuses inline styles', async ({ page, context }) => {
  await open(page);
  const strict = await context.newPage();
  await open(strict, true);
  expect(await looks(strict)).toEqual(await looks(page));
});
