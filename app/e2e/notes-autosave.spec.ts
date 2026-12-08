import { expect, test, type Page } from '@playwright/test';

type S = { userId: string | null; notes: Array<{ id: string; title: string; body: string }> };
const store = (page: Page) => page.evaluate(() => (window as unknown as { __store: { getState: () => S } }).__store.getState());
const ready = async (page: Page) => {
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as { __store?: { getState: () => S } }).__store?.getState().userId);
};

test('a note saves as you type: type, close, reopen shows the text', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Add your first note' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('note-status')).toHaveText('Saved');
  await dialog.getByLabel('Title').fill('Autosaved title');
  await dialog.getByLabel('Note').fill('Typed and never saved by hand');
  await page.keyboard.press('Escape'); // closing saves the last words too
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: /Autosaved title/ }).first().click();
  await expect(page.getByRole('dialog').getByText('Typed and never saved by hand')).toBeVisible();
  expect((await store(page)).notes).toHaveLength(1); // one note, not one per keystroke
});

test('an empty new note is never saved', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Add your first note' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await store(page)).notes).toHaveLength(0);
});
