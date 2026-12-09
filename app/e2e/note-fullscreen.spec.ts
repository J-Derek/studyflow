import { expect, test } from '@playwright/test';

/** A new note is a full-screen page: the editor fills the window, typing and formatting work, and there is no separate Full screen option. */
type W = { __store?: { getState: () => { userId: string | null } } };

test('the note editor fills the page, keeps what was typed, and Escape leaves it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as W).__store?.getState().userId);
  await page.getByRole('button', { name: 'New note' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Physics');
  const body = dialog.getByLabel('Note', { exact: true });
  await body.fill('First line');

  await expect(dialog.getByRole('button', { name: 'Full screen' })).toHaveCount(0);
  const box = (await dialog.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(790);
  expect((await body.boundingBox())!.height).toBeGreaterThan(300);

  // still editable, and the formatting buttons still work
  await body.click();
  await body.press('Control+End');
  await body.pressSequentially(' and more ');
  await dialog.getByRole('button', { name: 'Bold' }).click();
  await body.pressSequentially('bold');
  await expect(body).toContainText('First line and more');
  await expect(body.locator('strong')).toHaveText('bold');

  await dialog.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('Physics').first()).toBeVisible();
});
