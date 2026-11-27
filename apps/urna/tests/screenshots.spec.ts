import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { NOW } from './fixtures/sampleData';

// Stage 2 full UI: the voting flow driven through the real keypad, plus states.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/urna');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function open(page: Page, size: { width: number; height: number }, theme: string, state?: string) {
  await page.clock.setFixedTime(new Date(NOW));
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5350/?theme=${theme}${state ? `&state=${state}` : ''}`);
  await page.waitForTimeout(400);
}
const type = async (page: Page, seq: string) => {
  for (const d of seq) {
    await page.getByRole('button', { name: `Dígito ${d}` }).click();
    await page.waitForTimeout(60);
  }
};
const tap = async (page: Page, name: string) => {
  await page.getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(120);
};
const start = async (page: Page) => tap(page, 'Iniciar votação');
const shot = async (page: Page, file: string) => page.screenshot({ path: path.join(dir, file) });

test('stage2 mobile inicio', async ({ page }) => {
  await open(page, mobile, 'light');
  await shot(page, 'stage2-inicio.png');
});

test('stage2 mobile candidato', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await type(page, '11'); // Prefeito 11 — Helena Marinho (+ vice)
  await shot(page, 'stage2-candidato.png');
});

test('stage2 mobile nulo', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await type(page, '99');
  await shot(page, 'stage2-nulo.png');
});

test('stage2 mobile branco', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await tap(page, 'BRANCO');
  await expect(page.getByRole('heading', { name: 'PREFEITO' })).toBeFocused();
  await shot(page, 'stage2-branco.png');
});

test('stage2 mobile legenda', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await type(page, '11');
  await tap(page, 'CONFIRMA'); // confirm Prefeito → advance to Vereador
  await type(page, '11'); // party number → legenda PVA
  await shot(page, 'stage2-legenda.png');
});

test('stage2 mobile candidato-vereador', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await type(page, '11');
  await tap(page, 'CONFIRMA');
  await type(page, '11123'); // Vereador — Marcos Vilela
  await shot(page, 'stage2-candidato-vereador.png');
});

test('stage2 mobile fim', async ({ page }) => {
  await open(page, mobile, 'light');
  await start(page);
  await type(page, '11');
  await tap(page, 'CONFIRMA');
  await type(page, '11123');
  await tap(page, 'CONFIRMA'); // last cargo → FIM
  await expect(page.getByRole('heading', { name: 'FIM' })).toBeFocused();
  await shot(page, 'stage2-fim.png');
});

test('stage2 mobile link-invalido', async ({ page }) => {
  await open(page, mobile, 'light', 'empty');
  await shot(page, 'stage2-link-invalido.png');
});

test('stage2 mobile link-usado', async ({ page }) => {
  await open(page, mobile, 'light', 'used');
  await shot(page, 'stage2-link-usado.png');
});

test('stage2 desktop inicio', async ({ page }) => {
  await open(page, desktop, 'light');
  await shot(page, 'stage2-inicio-desktop.png');
});

test('stage2 desktop candidato', async ({ page }) => {
  await open(page, desktop, 'light');
  await start(page);
  await type(page, '11');
  await shot(page, 'stage2-candidato-desktop.png');
});

test('stage2 desktop candidato-dark', async ({ page }) => {
  await open(page, desktop, 'dark');
  await start(page);
  await type(page, '11');
  await shot(page, 'stage2-candidato-dark.png');
});
