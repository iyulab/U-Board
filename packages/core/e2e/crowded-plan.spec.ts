import { test, expect, type Page } from '@playwright/test';

// Markers whose words find their own place (`labelAt: "auto"`), drawn by a browser: real letters in real boxes.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.locator('[data-node-id="asset/PUMP-141"]')).toBeVisible();
});

interface Drawn { id: string; point: { x: number; y: number }; texts: Array<{ text: string; x0: number; x1: number; y0: number; y1: number; cut: boolean }>; title: string }

/** Each marker as it is drawn: where its point is, and the letters of each of its texts that are seen. */
const drawn = (page: Page) => page.locator('[data-node-id^="asset/"]').evaluateAll(nodes => nodes.map((node): Drawn => {
  const find = (root: ParentNode, selector: string): Element | null => {
    const own = root.querySelector(selector);
    if (own) return own;
    for (const part of root.querySelectorAll('*')) { const inside = part.shadowRoot && find(part.shadowRoot, selector); if (inside) return inside; }
    return null;
  };
  const mark = find(node, '.mk')!;
  const dot = mark.querySelector('i')!.getBoundingClientRect();
  const texts = [...mark.querySelectorAll('.txt > *')].flatMap(part => {
    const box = part.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(part);
    const ink = range.getBoundingClientRect();
    const hidden = box.width <= 1 || mark.querySelector('.txt')!.getBoundingClientRect().width <= 1;
    return hidden || !part.textContent ? [] : [{ text: part.textContent, x0: ink.left, x1: ink.right, y0: ink.top, y1: ink.bottom, cut: part.scrollWidth > part.clientWidth + 1 }];
  });
  return { id: node.getAttribute('data-node-id')!.slice(6), point: { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 }, texts, title: mark.getAttribute('title') ?? '' };
}));

test('says in full what asks for attention, names the rest, and writes nothing over another', async ({ page }) => {
  const marks = await drawn(page);
  await page.screenshot({ path: test.info().outputPath('plan.png') });
  expect(marks).toHaveLength(96);
  const of = (id: string) => marks.find(mark => mark.id === id)!;
  expect(of('PUMP-141').texts.map(t => t.text)).toEqual(['PUMP-141', 'Tripped', '46 bar']);
  expect(of('PUMP-167').texts.map(t => t.text)).toEqual(['PUMP-167', 'High', '44 bar']);
  const words = marks.flatMap(mark => mark.texts.map(t => ({ ...t, id: mark.id })));
  expect(words.filter(t => t.cut)).toEqual([]);
  // The ink of a line may touch the line above it by a hair.
  for (const a of words) for (const b of words) if (a.id < b.id) expect(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 2 && b.y0 < a.y1 - 2, `"${a.text}" (${a.id}) over "${b.text}" (${b.id})`).toBe(false);
});

test('keeps every point where its data puts it, whatever side its words are on', async ({ page }) => {
  const marks = await drawn(page);
  const at = (i: number) => marks.find(mark => mark.id === `PUMP-${100 + i}`)!.point;
  const step = { x: (at(11).x - at(0).x) / 11, y: (at(84).y - at(0).y) / 7 };
  for (let i = 0; i < 96; i++) {
    expect(Math.abs(at(i).x - (at(0).x + (i % 12) * step.x)), `PUMP-${100 + i}`).toBeLessThan(0.75);
    expect(Math.abs(at(i).y - (at(0).y + Math.floor(i / 12) * step.y)), `PUMP-${100 + i}`).toBeLessThan(0.75);
  }
});

test('counts what it could not say, says it to the one who points at it, and a press on a point is that asset’s', async ({ page }) => {
  const marks = await drawn(page);
  const counted = page.locator('.ub-labels-left');
  await expect(counted).toBeVisible();
  const named = marks.filter(mark => mark.texts.length === 1);
  expect(await counted.getAttribute('data-names')).toBe(String(named.length));
  expect(await counted.getAttribute('data-points')).toBe(String(marks.filter(mark => mark.texts.length === 0).length));
  const short = named[0]!;
  expect(short.title).toMatch(new RegExp(`^${short.id} · Running · \\d+ bar$`));
  await page.mouse.click(short.point.x, short.point.y);
  await expect(page.getByText(`Board event: asset (asset/${short.id})`)).toBeVisible();
});
