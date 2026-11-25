# Mockup comparison (Inventory design polish)

Paired targets under `docs/design/mockups/` vs regenerated `apps/inventory/docs/screenshots/`.

| Mockup | Screenshot | Known intentional gaps |
|--------|------------|---------------------|
| `d-04-estoque.png` | `desktop-light-estoque.png` | Harness KPIs use alert/draft counts instead of mockup “reservado para pedidos” / “a receber (minutas)” money totals (no extra aggregates without schema change). |
| `d-05-alertas.png` | `desktop-light-alertas.png` | Timeline uses sample events only; severity pill styling aligned, row subtext dates not wired. |
| `m-03-estoque-baixo.png` | `mobile-light-estoque.png` | Mobile estoque route shows full list+cards; dedicated “Estoque baixo” tab strip is folded into filtros “Precisa de atenção”. |
| `d-06-minuta.png` | `desktop-light-minutas.png` | Motivo/Atende columns and observations block simplified in v1 data model. |
| `d-13-fornecedores.png` | `desktop-light-fornecedores.png` | List columns trimmed to seeded fields (no avatar squares, fewer columns). |
| `d-14-fornecedor.png` | `desktop-light-fornecedor-detail.png` | Detail layout is tabbed stack vs mockup split with contacts sidebar. |
| `d-16-busca.png` | `desktop-light-busca.png` | Global search is inventory-scoped (no cross-app counts); keyboard footer added. |

Dark mode follows light layout with `buildFluticsTheme('dark', 'inventory')`.

### Shared chrome (intentional)

| Topic | Notes |
|-------|--------|
| Primary color | Mockups use sales blue; Inventory ships teal `#0e7c66` per `flutics.yaml` and `FLUTICS_ACCENTS.inventory`. |
| Search placeholder | Inventory-scoped copy (“itens, fornecedores, minutas”), not cross-app mockup string. |
| Sidebar | “Operações” sublabel under app name; no suite app-launcher icon in v1 shell. |
| Harness only | Playwright harness wraps `ConfigProvider` + `buildFluticsTheme`; live host supplies theme. |
| Sample data bar | Visible in screenshot harness for demos; omitted from static mockups. |
| Novo item | UI affordance stub (toast) until create-item flow ships. |