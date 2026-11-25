# Estoque (inventory)

App Flutics de estoque, compras e fornecedores (`toolchain: 2026.10`).

## Pós-instalação do Sales

Este pacote publica sem `imports:` de `app:sales` para permitir instalação standalone.
Colunas `sales_order_id` e `sales_order_line_id` já são `uuid` livres. Depois que o app **Sales** existir no workspace, adicione em `flutics.yaml`:

```yaml
imports:
  - app: sales
    tables: [orders, order_lines]
```

Revalide e publique de novo para amarrar reservas e progresso de linha ao CRM.

## Desenvolvimento local

```bash
npm ci
npm run typecheck
npm run test:inventory
```

Screenshots Playwright (mock do SDK + dados de exemplo):

```bash
npm run test:inventory:screenshots
```

Testes de triggers Postgres (requer `$HOME/.config/flutics/testpg.env`):

```bash
apps/inventory/tests/run_triggers_test.sh
```