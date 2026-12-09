import { expect, test, type Page } from '@playwright/test';

type S = { userId: string | null; addNote: (n: object) => string; addAssignment: (a: object) => void };
const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForFunction(() => !!(window as unknown as { __store?: { getState: () => S } }).__store?.getState().userId);
};

test('notes overflow menu and long-press select work without breaking scroll', async ({ page }) => {
  await ready(page, '/notes');
  await page.evaluate(() =>
    (window as unknown as { __store: { getState: () => S } }).__store.getState().addNote({
      title: 'Tort lecture 2',
      body: 'Duty of care notes.',
      course: 'LAW 102',
      pinned: false
    })
  );

  // Overflow menu enters Select mode with this note ticked
  await page.getByRole('button', { name: 'More actions for Tort lecture 2' }).click();
  await page.getByRole('menuitem', { name: 'Select' }).click();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toContainText('1 selected');
  await expect(page.getByRole('checkbox', { name: 'Select note Tort lecture 2' })).toBeChecked();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toHaveCount(0);

  // Steady long-press enters Selection mode with this note pre-selected
  const card = page.getByRole('button', { name: /Tort lecture 2/ }).first();
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(550);
  await page.mouse.up();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toContainText('1 selected');
  await expect(page.getByRole('checkbox', { name: 'Select note Tort lecture 2' })).toBeChecked();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toHaveCount(0);

  // Dragging past 8px (scrolling) must not trigger long-press selection
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 24);
  await page.waitForTimeout(550);
  await page.mouse.up();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toHaveCount(0);
});

test('assignment row overflow menu enters Select mode', async ({ page }) => {
  await ready(page, '/assignments');
  await page.evaluate(() =>
    (window as unknown as { __store: { getState: () => S } }).__store.getState().addAssignment({
      title: 'Case brief 1',
      course: 'LAW 101',
      dueDate: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
      priority: 'medium',
      kind: 'assignment'
    })
  );

  await page.getByRole('button', { name: 'More actions for "Case brief 1"' }).click();
  await page.getByRole('menuitem', { name: 'Select' }).click();
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toContainText('1 selected');
  await expect(page.getByRole('checkbox', { name: 'Select assignment Case brief 1' })).toBeChecked();
});
