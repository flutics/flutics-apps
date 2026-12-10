import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { NOW } from './fixtures/sampleData';

// Stage 2 full UI: key pages populated (desktop + mobile), an empty list, and dark mode.
// Clock frozen at NOW so due dates and relative times are stable.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/homework');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function open(page: Page, size: { width: number; height: number }, theme: string, hash: string, state?: string) {
  await page.clock.setFixedTime(new Date(NOW));
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5320/?theme=${theme}${state ? `&state=${state}` : ''}${hash}`);
  await page.waitForTimeout(450);
}

async function shot(page: Page, file: string, size: { width: number; height: number }) {
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > size.height) {
    await page.setViewportSize({ width: size.width, height: full });
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: path.join(dir, file) });
}

const desktopViews = [
  { name: 'painel', hash: '#/' },
  { name: 'turmas', hash: '#/turmas' },
  { name: 'turma', hash: '#/turmas/c-1' },
  { name: 'avaliacao', hash: '#/avaliacoes/a-1' },
  { name: 'notas', hash: '#/notas' },
  { name: 'ajustes', hash: '#/ajustes' },
];

for (const { name, hash } of desktopViews) {
  test(`stage2 desktop ${name}`, async ({ page }) => {
    await open(page, desktop, 'light', hash);
    await shot(page, `stage2-${name}.png`, desktop);
  });
}

for (const [name, label] of [['turma-alunos', 'Alunos'], ['turma-links', 'Links de acesso']] as const) {
  test(`stage2 desktop ${name}`, async ({ page }) => {
    await open(page, desktop, 'light', '#/turmas/c-1');
    await page.getByRole('tab', { name: label }).click();
    await page.waitForTimeout(300);
    await shot(page, `stage2-${name}.png`, desktop);
  });
}

const mobileViews = [
  { name: 'painel-mobile', hash: '#/' },
  { name: 'aluno', hash: '#/aluno' },
  { name: 'aluno-questoes', hash: '#/aluno/a-1' },
];

for (const { name, hash } of mobileViews) {
  test(`stage2 mobile ${name}`, async ({ page }) => {
    await open(page, mobile, 'light', hash);
    await shot(page, `stage2-${name}.png`, mobile);
  });
}

test('stage2 desktop turmas-empty', async ({ page }) => {
  await open(page, desktop, 'light', '#/turmas', 'empty');
  await shot(page, 'stage2-turmas-empty.png', desktop);
});

test('stage2 mobile aluno-empty', async ({ page }) => {
  await open(page, mobile, 'light', '#/aluno', 'empty');
  await shot(page, 'stage2-aluno-empty.png', mobile);
});

for (const [name, hash] of [['painel-dark', '#/'], ['avaliacao-dark', '#/avaliacoes/a-1']] as const) {
  test(`stage2 desktop ${name}`, async ({ page }) => {
    await open(page, desktop, 'dark', hash);
    await shot(page, `stage2-${name}.png`, desktop);
  });
}
