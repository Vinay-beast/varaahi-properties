import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

test('phone visitors can filter and request a visit with their property selected', async ({page}) => {
  test.skip(!!process.env.TEST_URL, 'Uses the isolated test property');
  await page.goto('/');
  await page.locator('.mobile-menu summary').tap();
  await page.locator('.mobile-menu a[href="/properties"]').tap();
  await expect(page.locator('.property-card').first()).toBeInViewport();
  await page.locator('#filter-toggle').tap();
  await page.locator('#q').fill('Test locality');
  await page.locator('#property-filters button[type=submit]').tap();
  await expect(page).toHaveURL(/q=Test\+locality.*#results/);
  await page.locator('.property-card h3 a').first().tap();
  await page.locator('.sticky-property a[href*="site-visit"]').tap();
  await expect(page).toHaveURL(/site-visit\?property=/);
  await expect(page.locator('select[name=property_id]')).toHaveValue(new URL(page.url()).searchParams.get('property')!);
  await expect(page.locator('[data-enquiry]')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
