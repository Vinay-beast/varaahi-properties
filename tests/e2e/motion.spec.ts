import { test, expect } from '@playwright/test';

test('properties, insights and contact keep headings and cards still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const motionRequests: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script' && /motion-(effects|native)/.test(request.url())) {
      motionRequests.push(request.url());
    }
  });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/properties', '/blog', '/contact']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      if (path === '/properties') await page.locator('.property-card').first().scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 600);
      await expect(page.locator('html')).not.toHaveAttribute('data-motion');
      await expect(page.locator('html')).not.toHaveClass(/lenis/);
      expect(await page.locator('h1, .card').evaluateAll(nodes =>
        nodes.every(node => getComputedStyle(node).transform === 'none')
      )).toBe(true);
    }
  }
  expect(motionRequests).toEqual([]);
});

test('motion preserves scrolling, heading access and live reduced-motion changes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const heading = (await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(heading);
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 800);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(400);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await expect(page.locator('html')).not.toHaveAttribute('data-motion');
  await expect(page.locator('h1')).not.toHaveAttribute('aria-label');
  expect((await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim()).toBe(heading);
  const firstCard=page.locator('.property-card').first();
  if(await firstCard.count())await expect(firstCard).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
  await page.goto('/admin/login');
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await expect(page.locator('html')).not.toHaveAttribute('data-motion');
});

test('mobile motion leaves native scrolling and the menu usable', async ({ page }) => {
  const desktopBundles: string[] = [];
  page.on('request', request => {
    if (/\/motion-effects\.[^/]+\.js/.test(request.url())) desktopBundles.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  expect(desktopBundles).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel('Menu', { exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Properties', exact: true }).click();
  await expect(page).toHaveURL(/\/properties$/);
});

test('resizing switches animation modes and reduced motion cleans up both', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).not.toHaveAttribute('data-motion');
});

test('content and search remain available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL!);
  await expect(page.locator('h1')).toBeVisible();
  await page.locator('select[name=type]').selectOption('Residential plots');
  await page.getByRole('button', { name: 'Find your property' }).click();
  await expect(page).toHaveURL(/type=Residential/);
  await context.close();
});

test('gallery dialogs pause smooth scrolling and restore it on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/properties');
  const link = page.locator('.property-card .card-actions a').first();
  test.skip(await link.count() === 0, 'No published property');
  await link.click();
  const gallery = page.locator('[data-gallery]').first();
  test.skip(await gallery.count() === 0, 'Property has no gallery');
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await gallery.locator('[data-open]').click();
  await expect(gallery.locator('dialog')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/lenis-stopped/);
  await page.keyboard.press('Escape');
  await expect(gallery.locator('dialog')).not.toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/lenis-stopped/);
});
