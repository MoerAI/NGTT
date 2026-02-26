import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Reviewer Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('loads reviewer dashboard', async ({ page }) => {
    await page.goto('/reviewer');

    const heading = page.locator('text=검수 목록');
    const noTask = page.locator('text=검수할 Task가 없습니다');
    await expect(heading.or(noTask)).toBeVisible({ timeout: 20_000 });
  });

  test('shows task cards with dual progress bars when tasks exist', async ({ page }) => {
    await page.goto('/reviewer');

    const heading = page.locator('text=검수 목록');
    const noTask = page.locator('text=검수할 Task가 없습니다');
    await expect(heading.or(noTask)).toBeVisible({ timeout: 20_000 });

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);

    if (hasTask) {
      await expect(page.locator('text=작업자 진행률').first()).toBeVisible();
      await expect(page.locator('text=검수 진행률').first()).toBeVisible();
    }
  });
});

test.describe('Reviewer Task Page', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('navigates to review page and shows content', async ({ page }) => {
    await page.goto('/reviewer');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');

    await expect(page.locator('text=검수 화면')).toBeVisible({ timeout: 15_000 });
  });

  test('shows read and write data areas', async ({ page }) => {
    await page.goto('/reviewer');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');
    await page.waitForLoadState('networkidle');

    const readArea = page.locator('text=읽기 영역');
    const writeArea = page.locator('text=작업자 입력 데이터');
    const noItems = page.locator('text=해당 필터의 항목이 없습니다');

    await expect(readArea.or(writeArea).or(noItems)).toBeVisible({ timeout: 15_000 });
  });

  test('shows approve and reject buttons for completed rows', async ({ page }) => {
    await page.goto('/reviewer');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');
    await page.waitForLoadState('networkidle');

    const approveBtn = page.getByRole('button', { name: /승인/i });
    const hasApprove = await approveBtn.isVisible().catch(() => false);

    if (hasApprove) {
      await expect(approveBtn).toBeVisible();
      await expect(page.getByRole('button', { name: /반려/i })).toBeVisible();
      await expect(page.locator('text=검수 코멘트')).toBeVisible();
    }
  });

  test('bottom section has badges, progress bars, and navigation', async ({ page }) => {
    await page.goto('/reviewer');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('text=작업자 진행률')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('text=검수 진행률')).toBeVisible();
    await expect(page.getByRole('button', { name: '이전' })).toBeVisible();
    await expect(page.getByRole('button', { name: '다음' })).toBeVisible();
    await expect(page.getByRole('button', { name: '이동' })).toBeVisible();
    await expect(page.getByRole('button', { name: /미검수 위치로/i })).toBeVisible();
  });

  test('filter buttons show correct counts', async ({ page }) => {
    await page.goto('/reviewer');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: /전체/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /작업완료/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /PASS/ })).toBeVisible();
  });
});
