import { test, expect } from '@playwright/test';

test.describe('Worker Dashboard', () => {
  test('loads worker dashboard', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const heading = page.locator('text=내 작업 목록');
    const noTask = page.locator('text=배정된 Task가 없습니다');
    await expect(heading.or(noTask)).toBeVisible({ timeout: 15_000 });
  });

  test('shows task cards with progress bars when tasks exist', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);

    if (hasTask) {
      await expect(page.locator('text=내 작업 진행률').first()).toBeVisible();
    } else {
      await expect(page.locator('text=배정된 Task가 없습니다')).toBeVisible();
    }
  });
});

test.describe('Worker Task Page', () => {
  test('navigates to task and shows labeling UI', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');

    await expect(page.locator('text=읽기 영역').or(page.locator('text=쓰기 영역'))).toBeVisible({ timeout: 15_000 });
  });

  test('shows save button and pass button', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: /저장/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /can.*t do/i })).toBeVisible();
  });

  test('bottom navigation has progress bar and jump controls', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('text=전체 진행률')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: '이전' })).toBeVisible();
    await expect(page.getByRole('button', { name: '이동' })).toBeVisible();
    await expect(page.getByRole('button', { name: /미작업 위치로/i })).toBeVisible();
  });

  test('rejected row shows reviewer comment in red', async ({ page }) => {
    await page.goto('/worker');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');
    await page.waitForLoadState('networkidle');

    const commentBox = page.locator('text=검수자 코멘트');
    const hasComment = await commentBox.isVisible().catch(() => false);
    if (hasComment) {
      await expect(commentBox).toHaveClass(/red/);
    }
  });
});
