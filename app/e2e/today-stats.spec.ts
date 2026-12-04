import { expect, test, type Page } from '@playwright/test';

/** The four stats on Today sit behind one Stats row: collapsed by default, and the choice is kept on this device. */
type W = { __store: { getState: () => { userId: string | null; addAssignment: (a: object) => void } } };
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);

for (const [name, size] of [['phone', { width: 360, height: 640 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`${name}: Stats is collapsed by default, shows the four stats when opened, and stays as chosen after a reload`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await ready(page);
    await page.evaluate(() => (window as unknown as W).__store.getState().addAssignment({ title: 'Essay', course: 'X 1', dueDate: '2030-01-15', priority: 'low', status: 'pending', progress: 0 }));
    const toggle = page.getByRole('button', { name: 'Stats' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByText('Focus sessions')).toHaveCount(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    for (const label of ['To do', 'Completed', 'Focus sessions', /Projected GPA|Average so far/]) await expect(page.getByText(label).first()).toBeVisible();

    await page.reload();
    await ready(page);
    await expect(page.getByRole('button', { name: 'Stats' })).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('button', { name: 'Stats' }).click();
    await page.reload();
    await ready(page);
    await expect(page.getByRole('button', { name: 'Stats' })).toHaveAttribute('aria-expanded', 'false');
  });
}
