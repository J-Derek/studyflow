import { expect, test } from '@playwright/test';

type Store = { getState: () => { addNote: (n: object) => string } };

test('search finds a note by its body text and opens that note', async ({ page }) => {
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as { __store?: Store }).__store);
  await page.evaluate(() =>
    (window as unknown as { __store: Store }).__store.getState().addNote({
      title: 'Biology week 4',
      body: 'Chloroplasts drive photosynthesis in the leaf.',
      course: 'BIO 101',
      pinned: false
    })
  );

  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Search and commands' });
  await palette.getByLabel('Search and commands').fill('leaf');
  await palette.getByRole('button', { name: /Biology week 4/ }).click();
  await expect(palette).toHaveCount(0);

  await expect(page.getByRole('dialog').getByText('Chloroplasts drive photosynthesis in the leaf.')).toBeVisible();
});

test('a phone has a search button in the top bar that fits at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/assignments');
  await page.waitForFunction(() => !!(window as unknown as { __store?: { getState: () => { userId: string | null } } }).__store?.getState().userId);
  await page.evaluate(() => (window as unknown as { __store: { setState: (s: object) => void } }).__store.setState({ isAnonymous: false, userEmail: 'a@b.co' }));
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Search and commands' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'test-results/phone-search.png' });
});
