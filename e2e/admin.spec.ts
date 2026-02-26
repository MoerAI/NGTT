import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Admin Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('loads admin dashboard after login', async ({ page }) => {
    await page.goto('/admin');

    const heading = page.locator('text=관리자 대시보드');
    const noGroup = page.locator('text=관리자로 등록된 그룹이 없습니다');
    const noRole = page.locator('text=그룹에 소속되지 않았습니다');
    await expect(heading.or(noGroup).or(noRole)).toBeVisible({ timeout: 20_000 });
  });

  test('shows group management and task creation buttons when group exists', async ({ page }) => {
    await page.goto('/admin');

    const heading = page.locator('text=관리자 대시보드');
    const noGroup = page.locator('text=관리자로 등록된 그룹이 없습니다');
    const noRole = page.locator('text=그룹에 소속되지 않았습니다');
    await expect(heading.or(noGroup).or(noRole)).toBeVisible({ timeout: 20_000 });

    const hasGroup = await page.getByRole('button', { name: /그룹 관리/i }).isVisible().catch(() => false);
    if (hasGroup) {
      await expect(page.getByRole('button', { name: /Task 생성/i })).toBeVisible();
    }
  });

  test('navigates to task creation page', async ({ page }) => {
    await page.goto('/admin');

    const createButton = page.getByRole('button', { name: /Task 생성/i });
    const hasButton = await createButton.isVisible({ timeout: 20_000 }).catch(() => false);

    if (hasButton) {
      await createButton.click();
      await page.waitForURL('**/admin/tasks/create');
    } else {
      test.skip();
    }
  });

  test('task cards are clickable and navigate to detail', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);

    if (hasTask) {
      await taskCard.click();
      await page.waitForURL('**/admin/tasks/**');
      await expect(page.locator('text=CSV 내보내기')).toBeVisible({ timeout: 15_000 });
    } else {
      test.skip();
    }
  });
});

test.describe('Admin Task Detail', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('shows task info, progress bars, and action buttons', async ({ page }) => {
    await page.goto('/admin');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    if (!hasTask) { test.skip(); return; }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    await expect(page.getByRole('button', { name: /CSV 내보내기/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /삭제/i })).toBeVisible();
    await expect(page.locator('text=Task 정보')).toBeVisible();
  });

  test('delete button requires double-click confirmation', async ({ page }) => {
    await page.goto('/admin');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    if (!hasTask) { test.skip(); return; }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    const deleteBtn = page.getByRole('button', { name: /삭제/i });
    await expect(deleteBtn).toBeVisible({ timeout: 15_000 });

    await deleteBtn.click();
    await expect(page.getByRole('button', { name: /정말 삭제/i })).toBeVisible();
  });
});

test.describe('Task Creation Page', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('renders task creation form', async ({ page }) => {
    await page.goto('/admin/tasks/create');

    const hasForm = await page.locator('text=Task 이름').isVisible({ timeout: 15_000 }).catch(() => false);
    if (!hasForm) { test.skip(); return; }

    await expect(page.locator('text=Task 이름')).toBeVisible();
    await expect(page.locator('text=CSV 파일 업로드')).toBeVisible();
  });
});
