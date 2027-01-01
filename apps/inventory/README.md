# Estoque (inventory)

Localization: the UI follows the shell locale (`@flutics/sdk`), with English source copy and a Brazilian Portuguese catalog under `src/locales/`; manifest display labels live in `flutics.yaml` under `labels:`.

App Flutics de estoque, compras e fornecedores (`toolchain: 2026.10`). Ao concluir uma ordem de produção, o estoque reservado para a mesma linha do pedido conta como disponível. **Estoque**, listas de minutas e movimentações exportam CSV com BOM UTF-8, `;` e números em formato pt-BR para o Excel; no detalhe da minuta use **Imprimir** (`window.print()` com folha de estilo A4). Itens abaixo do mínimo têm **Repor estoque**, que abre **Movimentar** com entrada pré-selecionada.

Em **Minutas**, **Novo pedido** abre um pedido de compra manual para um fornecedor (ou a minuta já aberta dele); no rascunho, **Adicionar item** inclui linhas com quantidade e preço opcional.

Em **Inventário** (`/inventario`), sessões de **contagem de estoque** em rascunho geram linhas a partir do saldo atual; preencha quantidades contadas e **Finalizar e ajustar estoque** registra só as divergências. A tela **Contagem** (`/contagem`) continua disponível para ajuste rápido por local.

Em **Estoque**, o filtro **Estoque baixo** lista itens com saldo disponível + em pedido abaixo do mínimo (`min_qty` > 0). Selecione linhas e use **Gerar pedido de compra** para abrir ou reutilizar uma minuta em rascunho do fornecedor, com quantidades sugeridas editáveis (`stock_list` expõe `supplier_id` e `reorder_qty`).

## Pós-instalação do Sales

Este pacote publica sem `imports:` de `app:sales` para permitir instalação standalone.
Colunas `sales_order_id` e `sales_order_line_id` já são `uuid` livres. Depois que o app **Sales** existir no workspace, adicione em `flutics.yaml`:

```yaml
imports:
  - sales.products_v1
  - sales.bom_lines_v1
  - sales.order_requirements_v1
  - sales.order_lines_v1
```

Revalide e publique de novo para amarrar reservas e progresso de linha ao CRM.

## Desenvolvimento local

```bash
npm ci
npm run typecheck
npm run test:inventory
```

Screenshots Playwright (mock do SDK + dados de exemplo) em `~/screenshots/inventory/after/`
(`SHOT_SET=before` grava em `~/screenshots/inventory/before/`; nada disso vai para o git, anexe ao PR):

```bash
npm run test:inventory:screenshots
```

Testes de triggers Postgres (requer `$HOME/.config/flutics/testpg.env`):

```bash
apps/inventory/tests/run_triggers_test.sh
```

### E-mail de alertas

Alertas novos ou escalados enfileiram linhas em `stock_alert_email_outbox` quando `settings.alert_email_enabled` está ativo. A entrega usa o comando transacional `flush_stock_alert_emails` (`after_commit` → grupo `purchasing`). Após `post_movement` ou `reserve_for_order_v1`, chame `flush_stock_alert_emails` com `movement_id` ou `reservation_request_id` até não haver mais pendências (ou ignore 422).

## Agent / MCP


On an empty install the Move, Receiving, Count and Assembly screens ask for a first stock location (`save_location`, reservable warehouse) before any movement. Production and Shipping create their default board stages on publish when none exist.
Fresh installs start empty (`demo_mode` default false); the settings row `main` is created on install. Load demo stock with `seed_sample_data` (ops-admin).

- `save_item` / `save_items`: upsert by SKU; `kind` is optional on create (defaults to `finished_good`); `std_cost_minor` is integer cents.
- `save_lot`: upsert by `(item_id, lot_code)` (`warehouse` or `ops-admin`); send at least one of `expires_on`, `received_on`, `notes` (null clears); the code cannot have surrounding spaces. Enforced by `lots` RLS (insert/update: `warehouse`, `ops-admin`). Query `lots_list` lists active lots with balance and expiry flags.
- `post_movement` and `receive_draft_line` accept optional `lot_id`; a missing or mismatched lot is refused. A receipt linked to a purchase line from another item is also refused. `receive_draft_line` aceita `reason` (padrão “Recebimento de minuta”) e só recebe minutas `sent` ou `partially_received`. Minutas com recebimentos não podem ser canceladas (`PO_HAS_RECEIPTS`). Query `draft_receipts` lista o histórico por minuta; export `purchase_order_receiving_v1` agrega pedidos vs recebido para Billing (`receipts_v1` / `receipts_v2` inalterados).
- `import_items` / `import_items_v1` (v1 exportável para `app:import`): lote JSON (`import_id` novo por lote, `rows` 1–500, `mode` = `skip` | `update`); idempotente pelo `import_id`. Resultado via query `item_import_result` ou view exportada `item_imports_v1` (`imported`, `updated`, `skipped`, `errors: [{ row, message }]`). SKU duplicado no arquivo ou já cadastrado: em `skip` conta como ignorado; em `update` atualiza campos não vazios do cadastro.
- `upsert_location_v1` (600/min, grupos `warehouse` ou `ops-admin`, exportável para `app:import`): cria ou atualiza local por código (idempotente; nome opcional). Mapa `location_import_refs_v1`.
- `import_stock_balance_v1` (600/min, grupos `warehouse` ou `ops-admin`, exportável para `app:import`): saldo inicial por `external_ref` único; ajuste `adjustment` idempotente (repetir o mesmo `external_ref`/SKU/local/qty não duplica movimento). Mapa `stock_balance_import_refs_v1`. `location_code` vazio usa `settings.default_location_id`.
- `upsert_supplier_v1` (600/min, grupos `warehouse` ou `ops-admin`, exportável para `app:import`): fornecedor por `external_ref` (`row_count` 1/0). Mapa `supplier_external_refs_v1`; no app, query `supplier_external_ref`.

### Importar itens (CSV)

Na tela **Estoque**, **Importar CSV** aceita planilhas com BOM UTF-8 e separador `;` ou `,`. Colunas reconhecidas (aliases): SKU (`ref`, `ref.`, `sku`, `code`, `código`); nome (`label`, `libelle`, `nome`, `name`); unidade (`unidade`, `unit`, `uom`); categoria; custo (`preço unit. (liq.)`, `price`, `custo`, … — valores pt-BR `1.234,56` ou `1234.56`, gravados em centavos). Modelo: `sku;nome;unidade;categoria;custo`.
- `create_purchase_draft`: cria minuta em rascunho (`origin: manual`) para um fornecedor; reutiliza a minuta aberta do mesmo fornecedor e moeda na UI.
- `add_draft_line`: inclui item em minuta em rascunho (agent).
- Deletes (agent confirm): `delete_item`, `delete_supplier`, `delete_location`, `delete_purchase_draft`.
- `clear_all_data` (ops-admin, confirm text `DELETE ALL`): hard-wipes all tables in this app’s schema.
