import { test, expect, type Page } from '@playwright/test';

// A page whose content security policy takes styles from its own files only, and links the package stylesheet, as the built
// demo does: every `<style>` element and `style="…"` attribute is refused, and a board must look as it does anywhere else.
async function open(page: Page, view: string, strict: boolean) {
  if (strict) {
    await page.route(url => url.pathname === '/', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "style-src 'self'" } });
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

test('the bars a widget draws have their length under that policy', async ({ page }) => {
  await open(page, 'Grid', true);
  const shares = await page.evaluate(async () => {
    const add = async (spec: object) => {
      const widget = document.createElement('u-widget') as HTMLElement & { spec: object };
      widget.style.cssText = 'display:block;width:400px';
      widget.spec = spec;
      document.body.append(widget);
      await new Promise(done => setTimeout(done, 300));
      const deep = (root: ParentNode): Element[] => [...root.querySelectorAll('*')].flatMap(el => [el, ...(el.shadowRoot ? deep(el.shadowRoot) : [])]);
      return deep(widget.shadowRoot!).filter(el => el.matches('.fill')).map(el => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width);
    };
    return add({ widget: 'bar-list', data: [{ label: 'A', value: 100 }, { label: 'B', value: 25 }], mapping: { label: 'label', value: 'value' } });
  });
  expect(shares.map(share => Math.round(share * 100))).toEqual([100, 25]);
});
