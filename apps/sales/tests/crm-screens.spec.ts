import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { assertNoHorizontalOverflow } from '../../../tools/screenshot-page';
import { QUOTE_DECLINED_ID, QUOTE_EXPIRED_ID } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

// Screens for the CRM audit follow-up (C7 to C11). Clock frozen so "hoje" and expiry are stable.
const dir = shotsDir('crm');
const NOW = new Date('2026-11-26T15:00:00-03:00');
const url = (hash: string, theme = 'light') => `http://127.0.0.1:5202/?theme=${theme}${hash}`;

async function open(page: Page, hash: string, size = { width: 1440, height: 900 }, theme = 'light') {
  await page.clock.setFixedTime(NOW);
  await page.setViewportSize(size);
  // The harness reads the hash once on load, so leave the page between screens.
  await page.goto('about:blank');
  await page.goto(url(hash, theme));
  await page.waitForTimeout(500);
}

// Grow the viewport to the page height so sticky shell parts render where they sit.
async function shot(page: Page, name: string) {
  const { width, height } = page.viewportSize()!;
  if (width <= 390) await assertNoHorizontalOverflow(page);
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > height) await page.setViewportSize({ width, height: full });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
}

const mobile = { width: 390, height: 844 };

// Fictional rows: one repeats a saved contact, one is invalid, one repeats an earlier row.
const CONTACTS_CSV = [
  'Nome completo;E-mail;Telefone;Cargo;Empresa',
  'Ana Exemplo;ana.exemplo@example.com;(54) 99111-0001;Compradora;Loja Luz & Forma',
  'Contato Amostras;amostras@example.com;(54) 99700-1001;Compradora;',
  ';sem-nome@example.com;;;',
  'Davi Modelo;davi.modelo@example.com;(51) 99222-0002;Arquiteto;',
  'Davi Modelo;davi.modelo@example.com;;;',
  'Eva Teste;eva-sem-arroba;;;',
].join('\n');
const COMPANIES_CSV = ['Razão social;CNPJ;Segmento;Cidade', 'Lâmpada Modelo Comércio Ltda;11.222.333/0001-81;Varejo;Bento Gonçalves', 'Casa Nova Ltda;99.888.777/0001-66;Arquitetura;Porto Alegre', 'Sem Documento Ltda;123;Varejo;'].join('\n');
const upload = (page: Page, csv: string) => page.locator('input[type=file]').setInputFiles({ name: 'arquivo.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });

test('import contacts', async ({ page }) => {
  await open(page, '#/contatos/importar');
  await shot(page, 'import-1-arquivo');
  await upload(page, CONTACTS_CSV);
  await page.waitForTimeout(300);
  await shot(page, 'import-2-colunas');
  await page.getByRole('button', { name: 'Conferir linhas' }).click();
  await page.waitForTimeout(300);
  await shot(page, 'import-3-revisao');
  await page.getByRole('button', { name: /^Importar \d+ linhas?$/ }).click();
  await page.waitForTimeout(300);
  await shot(page, 'import-4-resultado');
});

test('import companies mobile', async ({ page }) => {
  await open(page, '#/empresas/importar', mobile);
  await upload(page, COMPANIES_CSV);
  await page.getByRole('button', { name: 'Conferir linhas' }).click();
  await page.waitForTimeout(300);
  await shot(page, 'import-empresas-revisao-mobile');
});

test('duplicates', async ({ page }) => {
  await open(page, '#/duplicados');
  await shot(page, 'duplicados-contatos');
  await open(page, '#/duplicados/empresas');
  await shot(page, 'duplicados-empresas');
  await open(page, '#/duplicados', mobile);
  await shot(page, 'duplicados-mobile');
  await open(page, '#/duplicados', { width: 1440, height: 900 }, 'dark');
  await shot(page, 'duplicados-escuro');
});

test('activities calendar and edit', async ({ page }) => {
  await open(page, '#/atividades/calendario');
  await shot(page, 'atividades-semana');
  await open(page, '#/atividades/mes');
  await shot(page, 'atividades-mes');
  await page.getByRole('button', { name: /Confirmar contato da compradora/ }).first().click();
  await page.waitForTimeout(500);
  await shot(page, 'atividades-editar');
  await open(page, '#/atividades/calendario', mobile);
  await shot(page, 'atividades-semana-mobile');
  await open(page, '#/atividades/mes', mobile);
  await shot(page, 'atividades-mes-mobile');
  await open(page, '#/atividades/mes', { width: 1440, height: 900 }, 'dark');
  await shot(page, 'atividades-mes-escuro');
});

test('quotes expiry', async ({ page }) => {
  await open(page, '#/orcamentos');
  await shot(page, 'orcamentos-lista');
  await open(page, `#/orcamentos/${QUOTE_EXPIRED_ID}`);
  await shot(page, 'orcamento-expirado');
  await page.getByRole('button', { name: 'Renovar validade' }).click();
  await page.waitForTimeout(400);
  await shot(page, 'orcamento-renovar');
  await open(page, `#/orcamentos/${QUOTE_DECLINED_ID}`);
  await shot(page, 'orcamento-recusado');
  await open(page, `#/orcamentos/${QUOTE_DECLINED_ID}`, mobile);
  await shot(page, 'orcamento-recusado-mobile');
});

test('duplicate warning in forms', async ({ page }) => {
  await open(page, '#/contatos');
  await page.getByRole('button', { name: 'Novo contato' }).first().click();
  await page.getByLabel('Nome completo').fill('Contato Amostras');
  await page.getByLabel('E-mail').fill('amostras@example.com');
  await page.waitForTimeout(400);
  await shot(page, 'form-contato-duplicado');
  await open(page, '#/empresas');
  await page.getByRole('button', { name: 'Nova empresa' }).first().click();
  await page.getByLabel('Razão social ou nome').fill('Lâmpada Modelo Comércio Ltda');
  await page.waitForTimeout(400);
  await shot(page, 'form-empresa-duplicada');
});
