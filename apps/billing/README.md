# Faturamento (billing)

App Flutics v1 para faturas, parcelas e recebíveis da demo **Lumina Bronze Iluminação**.

Integração opcional com **Vendas** (`sales.order_lines_v2`, `sales.accounts_v1`). O app funciona standalone com clientes locais.

A lista de faturas exporta CSV (BOM UTF-8, `;`, valores em pt-BR), filtra **Vencidas** na própria lista e permite **Duplicar** no detalhe para emitir nova fatura com os mesmos itens; use **Imprimir / PDF** para imprimir itens, parcelas e totais em A4.

Em **Recorrentes** (`/recorrentes`), cadastre modelos com itens e periodicidade (mensal, trimestral ou anual); a geração manual usa a data prevista (`expected_run`) para evitar fatura duplicada no mesmo período e avança a próxima execução respeitando o dia âncora do mês.

## Contrato do importador (v1)

Ações protegidas `upsert_client_v1`, `upsert_invoice_v1` e `upsert_payment_v1` (600/min, grupos `finance` ou `ops-admin`). Cada resposta traz `row_count`: **1** se o registro foi criado nesta chamada, **0** se já existia (reimport ou vínculo por `sales_account_id` / `tax_id`). `external_ref` é obrigatório e único por entidade.

Resolva ids com a exportação `external_refs_v1` (ou, dentro do billing, a query `external_refs`; `entity` = `client` | `invoice` | `payment`, `external_ref`, `id`).

Mapeamento Dolibarr → fatura (`dolibarr_status`, alternativa ao `status`):

| Dolibarr | Situação |
|----------|----------|
| 0 | `draft` |
| 1 | `issued` (pagamentos derivam `partial` / `paid`) |
| 2 | `paid` com `closed_at` (write-off parcial aceita `close_code` nas notas) |
| 3 | `void` |

## Agent / MCP

No automatic demo seed on install. `seed_sample` / `clear_sample` remain opt-in (ops-admin).

Agent deletes: `delete_client`, `delete_invoice` (draft/void, no payments). `clear_all_data` hard-wipes billing tables when `confirm=DELETE ALL` (ops-admin).

## Desenvolvimento

```bash
npm test --prefix apps/billing
npm run test:screenshots --prefix apps/billing   # writes to ~/screenshots/billing/, not to git
/tmp/flutics validate apps/billing
```