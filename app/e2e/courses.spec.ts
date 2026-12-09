import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { settleTransitions } from './themeSettle';

/** PR8: Grades became Courses: a list of courses with their work, classes, notes and grade; the old address still works; still six links. */
type S = {
  userId: string | null;
  addAssignment: (a: object) => void;
  addSession: (s: object) => void;
  addNote: (n: object) => string;
  addCourseGrade: (c: object) => void;
  setTheme: (t: 'light' | 'dark') => void;
};
type W = { __store: { getState: () => S } };

const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
};

async function seed(page: Page): Promise<void> {
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addCourseGrade({
      courseCode: 'CS 301', courseName: 'Algorithms', credits: 3, targetLetter: 'A', color: '#4F46E5',
      assessments: [{ id: 'm', name: 'Midterm', weight: 40, score: 80 }, { id: 'f', name: 'Final', weight: 60 }]
    });
    s.addCourseGrade({ courseCode: 'LAW 101', courseName: 'Contracts', credits: 2, targetLetter: 'B', color: '#0EA5E9', assessments: [{ id: 'x', name: 'Exam', weight: 100 }] });
    s.addAssignment({ title: 'Problem set 2', course: 'cs 301', dueDate: '2030-01-15', priority: 'medium', status: 'pending', progress: 0 });
    s.addAssignment({ title: 'Final exam', kind: 'exam', course: 'CS 301 — Algorithms', dueDate: '2030-02-01', priority: 'high', status: 'pending', progress: 0 });
    s.addAssignment({ title: 'Contracts essay', course: 'LAW 101', dueDate: '2030-01-20', priority: 'low', status: 'pending', progress: 0 });
    s.addSession({ title: 'Algorithms lecture', course: 'CS 301', dayOfWeek: 2, startTime: '10:00', endTime: '11:30', type: 'lecture' });
    s.addNote({ title: 'Big-O cheat sheet', body: 'x', course: 'CS 301', pinned: false });
  });
}

test('the Courses page lists each course with what is still to do, and tapping one shows its work, classes, notes and grade', async ({ page }) => {
  await ready(page, '/courses');
  await seed(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Courses' })).toBeVisible();
  const card = page.locator('[data-course="CS 301"]');
  await expect(card).toContainText('2 to do');
  await expect(card).toContainText('2 to do · next: Problem set 2');
  await expect(card).toContainText('80.0%');
  await expect(page.locator('[data-course="LAW 101"]')).toContainText('1 to do');
  await expect(page.locator('[data-course="LAW 101"]')).not.toContainText('%'); // no grade shown until something is graded

  await card.click();
  const detail = page.getByTestId('course-detail');
  await expect(detail).toContainText('CS 301');
  await expect(detail.getByRole('region', { name: 'Deadlines' })).toContainText('Problem set 2');
  await expect(detail.getByRole('region', { name: 'Deadlines' })).toContainText('Final exam');
  await expect(detail.getByRole('region', { name: 'Deadlines' })).not.toContainText('Contracts essay');
  await expect(detail.getByRole('region', { name: 'Classes' })).toContainText('Tuesday 10:00 - 11:30');
  await expect(detail.getByRole('region', { name: 'Notes' })).toContainText('Big-O cheat sheet');
  await detail.getByRole('button', { name: /^Grades/ }).click();
  await expect(detail.getByRole('region', { name: 'Grades' }).getByLabel('Marks for Midterm, out of 40')).toHaveValue('32');
  await detail.getByRole('button', { name: 'All courses' }).click();
  await expect(page.getByTestId('course-list')).toBeVisible();
  // the list no longer embeds the grades calculator; grades live on the course detail
  await expect(page.getByRole('heading', { name: 'Grades and GPA' })).toHaveCount(0);
});

test('the old /grades address lands on Courses and the address bar shows /courses', async ({ page }) => {
  await ready(page, '/grades');
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Courses' })).toBeVisible();
  await expect(page.getByTestId('not-found')).toHaveCount(0);
});

test('the menus say Courses and there are still exactly six links in the bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await ready(page, '/');
  const bar = page.getByRole('navigation', { name: 'Mobile Navigation' });
  await expect(bar.getByRole('link')).toHaveCount(6);
  await expect(bar.getByRole('link', { name: /Courses/ })).toBeVisible();
  await expect(bar.getByRole('link', { name: /Grades/ })).toHaveCount(0);
  await bar.getByRole('link', { name: /Courses/ }).click();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.locator('header')).toContainText('Courses');
});

test('on a phone and in dark mode: course cards are easy to tap and there are no accessibility problems', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await ready(page, '/courses');
  await seed(page);
  const cards = page.getByTestId('course-list').locator('button');
  await expect(cards).toHaveCount(2);
  for (let i = 0; i < 2; i++) await expect.poll(async () => (await cards.nth(i).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((t) => (window as unknown as W).__store.getState().setTheme(t), theme);
    await settleTransitions(page);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.html.slice(0, 90)).join(' | ')}`)).toEqual([]);
  }
  await page.locator('[data-course="CS 301"]').click();
  const axe = await new AxeBuilder({ page }).include('[data-testid="course-detail"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});

test('course fields suggest the courses already in use', async ({ page }) => {
  await ready(page, '/assignments');
  await seed(page);
  const options = await page.locator('datalist#course-suggestions option').evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
  expect(options).toEqual(expect.arrayContaining(['CS 301', 'LAW 101']));
  expect(options.filter((o) => o.toLowerCase() === 'cs 301')).toHaveLength(1);
  await page.getByRole('button', { name: 'Add assignment' }).first().click();
  // the assignment dialog picks from the courses, with Other and Add a course
  await expect(page.getByRole('dialog').getByLabel('Course (optional)').locator('option')).toHaveText(['Other (no course)', 'CS 301 Algorithms', 'LAW 101 Contracts', '+ Add a course…']);
});

test('work typed with just the course name counts for the course, and courses with no entry are listed', async ({ page }) => {
  await ready(page, '/courses');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addCourseGrade({ courseCode: 'PHY 101', courseName: 'Physics', credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: [{ id: 'x', name: 'Exam', weight: 100 }] });
    s.addAssignment({ title: 'Lab report', course: 'Physics', dueDate: '2030-01-15', priority: 'medium', status: 'pending', progress: 0 });
    s.addSession({ title: 'Physics lecture', course: 'physics', dayOfWeek: 1, startTime: '10:00', endTime: '11:00', type: 'lecture' });
    s.addAssignment({ title: 'Cell essay', course: 'BIO 200', dueDate: '2030-01-20', priority: 'low', status: 'pending', progress: 0 });
  });
  await expect(page.locator('[data-course="PHY 101"]')).toContainText('1 to do · next: Lab report');
  await expect(page.getByTestId('unlisted-courses')).toContainText('BIO 200');
  await expect(page.getByTestId('unlisted-courses')).not.toContainText('Physics');
  await expect(page.getByText('No courses enrolled')).toHaveCount(0);
});

test('the course is optional in the assignment and class forms, and a missing title shows the inline message', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, '/assignments');
  await page.getByRole('button', { name: /new assignment|add assignment/i }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Course (optional)')).toBeVisible();
  await dialog.getByRole('button', { name: 'Add assignment' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Give it a title so you can find it later.');
  await dialog.getByPlaceholder('e.g. Problem Set 2').fill('No course yet');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Add assignment' }).click();
  await expect(dialog).toHaveCount(0);
  const courseOf = () => page.evaluate(() => (window as unknown as { __store: { getState: () => { assignments: { title: string; course: string }[] } } }).__store.getState().assignments.find((a) => a.title === 'No course yet')?.course);
  expect(await courseOf()).toBe('General');

  await ready(page, '/calendar');
  await page.getByRole('button', { name: 'Add block' }).first().click();
  const block = page.getByRole('dialog');
  await expect(block.getByText('Course (optional)')).toBeVisible();
  await block.getByRole('button', { name: 'Add block' }).click();
  await expect(block.getByRole('alert')).toHaveText('Give it a title so you can find it later.');
});

test('with three courses, each code appears once on the list, and a score entered in the detail updates the list badge', async ({ page }) => {
  await ready(page, '/courses');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addCourseGrade({ courseCode: 'CS 301', courseName: 'Algorithms', credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: [{ id: 'm', name: 'Midterm', weight: 40, score: 80 }, { id: 'f', name: 'Final', weight: 60 }] });
    s.addCourseGrade({ courseCode: 'LAW 101', courseName: 'Contracts', credits: 2, targetLetter: 'B', color: '#0EA5E9', assessments: [{ id: 'x', name: 'Exam', weight: 100 }] });
    s.addCourseGrade({ courseCode: 'PHY 101', courseName: 'Physics', credits: 4, targetLetter: 'A', color: '#16A34A', assessments: [{ id: 'p', name: 'Midterm', weight: 50 }, { id: 'q', name: 'Final', weight: 50 }] });
  });
  const list = page.getByTestId('course-list');
  await expect(list.locator('[data-course]')).toHaveCount(3);
  const listText = await list.innerText();
  for (const code of ['CS 301', 'LAW 101', 'PHY 101']) expect(listText.split(code).length - 1, code).toBe(1);

  await expect(page.locator('[data-course="PHY 101"]')).not.toContainText('%');
  await page.locator('[data-course="PHY 101"]').click();
  await page.getByRole('button', { name: /^Grades/ }).click();
  await page.getByLabel('Marks for Midterm, out of 50').fill('45');
  await page.getByRole('button', { name: 'All courses' }).click();
  await expect(page.locator('[data-course="PHY 101"]')).toContainText('90.0%');
});

test('List or Grid: List on a phone, Grid on a wide screen, and the choice is kept on this device after a reload', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ready(page, '/courses');
  await seed(page);
  const list = page.getByTestId('course-list');
  await expect(list).toHaveAttribute('data-view', 'list');
  const view = page.getByRole('group', { name: 'Courses view' });
  for (const name of ['List', 'Grid']) expect((await view.getByRole('button', { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await view.getByRole('button', { name: 'Grid' }).click();
  await expect(view.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'true');
  await expect(list).toHaveAttribute('data-view', 'grid');
  // at 360px two cards do not fit side by side: one column
  const [a, b] = await Promise.all(['CS 301', 'LAW 101'].map((c) => page.locator(`[data-course="${c}"]`).boundingBox()));
  expect(a!.x).toBe(b!.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.reload();
  await expect(page.getByTestId('course-list')).toHaveAttribute('data-view', 'grid');

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('group', { name: 'Courses view' }).getByRole('button', { name: 'List' }).click();
  await page.reload();
  await expect(page.getByTestId('course-list')).toHaveAttribute('data-view', 'list');

  // Add deadline on a course starts with that course
  await page.locator('[data-course="LAW 101"]').click();
  await page.getByRole('button', { name: 'Add deadline for this course' }).click();
  await expect(page.getByRole('dialog').getByLabel('Course (optional)').locator('option:checked')).toHaveText(/^LAW 101/);
});
