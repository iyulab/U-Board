import { test, expect, type Page } from '@playwright/test';

// A page whose content security policy takes styles from its own files only, and links the package stylesheet: every
// `<style>` element and `style="…"` attribute is refused, and a board must look as it does anywhere else.
async function open(page: Page, view: string, strict: boolean) {
  if (strict) {
    await page.route(url => url.pathname === '/', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('</head>', '<link rel="stylesheet" href="/styles.css?direct"></head>');
      await route.fulfill({ response, body, headers: { ...response.headers(), 'content-security-policy': "style-src 'self'" } });
    });
  }
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: view, exact: true }).click();
  await expect(page.locator('.ub-viewer [data-element], .ub-viewer u-widget').first()).toBeVisible();
}

/** Where each item stands and what each element inside one is drawn with — nothing moving: a part that turns has another box at each look. */
const drawn = (page: Page) => page.locator('.ub-grid__item').evaluateAll(items => items.map(item => {
  for (const host of item.querySelectorAll('[data-element]')) for (const animation of host.shadowRoot!.getAnimations()) animation.cancel();
  const box = item.getBoundingClientRect();
  const inside = [...item.querySelectorAll('[data-element]')].flatMap(host => [...host.shadowRoot!.querySelectorAll('*')].filter(part => part.localName !== 'style').map(part => {
    const style = getComputedStyle(part);
    const at = part.getBoundingClientRect();
    return [part.localName, Math.round(at.width), Math.round(at.height), style.color, style.fill, style.backgroundColor, style.backgroundImage].join(' ');
  }));
  return { id: (item as HTMLElement).dataset.itemId, x: Math.round(box.x), width: Math.round(box.width), inside };
}));

for (const view of ['Grid', 'Elements']) {
  test(`${view.toLowerCase()}: drawn under a policy that refuses inline styles as without one`, async ({ page, context }) => {
    await open(page, view, false);
    const usual = await drawn(page);
    expect(usual.length).toBeGreaterThan(3);
    const strict = await context.newPage();
    const refused: string[] = [];
    strict.on('console', message => {
      if (message.text().includes('Content Security Policy')) refused.push(message.text());
    });
    await open(strict, view, true);
    await expect.poll(() => drawn(strict)).toEqual(usual);
    expect(refused.length).toBeGreaterThan(0); // the policy is in force
  });
}
