import { test, expect } from '@playwright/test';

test.describe('Login Page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('renders login form with all elements', async ({ page }) => {
    await page.goto('/login');

    await expect(page.locator('text=NLP GT Tool')).toBeVisible();
    await expect(page.getByLabel('이메일')).toBeVisible();
    await expect(page.getByLabel('비밀번호')).toBeVisible();
    await expect(page.getByRole('button', { name: '이메일로 로그인' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Google/i })).toBeVisible();
    await expect(page.getByRole('link', { name: '회원가입' })).toBeVisible();
  });

  test('shows validation when submitting empty form', async ({ page }) => {
    await page.goto('/login');

    const emailInput = page.getByLabel('이메일');
    await expect(emailInput).toHaveAttribute('required', '');

    const passwordInput = page.getByLabel('비밀번호');
    await expect(passwordInput).toHaveAttribute('required', '');
  });

  test('navigates to register page', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('link', { name: '회원가입' }).click();
    await page.waitForURL('**/register');

    await expect(page.locator('h1, [data-slot="card-title"]').filter({ hasText: '회원가입' })).toBeVisible();
  });

  test('login with invalid credentials shows error', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('이메일').fill('invalid@test.com');
    await page.getByLabel('비밀번호').fill('wrongpassword123');
    await page.getByRole('button', { name: '이메일로 로그인' }).click();

    const toast = page.locator('[data-sonner-toast]');
    await expect(toast).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('Register Page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('renders register form with all elements', async ({ page }) => {
    await page.goto('/register');

    await expect(page.locator('text=회원가입').first()).toBeVisible();
    await expect(page.getByLabel('이름')).toBeVisible();
    await expect(page.getByLabel('이메일')).toBeVisible();
    await expect(page.getByLabel('비밀번호', { exact: true })).toBeVisible();
    await expect(page.getByLabel('비밀번호 확인')).toBeVisible();
    await expect(page.getByRole('button', { name: '회원가입' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Google/i })).toBeVisible();
    await expect(page.getByRole('link', { name: '로그인' })).toBeVisible();
  });

  test('navigates back to login page', async ({ page }) => {
    await page.goto('/register');

    await page.getByRole('link', { name: '로그인' }).click();
    await page.waitForURL('**/login');

    await expect(page.locator('text=NLP GT Tool')).toBeVisible();
  });
});
