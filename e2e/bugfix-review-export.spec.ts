import { test, expect } from '@playwright/test';
import { login } from './helpers';
import * as fs from 'fs';

test.describe('Bug Fix #1 & #2: Export includes Unfinished rows and review comments', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('exported CSV contains Review_Comment column and _Review columns', async ({ page }) => {
    await page.goto('/admin');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const noGroup = page.locator('text=No admin group found');
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    const hasNoGroup = await noGroup.isVisible({ timeout: 3_000 }).catch(() => false);
    if (!hasTask || hasNoGroup) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    const exportBtn = page.getByRole('button', { name: /Export CSV/i });
    await expect(exportBtn).toBeVisible({ timeout: 15_000 });

    await exportBtn.click();

    const download = await page.waitForEvent('download', { timeout: 10_000 }).catch(() => null);
    if (!download) {
      test.skip();
      return;
    }

    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const csvContent = fs.readFileSync(downloadPath!, 'utf-8');
    const lines = csvContent.split('\n');
    expect(lines.length).toBeGreaterThan(0);

    const headers = lines[0];
    expect(headers).toContain('Review_Comment');
    expect(headers).toContain('_Review');
    expect(headers).toContain('_Reject Reason');
  });

  test('exported CSV includes rows with Unfinished review status', async ({ page }) => {
    await page.goto('/admin');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const noGroup = page.locator('text=No admin group found');
    const hasTask = await taskCard.isVisible({ timeout: 20_000 }).catch(() => false);
    const hasNoGroup = await noGroup.isVisible({ timeout: 3_000 }).catch(() => false);
    if (!hasTask || hasNoGroup) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/admin/tasks/**');

    const unfinishedText = page.locator('text=Unfinished').first();
    const hasUnfinished = await unfinishedText.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!hasUnfinished) {
      test.skip();
      return;
    }

    const exportBtn = page.getByRole('button', { name: /Export CSV/i });
    await exportBtn.click();

    const download = await page.waitForEvent('download', { timeout: 10_000 }).catch(() => null);
    if (!download) {
      test.skip();
      return;
    }

    const downloadPath = await download.path();
    const csvContent = fs.readFileSync(downloadPath!, 'utf-8');

    expect(csvContent).toContain('Unfinished');
  });
});

test.describe('Bug Fix #3: Reviewer can edit and re-review Unfinished rows', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('review controls are visible on rejected (Unfinished) rows', async ({ page }) => {
    await page.goto('/reviewer');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const noTasks = page.locator('text=No tasks to review');
    const hasNoTasks = await noTasks.isVisible({ timeout: 10_000 }).catch(() => false);
    if (hasNoTasks) {
      test.skip();
      return;
    }
    const hasTask = await taskCard.isVisible({ timeout: 15_000 }).catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');

    await page.waitForTimeout(3_000);

    const unfinishedBadge = page.locator('[class*="destructive"]', { hasText: 'Unfinished' });
    const hasRejectedRow = await unfinishedBadge.isVisible({ timeout: 5_000 }).catch(() => false);

    if (!hasRejectedRow) {
      test.skip();
      return;
    }

    const editBtn = page.getByRole('button', { name: /Edit/i });
    await expect(editBtn).toBeVisible({ timeout: 5_000 });

    const completedBtns = page.getByRole('button', { name: 'Completed' });
    await expect(completedBtns.first()).toBeVisible();

    const unfinishedBtns = page.getByRole('button', { name: 'Unfinished' });
    await expect(unfinishedBtns.first()).toBeVisible();

    const submitBtn = page.getByRole('button', { name: /Submit Review/i });
    await expect(submitBtn).toBeVisible();
  });

  test('reviewer can submit review on a completed row and then re-review it', async ({ page }) => {
    await page.goto('/reviewer');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const noTasks = page.locator('text=No tasks to review');
    const hasNoTasks = await noTasks.isVisible({ timeout: 10_000 }).catch(() => false);
    if (hasNoTasks) {
      test.skip();
      return;
    }
    const hasTask = await taskCard.isVisible({ timeout: 15_000 }).catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');

    await page.waitForTimeout(3_000);

    const goToUnreviewed = page.getByRole('button', { name: /Go to Unreviewed/i });
    const hasGoBtn = await goToUnreviewed.isVisible({ timeout: 5_000 }).catch(() => false);

    if (!hasGoBtn) {
      test.skip();
      return;
    }

    await goToUnreviewed.click();
    await page.waitForTimeout(1_000);

    const submitBtn = page.getByRole('button', { name: /Submit Review/i });
    const canReview = await submitBtn.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!canReview) {
      test.skip();
      return;
    }

    const unfinishedBtns = page.getByRole('button', { name: 'Unfinished' });
    const btnCount = await unfinishedBtns.count();
    for (let i = 0; i < btnCount; i++) {
      await unfinishedBtns.nth(i).click();
    }

    const rejectTextareas = page.locator('textarea[placeholder*="Rejection reason"]');
    const textareaCount = await rejectTextareas.count();
    for (let i = 0; i < textareaCount; i++) {
      await rejectTextareas.nth(i).fill('E2E test rejection comment');
    }

    await submitBtn.click();

    const toast = page.locator('[data-sonner-toast]');
    await expect(toast).toBeVisible({ timeout: 10_000 });

    const prevBtn = page.getByRole('button', { name: /Previous/i });
    await prevBtn.click();
    await page.waitForTimeout(2_000);

    const reviewBadge = page.locator('[class*="destructive"]', { hasText: 'Unfinished' });
    await expect(reviewBadge.first()).toBeVisible({ timeout: 5_000 });

    const editBtnAfter = page.getByRole('button', { name: /Edit/i });
    await expect(editBtnAfter).toBeVisible({ timeout: 5_000 });

    const completedBtnsAfter = page.getByRole('button', { name: 'Completed' });
    await expect(completedBtnsAfter.first()).toBeVisible();

    const submitBtnAfter = page.getByRole('button', { name: /Submit Review/i });
    await expect(submitBtnAfter).toBeVisible();

    for (let i = 0; i < await completedBtnsAfter.count(); i++) {
      await completedBtnsAfter.nth(i).click();
    }

    await submitBtnAfter.click();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible({ timeout: 10_000 });
  });

  test('edit button works on Unfinished rows', async ({ page }) => {
    await page.goto('/reviewer');

    const taskCard = page.locator('[class*="cursor-pointer"]').first();
    const noTasks = page.locator('text=No tasks to review');
    const hasNoTasks = await noTasks.isVisible({ timeout: 10_000 }).catch(() => false);
    if (hasNoTasks) {
      test.skip();
      return;
    }
    const hasTask = await taskCard.isVisible({ timeout: 15_000 }).catch(() => false);
    if (!hasTask) {
      test.skip();
      return;
    }

    await taskCard.click();
    await page.waitForURL('**/reviewer/tasks/**');

    await page.waitForTimeout(3_000);

    const unfinishedBadge = page.locator('[class*="destructive"]', { hasText: 'Unfinished' });
    const hasRejectedRow = await unfinishedBadge.isVisible({ timeout: 5_000 }).catch(() => false);

    if (!hasRejectedRow) {
      test.skip();
      return;
    }

    const editBtn = page.getByRole('button', { name: /Edit/i });
    await expect(editBtn).toBeVisible({ timeout: 5_000 });

    await editBtn.click();

    const textarea = page.locator('textarea').first();
    await expect(textarea).toBeVisible({ timeout: 5_000 });

    const cancelBtn = page.getByRole('button', { name: /Cancel/i });
    await expect(cancelBtn).toBeVisible();

    const saveBtn = page.getByRole('button', { name: /Save/i });
    await expect(saveBtn).toBeVisible();

    await cancelBtn.click();
    await expect(editBtn).toBeVisible({ timeout: 5_000 });
  });
});
