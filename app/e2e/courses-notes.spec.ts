import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { settleTransitions } from './themeSettle';

type S = {
  userId: string | null;
  addCourseGrade: (c: object) => void;
  addNote: (n: object) => string;
  setTheme: (t: 'light' | 'dark') => void;
};
type W = { __store: { getState: () => S } };

const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
};

test('tapping a note on Courses opens it, and New note for this course pre-fills the course (including ACS400 vs ACS 400)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await ready(page, '/courses');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addCourseGrade({
      courseCode: 'ACS 400',
      courseName: 'Distributed Systems',
      credits: 3,
      targetLetter: 'A',
      color: '#4F46E5',
      assessments: [{ id: 'f', name: 'Final', weight: 100 }]
    });
    s.addNote({ title: 'Raft notes', body: 'Leader election', course: 'ACS400', pinned: false });
  });

  await page.locator('[data-course="ACS 400"]').click();
  const detail = page.getByTestId('course-detail');
  const notesSection = detail.getByRole('region', { name: 'Notes' });
  await expect(notesSection).toContainText('Raft notes');

  // Tapping the note opens it in the note dialog without leaving Courses.
  await notesSection.getByRole('button', { name: 'Raft notes' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Leader election');
  await dialog.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(detail).toBeVisible();

  // New note for this course pre-fills the course code and saves into the course.
  await notesSection.getByRole('button', { name: 'New note for this course' }).click();
  const newDialog = page.getByRole('dialog');
  await expect(newDialog.getByLabel('Course (optional)').locator('option:checked')).toHaveText(/^ACS 400/);
  await newDialog.getByLabel('Title').fill('Paxos summary');
  await newDialog.getByLabel('Note').fill('Two phases');
  await newDialog.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(notesSection).toContainText('Paxos summary');

  // Deleting from the course page asks first (there is no Undo here).
  await notesSection.getByRole('button', { name: 'Paxos summary' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Delete this note?' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete note' }).click();
  await expect(notesSection).not.toContainText('Paxos summary');
});

test('Notes has a grid/list switch saved on the device, with no horizontal overflow or axe issues on 360x640', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await ready(page, '/notes');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addNote({ title: 'Week 1', body: 'Intro to algorithms', course: 'CS 301', pinned: false });
    s.addNote({ title: 'Week 2', body: 'Asymptotic notation', course: 'CS 301', pinned: false });
  });

  const list = page.getByTestId('notes-list');
  await expect(list).toHaveAttribute('data-view', 'grid');

  await page.getByRole('group', { name: 'Notes view' }).getByRole('button', { name: 'list' }).click();
  await expect(list).toHaveAttribute('data-view', 'list');

  // Saved on the device across reload.
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
  await expect(page.getByTestId('notes-list')).toHaveAttribute('data-view', 'list');

  // No horizontal scroll on 360x640, and no axe violations in light or dark mode.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((t) => (window as unknown as W).__store.getState().setTheme(t), theme);
    await settleTransitions(page);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${theme} ${v.id}`)).toEqual([]);
  }

  // Courses has no grid/list switch.
  await ready(page, '/courses');
  await expect(page.getByRole('group', { name: 'Notes view' })).toHaveCount(0);
});

test('a course page opens its notes as a page with Start reading (pinned first), and with no notes offers to write one', async ({ page }) => {
  await ready(page, '/courses');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addCourseGrade({ courseCode: 'BIO 110', courseName: 'Cell Biology', credits: 3, targetLetter: 'A', color: '#16A34A', assessments: [] });
    s.addCourseGrade({ courseCode: 'HIS 120', courseName: 'History', credits: 3, targetLetter: 'A', color: '#0EA5E9', assessments: [] });
    s.addNote({ title: 'Mitosis', body: 'Prophase first', course: 'BIO 110', pinned: true });
    s.addNote({ title: 'Osmosis', body: 'Water moves', course: 'BIO 110', pinned: false });
  });
  await page.locator('[data-course="BIO 110"]').click();
  await page.getByRole('button', { name: 'Start reading' }).click();
  const reader = page.getByRole('dialog', { name: 'Mitosis' });
  await expect(reader).toContainText('Prophase first');
  await reader.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByTestId('course-detail')).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'All courses' }).click();
  await page.locator('[data-course="HIS 120"]').click();
  await page.getByRole('button', { name: 'Write the first note' }).click();
  await expect(page.getByRole('dialog').getByLabel('Course (optional)').locator('option:checked')).toHaveText(/^HIS 120/);
});
