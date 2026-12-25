import { test, expect } from './fixtures';

/**
 * What a screen reader and a keyboard meet on every page: the newsletter form,
 * the main menu and the cart drawer, which stays in the page while it is closed.
 */
for (const path of ['/', '/creations', '/about']) {
    test(`${path}: shared controls have names and the closed cart is out of reach`, async ({ page }) => {
        await page.goto(path);

        const footer = page.getByRole('contentinfo');
        await expect(footer.getByLabel('Email address')).toBeAttached();
        await expect(footer.getByRole('button', { name: 'Join the list' })).toBeAttached();
        await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();

        await expect(page.locator('[role="dialog"][aria-label="Shopping cart"]')).toBeAttached();
        const reached = await page.evaluate(() => {
            const close = document.querySelector<HTMLElement>('[role="dialog"][aria-label="Shopping cart"] button');
            close?.focus();
            return document.activeElement === close;
        });
        expect(reached, 'a closed cart must not take keyboard focus').toBe(false);
    });
}
