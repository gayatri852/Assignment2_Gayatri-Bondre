import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

test('Admin Login Test', async ({ page }) => {
  const loginPage = new LoginPage(page);

  // Step 1: Navigate to login page
  await loginPage.goto();

  // Step 2: Perform login
  await loginPage.login('admin@admin.com', 'Admin123');

  // Step 3: Wait for navigation
  await expect(page).toHaveURL(/.*admin/);

  // Step 4: Assert Dashboard is visible
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

