import { test, expect } from '@playwright/test';
import { TournamentBasePage } from './pages/tournament-base.page';

test.describe('Not found tournament', () => {
  test('should show not found state for unknown tournament ID', async ({ page }) => {
    const basePage = new TournamentBasePage(page);

    await basePage.gotoPublic('unknown-tournament-id-that-does-not-exist');
    await basePage.waitForLoad();

    await expect(basePage.isNotFound()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tournoi introuvable' })).toBeVisible();
    await expect(page.getByText("Ce tournoi n'existe pas ou a été supprimé.")).toBeVisible();
  });
});
