import { expect, test, type Page } from '@playwright/test';
import { chooseNewCourse } from './coursePicker';

/** Work and notes pick their course from the course list, show grouped under it (or Other), and deleting a course never deletes them. */
type Item = { id: string; title: string; course: string };
type S = {
  userId: string | null;
  isSyncing: boolean;
  assignments: Item[];
  notes: Item[];
  grades: { id: string; courseCode: string }[];
  addCourseGrade: (c: object) => void;
  addNote: (n: object) => string;
};
type W = { __store: { getState: () => S } };

const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
};
const state = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    return {
      work: Object.fromEntries(s.assignments.map((a) => [a.title, a.course])),
      notes: Object.fromEntries(s.notes.map((n) => [n.title, n.course])),
      courses: s.grades.map((g) => g.courseCode)
    };
  });
/** Every change has reached the account (leaving the page earlier can drop a write still on its way). */
const saved = async (page: Page) => {
  await page.waitForTimeout(300);
  await page.waitForFunction(() => !(window as unknown as W).__store.getState().isSyncing);
};
const headings = (page: Page) => page.locator('[data-course-group]').evaluateAll((els) => els.map((e) => e.getAttribute('data-course-group')));

async function addWork(page: Page, title: string, pick: (dialog: ReturnType<Page['getByRole']>) => Promise<void>) {
  await page.getByRole('button', { name: 'Add assignment' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('e.g. Problem Set 2').fill(title);
  await pick(dialog);
  await dialog.getByRole('button', { name: 'Add assignment' }).click();
  await expect(dialog).toHaveCount(0);
}

test('the course comes from a dropdown, work and notes group under it, and deleting courses keeps every item (under Other)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, '/assignments');
  await page.evaluate(() =>
    (window as unknown as W).__store.getState().addCourseGrade({
      courseCode: 'CS 301', courseName: 'Algorithms', credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: [{ id: 'x', name: 'Exam', weight: 100 }]
    })
  );

  await addWork(page, 'Graph problems', (d) => d.getByLabel('Course (optional)').selectOption({ label: 'CS 301 Algorithms' }));
  await addWork(page, 'History essay', (d) => chooseNewCourse(page, d, 'HIST 200')); // asked once, added to the courses
  await addWork(page, 'Lab report', (d) => chooseNewCourse(page, d, 'Physics', { addToCourses: false })); // declined: kept, under Other
  await addWork(page, 'Buy a calculator', async () => undefined); // no course (stored as General, as before)
  expect(await state(page)).toMatchObject({
    work: { 'Graph problems': 'CS 301', 'History essay': 'HIST 200', 'Lab report': 'Physics', 'Buy a calculator': 'General' },
    courses: ['CS 301', 'HIST 200']
  });
  // grouped in the order of the course list, Other last
  await expect.poll(() => headings(page)).toEqual(['CS 301 Algorithms', 'HIST 200', 'Other']);

  // Notes: a course typed long ago in any form still finds its course; no course and unknown ones are under Other
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addNote({ title: 'Old notes', body: 'x', course: 'cs 301 — Algorithms' });
    s.addNote({ title: 'Shopping list', body: 'x', course: '' });
  });
  await saved(page);
  await page.goto('/notes');
  await expect.poll(() => headings(page)).toEqual(['CS 301 Algorithms', 'Other']);
  await expect(page.getByRole('region', { name: 'CS 301 Algorithms' })).toContainText('Old notes');
  await expect(page.getByRole('region', { name: 'Other' })).toContainText('Shopping list');

  // Delete one course from the list with Select mode: one confirmation, Cancel keeps it
  await page.goto('/courses');
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Select course HIST 200' }).check();
  await page.getByRole('button', { name: 'Delete 1' }).click();
  const confirm = page.getByTestId('confirm-dialog');
  await expect(confirm).toContainText('Delete 1 course?');
  await expect(confirm).toContainText('Its work, classes and notes stay, under Other.');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  expect((await state(page)).courses).toEqual(['CS 301', 'HIST 200']);
  await page.getByRole('button', { name: 'Delete 1' }).click();
  await confirm.getByRole('button', { name: 'Delete 1 course' }).click();
  expect((await state(page)).courses).toEqual(['CS 301']);

  // Delete the other from inside the course
  await page.locator('[data-course="CS 301"]').click();
  await page.getByRole('button', { name: 'Course options' }).click();
  await page.getByRole('button', { name: 'Delete course' }).click();
  await expect(confirm).toContainText('Delete CS 301?');
  await confirm.getByRole('button', { name: 'Delete course' }).click();
  await expect(page.getByText('No courses yet')).toBeVisible();

  // Nothing else went: every item keeps its course text, now under Other, also after a reload
  await saved(page);
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as W).__store.getState().userId);
  await page.waitForTimeout(1000);
  expect(await state(page)).toMatchObject({
    work: { 'Graph problems': 'CS 301', 'History essay': 'HIST 200', 'Lab report': 'Physics', 'Buy a calculator': 'General' },
    notes: { 'Old notes': 'cs 301 — Algorithms', 'Shopping list': '' },
    courses: []
  });
  await page.goto('/assignments');
  await expect(page.getByText('Graph problems', { exact: true })).toBeVisible();
  expect(await headings(page)).toEqual([]); // all under Other: no headings needed
});

test('Select all deletes every course with one confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, '/courses');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    for (const code of ['MAT 101', 'BIO 110']) s.addCourseGrade({ courseCode: code, courseName: code, credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: [] });
  });
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: 'Select all' }).click();
  await page.getByRole('button', { name: 'Delete 2' }).click();
  await expect(page.getByTestId('confirm-dialog')).toContainText('Delete all 2 courses?');
  await page.getByTestId('confirm-dialog').getByRole('button', { name: 'Delete 2 courses' }).click();
  await expect(page.getByText('No courses yet')).toBeVisible();
});

test('at 360px the course picker, its Add a course row, the headings and the course Select bar fit without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await ready(page, '/assignments');
  await page.evaluate(() =>
    (window as unknown as W).__store.getState().addCourseGrade({
      courseCode: 'COMM 2105', courseName: 'Introduction to Communication Skills', credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: []
    })
  );
  const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await page.getByRole('button', { name: 'Add assignment' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Course (optional)').selectOption({ label: '+ Add a course…' });
  const addRow = dialog.getByLabel('New course').locator('..');
  for (const name of ['Add', 'Cancel']) {
    const box = (await addRow.getByRole('button', { name, exact: true }).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  expect(await noSideways()).toBe(true);
  await dialog.getByLabel('Course (optional)').selectOption({ label: 'COMM 2105 Introduction to Communication Skills' });
  await dialog.getByPlaceholder('e.g. Problem Set 2').fill('Speech outline');
  await dialog.getByRole('button', { name: 'Add assignment' }).click();
  await expect(page.locator('[data-course-group="COMM 2105 Introduction to Communication Skills"]')).toBeVisible();
  expect(await noSideways()).toBe(true);

  await page.goto('/courses');
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox').first().check();
  await expect(page.getByRole('button', { name: 'Delete 1' })).toBeVisible();
  expect(await noSideways()).toBe(true);
});
