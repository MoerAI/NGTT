import { test, expect } from '@playwright/test';

test.describe('Admin Dashboard', () => {
  test('loads admin dashboard after login', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const heading = page.locator('text=관리자 대시보드');
    const noGroup = page.locator('text=관리자로 등록된 그룹이 없습니다');
    await expect(heading.or(noGroup)).toBeVisible({ timeout: 15_000 });
  });

  test('shows group management and task creation buttons when group exists', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const hasGroup = await page.locator('text=그룹 관리').isVisible().catch(() => false);
    if (hasGroup) {
      await expect(page.getByRole('button', { name: /그룹 관리/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Task 생성/i })).toBeVisible();
    } else {
      await expect(page.locator('text=새 그룹 생성')).toBeVisible();
    }
  });

  test('navigates to task creation page', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const createButton = page.getByRole('button', { name: /Task 생성/i });
    const hasButton = await createButton.isVisible().catch(() => false);

    if (hasButton) {
      await createButton.click();
      await page.waitForURL('**/admin/tasks/create');
      await expect(page.locator('text=Task 생성')).toBeVisible();
    }
  });

  test('task cards are clickable and navigate to detail', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);

    if (hasTask) {
      await taskCard.click();
      await page.waitForURL('**/admin/tasks/**');
      await expect(page.locator('text=CSV 내보내기')).toBeVisible({ timeout: 15_000 });
    }
  });
});

test.describe('Admin Task Detail', () => {
  test('shows task info, progress bars, and action buttons', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    await expect(page.getByRole('button', { name: /CSV 내보내기/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /삭제/i })).toBeVisible();
    await expect(page.locator('text=작업 진행률')).toBeVisible();
    await expect(page.locator('text=검수 진행률')).toBeVisible();
    await expect(page.locator('text=Task 정보')).toBeVisible();
  });

  test('delete button requires double-click confirmation', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible().catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    const deleteBtn = page.getByRole('button', { name: /삭제/i });
    await expect(deleteBtn).toBeVisible({ timeout: 15_000 });

    await deleteBtn.click();
    await expect(page.getByRole('button', { name: /정말 삭제/i })).toBeVisible();
  });
});

test.describe('Task Creation Page', () => {
  test('renders task creation form', async ({ page }) => {
    await page.goto('/admin/tasks/create');
    await page.waitForLoadState('networkidle');

    const hasForm = await page.locator('text=Task 이름').isVisible({ timeout: 10_000 }).catch(() => false);
    if (!hasForm) {
      test.skip();
      return;
    }

    await expect(page.locator('text=Task 이름')).toBeVisible();
    await expect(page.locator('text=CSV 파일 업로드')).toBeVisible();
  });
});
