import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`Visual regression (${vp.name} ${String(vp.width)}x${String(vp.height)})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('default view matches baseline within 0.2% pixels', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });
      await page.waitForTimeout(300);

      await expect(page).toHaveScreenshot(`default-${vp.name}.png`, {
        maxDiffPixelRatio: 0.002,
      });
    });

    test('selected state matches baseline within 0.2% pixels', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });

      const btnA = page.locator('.sr-letter-btn[data-letter="A"]');
      await btnA.focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);

      await expect(page).toHaveScreenshot(`selected-A-${vp.name}.png`, {
        maxDiffPixelRatio: 0.002,
      });
    });
  });
}
