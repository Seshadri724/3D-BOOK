import { chromium, expect, test } from '@playwright/test';

test.describe('The Alphabet — E2E verification', () => {
  test('1. Loader is gone within 5 s and never returns; zero third-party requests', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
        externalRequests.push(req.url());
      }
    });

    await page.goto('/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(1000);
    await expect(page.locator('#loading-screen')).toHaveCount(0);
    expect(externalRequests).toEqual([]);
  });

  test('2. Canvas renders non-blank content with pixel variance', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });
    const canvas = page.locator('#stage canvas');
    await expect(canvas).toBeVisible();

    const png = await canvas.screenshot();
    // A non-blank 1440×900 WebGL PNG will be significantly larger than a flat-color PNG.
    expect(png.byteLength).toBeGreaterThan(15_000);
  });

  test('3 & 4. Selecting pillars updates label and highlights only one instance at a time', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });

    const btnA = page.locator('.sr-letter-btn[data-letter="A"]');
    const btnM = page.locator('.sr-letter-btn[data-letter="M"]');

    await btnA.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#selected-label')).toContainText('A · A pillar raised in ink');
    await expect(btnA).toHaveAttribute('aria-pressed', 'true');

    await btnM.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#selected-label')).toContainText('M · A pillar raised in ink');
    await expect(btnM).toHaveAttribute('aria-pressed', 'true');
    await expect(btnA).toHaveAttribute('aria-pressed', 'false');
  });

  test('5. Keyboard navigation: focus letter grid, arrow navigate, select, Esc clears', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });

    const btnA = page.locator('.sr-letter-btn[data-letter="A"]');
    await btnA.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    await expect(page.locator('#selected-label')).toContainText('B · A pillar raised in ink');

    await page.keyboard.press('Escape');
    await expect(page.locator('#selected-label')).toContainText(
      'Select a pillar to reveal its identity',
    );
  });

  test('6. prefers-reduced-motion emulation keeps auto-rotate off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });

    const rotateBtn = page.locator('#rotate-button');
    await expect(rotateBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(rotateBtn).toHaveText('Auto Rotate');
  });

  test('7. Simulated WebGL failure (--disable-webgl) renders FallbackBook with no loader', async () => {
    const browser = await chromium.launch({
      args: ['--disable-webgl', '--disable-webgl2'],
    });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('http://127.0.0.1:4173/');
    await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator('.fallback-book')).toBeVisible();
    await expect(page.locator('.fallback-letter-btn')).toHaveCount(26);
    await expect(page.locator('.fallback-reload-btn')).toBeVisible();

    await browser.close();
  });
});
