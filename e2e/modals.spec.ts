// Opens modals in the real shell. Needs a running Flutics server with all apps published,
// a user in every app group who can see at least one roadmap board.
import { expect, test } from '@playwright/test';

const { E2E_URL, E2E_WORKSPACE, E2E_EMAIL, E2E_PASSWORD } = process.env;

const cases: { app: string; path: string; clicks: string[]; title: string }[] = [
  { app: 'sales', path: '/empresas', clicks: ['Importar CSV'], title: 'Importar empresas de CSV' },
  { app: 'billing', path: '/clientes', clicks: ['Novo cliente'], title: 'Novo cliente' },
  { app: 'inventory', path: '', clicks: ['Novo item'], title: 'Novo item' },
  { app: 'inventory', path: '', clicks: ['Mais ações', 'Remover dados de exemplo'], title: 'Remover dados de exemplo?' },
  { app: 'inbox', path: '/canais', clicks: ['Adicionar canal'], title: 'Adicionar canal' },
  { app: 'roadmap', path: '', clicks: ['Nova issue'], title: 'Nova issue' },
];

// One test for all cases: the server rate-limits logins.
test('modals open in every app', async ({ page }) => {
  test.setTimeout(120_000);
  if (!E2E_URL || !E2E_WORKSPACE || !E2E_EMAIL || !E2E_PASSWORD) {
    throw new Error('Set E2E_URL, E2E_WORKSPACE, E2E_EMAIL and E2E_PASSWORD.');
  }
  await page.goto('/login');
  await page.getByLabel('Email').fill(E2E_EMAIL);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));

  for (const c of cases) {
    await test.step(`${c.app}: ${c.clicks.join(' > ')}`, async () => {
      await page.goto(`/w/${E2E_WORKSPACE}/apps/${c.app}${c.path}`);
      const app = page.frameLocator('iframe');
      for (const name of c.clicks) {
        // End-anchored: icon text prefixes the name, and "Nova issue em <status>" must not match.
        const exact = new RegExp(`${name}$`);
        await app.getByRole('button', { name: exact }).or(app.getByRole('menuitem', { name: exact })).first().click();
      }
      const dialog = app.getByRole('dialog').filter({ hasText: c.title });
      await expect(dialog).toBeInViewport({ ratio: 0.9 });
      await expect(dialog).toHaveCSS('opacity', '1');
      // Trial click: fails if something covers the dialog, without pressing anything.
      await dialog.getByRole('button', { name: /close|cancelar|voltar/i }).first().click({ trial: true });
    });
  }
});
