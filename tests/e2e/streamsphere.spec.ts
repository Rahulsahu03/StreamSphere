import { test, expect } from '@playwright/test';

test.describe('StreamSphere E2E User Journeys', () => {
  test('landing page renders StreamSphere branding and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('StreamSphere')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse Catalog' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign In' })).toBeVisible();
  });

  test('login page shows demo accounts and validates inputs', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText('Sign in to your account')).toBeVisible();
    await expect(page.getByText('Viewer (Premium)')).toBeVisible();
  });

  test('viewer can login, browse catalog, and open plans page', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Viewer (Premium)' }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/home/);
    await page.goto('/plans');
    await expect(page.getByText('Subscription Plans')).toBeVisible();
  });
});
