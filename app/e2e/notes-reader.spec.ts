import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

type S = { userId: string | null; addNote: (n: object) => string };
const ready = async (page: Page) => {
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as { __store?: { getState: () => S } }).__store?.getState().userId);
};

// A tiny but real one-page PDF.
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R/Size 4>>\n%%EOF\n'
);

for (const [label, width, height] of [['desktop', 1280, 800], ['phone', 375, 800]] as const) {
  test(`${label}: a note is a full-screen page with its actions on top, and it can hold PDFs that stay on this device`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    await ready(page);
    await page.evaluate(() =>
      (window as unknown as { __store: { getState: () => S } }).__store.getState().addNote({
        title: 'Week 3: contract law',
        body: 'Offer, acceptance, consideration.\nSlides: https://example.com/week3.pdf.',
        course: 'LAW 101',
        pinned: false
      })
    );

    await page.getByRole('button', { name: /Week 3: contract law/ }).first().click();
    const note = page.getByRole('dialog', { name: 'Week 3: contract law' });
    await expect(note).toBeVisible();
    await expect(note.getByRole('heading', { name: 'Week 3: contract law', exact: true })).toBeVisible();
    await expect(note.getByRole('link', { name: 'https://example.com/week3.pdf' })).toHaveAttribute('target', '_blank');
    await expect(note.getByRole('button', { name: 'Read full screen' })).toHaveCount(0);

    // the actions are at the top, so they are on screen without scrolling
    await expect(note.getByRole('button', { name: 'Edit', exact: true })).toBeInViewport();
    await expect(note.getByRole('button', { name: 'Delete' })).toBeInViewport();

    // fills the screen and does not scroll sideways
    const box = (await note.boundingBox())!;
    expect(Math.round(box.width)).toBeLessThanOrEqual(width);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations).toEqual([]);

    // a real PDF is kept and listed
    await note.locator('input[type=file][aria-label^="Attach file"]').setInputFiles({ name: 'week3-slides.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(note.getByTitle('Open week3-slides.pdf')).toBeVisible();

    // still there after a reload (it is stored on the device)
    await page.reload();
    await expect(page.getByRole('dialog').getByTitle('Open week3-slides.pdf')).toBeVisible();

    // removing it asks first, and leaves the note alone
    await page.getByRole('button', { name: /Remove week3-slides\.pdf/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove PDF' }).click();
    await expect(page.getByTitle('Open week3-slides.pdf')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Week 3: contract law' })).toBeVisible();
    await context.close();
  });
}

test('long note reader shows read time, Contents jump list, and Top button', async ({ page }) => {
  await ready(page);
  const filler = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}: offer and acceptance principles.`).join('\n\n');
  await page.evaluate(
    (longText) =>
      (window as unknown as { __store: { getState: () => S } }).__store.getState().addNote({
        title: 'Long contract outline',
        body: `# Part one\n\n${longText}\n\n## Part two\n\n${longText}`,
        course: 'LAW 101',
        pinned: false
      }),
    filler
  );

  await page.getByRole('button', { name: /Long contract outline/ }).first().click();
  const note = page.getByRole('dialog', { name: 'Long contract outline' });
  await expect(note.getByText(/min read/)).toBeVisible();

  const contents = note.getByTestId('note-contents');
  await expect(contents).toBeVisible();
  await contents.locator('summary').click();
  await contents.getByRole('button', { name: 'Part two' }).click();

  const topBtn = note.getByRole('button', { name: 'Top', exact: true });
  await expect(topBtn).toBeVisible();
  await topBtn.click();
  await expect.poll(() => note.evaluate((el) => el.scrollTop)).toBeLessThan(10);
});
