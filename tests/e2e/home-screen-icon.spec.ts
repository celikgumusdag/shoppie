import { expect, test } from '@playwright/test';

// iOS 27 shows a letter on the Home Screen when it has to download the icon.
for (const path of ['/', '/tr/']) {
  test(`carries the Home Screen icon inside the page ${path}`, async ({ page }) => {
    await page.goto(path);
    const icon = page.locator('link[rel="apple-touch-icon"]');
    await expect(icon).toHaveAttribute('href', /^data:image\/png;base64,/);
    const size = await icon.evaluate(async (link: HTMLLinkElement) => {
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    });
    expect(size).toEqual([180, 180]);
  });
}
