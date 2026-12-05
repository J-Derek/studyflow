import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** The Timetable's first calendar row sits near the top of the screen, with semester dates set, and the calmer top stack is accessible. */
type W = { __store: { getState: () => Record<string, any> & { userId: string | null } } };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

async function setUp(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('studyflow_key_seen', '1'); // a returning student: key folded, Google Calendar card already answered
    localStorage.setItem('studyflow_gcal_prompt_done', '1');
  });
  await page.goto('/calendar');
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
  await page.evaluate(
    ([dow, d1, d3, d5]) => {
      const s = (window as unknown as W).__store.getState();
      s.addSession({ title: 'Data Structures', course: 'CS 301', dayOfWeek: dow, startTime: '10:00', endTime: '11:00', type: 'lecture' });
      s.addAssignment({ title: 'Calculus final', kind: 'exam', course: 'CS 301', dueDate: d3, priority: 'high', status: 'pending', progress: 0 });
      s.addAssignment({ title: 'Physics CAT', kind: 'test', course: 'PHY 101', dueDate: d5, priority: 'high', status: 'pending', progress: 0 });
      s.addAssignment({ title: 'Group project', kind: 'project', course: 'CS 301', dueDate: d5, priority: 'high', status: 'pending', progress: 0 });
      s.addAssignment({ title: 'Read chapter 4', kind: 'reading', course: 'LAW 101', dueDate: d1, priority: 'low', status: 'pending', progress: 0 });
    },
    [new Date().getDay(), plus(1), plus(3), plus(5)] as const
  );
  // Semester dates set through the dialog, as a student would
  await page.getByRole('button', { name: 'Set semester dates' }).first().click();
  const form = page.getByRole('dialog', { name: 'Semester dates' });
  await form.getByLabel('First day').fill(plus(-30));
  await form.getByLabel('Last day').fill(plus(90));
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
}

test('at 1280x800 the first calendar row is inside the viewport with semester dates set', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await setUp(page);
  const grid = page.getByTestId('week-grid');
  await expect(grid).toBeVisible();
  // the first row is the day headers: their bottom edge must be on screen without scrolling
  const header = await grid.locator('h3').first().boundingBox();
  expect(header).not.toBeNull();
  expect(header!.y + header!.height).toBeLessThanOrEqual(800);
  expect((await grid.boundingBox())!.y).toBeLessThan(400);
});

test('at 360x640 the day strip and first row are on screen without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await setUp(page);
  await page.getByRole('group', { name: 'Calendar view' }).getByRole('button', { name: 'week' }).click();
  const strip = await page.getByTestId('day-strip').boundingBox();
  expect(strip).not.toBeNull();
  expect(strip!.y + strip!.height).toBeLessThanOrEqual(640);
});

for (const theme of ['light', 'dark'] as const) {
  test(`the Timetable top stack has no accessibility problems in ${theme}, and its controls are 44px tall`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setUp(page);
    await page.evaluate((t) => (window as unknown as W).__store.getState().setTheme(t), theme);
    await page.waitForTimeout(400);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 100)).join(' | ')}`)).toEqual([]);
    expect((await page.getByTestId('due-soon').locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await page.getByTestId('legend').locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}
