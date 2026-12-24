import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const post = (over = {}) => ({
  id: 'post-1', artworkId: 'UL-1', body: 'rude words', createdAt: '2026-12-20T00:00:00.000Z',
  removedAt: null, removedBy: null, removedReason: null, flags: 2, writer: { name: 'Someone' }, ...over,
});

test('the studio takes words down with a reason, and dreams wait for the registry', async ({ page }) => {
  let posts = [post(), post({ id: 'post-2', body: 'kind words', removedAt: '2026-12-21T00:00:00.000Z', removedBy: 'caretaker', removedReason: 'abuse: spam' })];
  let words = [{ id: 'cga-1', keeperPieceId: 'kp-1', artworkId: 'UL-1', publicCode: 'AR-ABCDEFGH', question: 'A question', body: 'a rude answer', shoneAt: '2026-12-20T00:00:00.000Z' }];
  let unlocked = false;
  const sent: unknown[] = [];
  await page.route('**/api/admin/verify', (route) => route.fulfill({ json: { ok: true, admin: { id: 'admin', email: 'studio@example.test' } } }));
  await page.route('**/api/admin/registry-unlock', (route) => route.fulfill({ json: { ok: true, unlocked } }));
  await page.route('**/api/admin/wall', (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      sent.push(body);
      posts = posts.map((row) => (row.id !== body.postId ? row : body.action === 'remove'
        ? { ...row, removedAt: '2026-12-24T00:00:00.000Z', removedBy: 'studio', removedReason: body.reason }
        : { ...row, removedAt: null, removedBy: null, removedReason: null }));
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: { ok: true, posts, added: [{ id: 'wad-1', artworkId: 'UL-1', firstWords: 'kind words', body: 'an addition', createdAt: '2026-12-24T00:00:00.000Z', removedAt: null, removedBy: null, removedReason: null }] } });
  });
  await page.route('**/api/admin/shine-removals**', (route) => {
    if (route.request().method() === 'POST') {
      sent.push(route.request().postDataJSON());
      words = [];
      return route.fulfill({ status: 201, json: { ok: true } });
    }
    return route.fulfill({ json: { ok: true, more: false, words } });
  });

  await page.goto('/admin/words');
  const rude = page.locator('[data-words="post-1"]');
  const answer = page.locator('[data-words="cga-1"]');
  await expect(answer).toContainText('a rude answer');
  await expect(answer.getByRole('button', { name: 'Take down' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign in again to unlock' })).toBeVisible();

  // what someone added later comes down on its own (G78)
  await expect(page.locator('[data-words="wad-1"]')).toContainText('an addition');
  await expect(page.locator('[data-words="wad-1"]').getByRole('button', { name: 'Take down' })).toBeVisible();
  await rude.getByRole('button', { name: 'Take down' }).click();
  await expect(rude.getByRole('button', { name: 'Take down for good' })).toBeDisabled();
  await rude.getByLabel('Why (kept privately)').fill('lewd');
  if (process.env.STUDIO_SCREENSHOTS) await page.screenshot({ path: `${process.env.STUDIO_SCREENSHOTS}/words-${test.info().project.name}.png`, fullPage: true, animations: 'disabled' });
  await rude.getByRole('button', { name: 'Take down for good' }).click();
  await expect(rude).toContainText('Taken down by the studio');
  await page.locator('[data-words="post-2"]').getByRole('button', { name: 'Put back' }).click();
  await expect(page.locator('[data-words="post-2"]')).not.toContainText('Taken down');

  unlocked = true;
  await page.reload();
  await answer.getByRole('button', { name: 'Take down' }).click();
  await answer.getByLabel('Why (kept privately)').fill('lewd');
  await answer.getByRole('button', { name: 'Take down for good' }).click();
  await expect(answer).toHaveCount(0);
  expect(sent).toEqual([
    { action: 'remove', postId: 'post-1', reason: 'lewd' },
    { action: 'restore', postId: 'post-2' },
    { contentId: 'cga-1', keeperPieceId: 'kp-1', reason: 'lewd', idempotencyKey: 'studio-words-cga-1' },
  ]);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''))).toEqual([]);
});
