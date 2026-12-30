// Test UI d'exemple : vérifie que la boutique s'affiche et que la navigation fonctionne.
// Le rôle 2 ajoutera ses scénarios dans ce dossier (tests/ui).
const { test, expect } = require('@playwright/test');

test.describe('Accueil et navigation', () => {
  test('la page d\'accueil affiche la boutique et son menu', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /NK-Forge/i })).toBeVisible();
    for (const lien of ['Home', 'Products', 'Login', 'Register']) {
      await expect(page.getByRole('link', { name: lien, exact: true })).toBeVisible();
    }
  });

  test('le lien Login mène au formulaire de connexion', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Login', exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i).first()).toBeVisible();
  });
});
