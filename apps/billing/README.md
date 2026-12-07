# Faturamento (billing)

App Flutics v1 para faturas, parcelas e recebíveis da demo **Lumina Bronze Iluminação**.

Integração opcional com **Vendas** (`sales.order_lines_v2`, `sales.accounts_v1`). O app funciona standalone com clientes locais.

## Desenvolvimento

```bash
npm test --prefix apps/billing
npm run test:screenshots --prefix apps/billing   # writes to ~/screenshots/billing/, not to git
/tmp/flutics validate apps/billing
```