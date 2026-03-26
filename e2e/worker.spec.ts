import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Worker Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('loads worker dashboard', async ({ page }) => {
    await page.goto('/worker');

    const heading = page.locator('text=내 작업 목록');
    const noTask = page.locator('text=배정된 Task가 없습니다');
    await expect(heading.or(noTask)).toBeVisible({ timeout: 20_000 });
  });

  test('shows task cards or empty state', async ({ page }) => {
    await page.goto('/worker');

    const heading = page.locator('text=내 작업 목록');
    const noTask = page.locator('text=배정된 Task가 없습니다');
    await expect(heading.or(noTask)).toBeVisible({ timeout: 20_000 });

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);

    if (hasTask) {
      await expect(page.locator('text=내 작업 진행률').first()).toBeVisible();
    } else {
      await expect(noTask).toBeVisible();
    }
  });
});

test.describe('Worker Task Page', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('navigates to task and shows labeling UI', async ({ page }) => {
    await page.goto('/worker');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    if (!hasTask) { test.skip(); return; }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');

    await expect(page.locator('text=읽기 영역').or(page.locator('text=쓰기 영역'))).toBeVisible({ timeout: 15_000 });
  });

  test('shows save button and conditionally shows pass button', async ({ page }) => {
    await page.goto('/worker');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    if (!hasTask) { test.skip(); return; }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');

    await expect(page.getByRole('button', { name: /저장/i })).toBeVisible({ timeout: 15_000 });

    const passButton = page.getByRole('button', { name: /can.*t do/i });
    const isVisible = await passButton.isVisible().catch(() => false);
    if (isVisible) {
      await expect(passButton).toBeEnabled();
    }
  });

  test('bottom navigation has progress bar and jump controls', async ({ page }) => {
    await page.goto('/worker');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    if (!hasTask) { test.skip(); return; }

    await taskCard.click();
    await page.waitForURL('**/worker/tasks/**');

    await expect(page.locator('text=전체 진행률')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: '이전' })).toBeVisible();
    await expect(page.getByRole('button', { name: '이동' })).toBeVisible();
    await expect(page.getByRole('button', { name: /미작업 위치로/i })).toBeVisible();
  });
});
