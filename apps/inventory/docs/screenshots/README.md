# Screenshots

`before/` is the Inventory UI prior to the redesign; `after/` is the current UI. Both sets are
captured by `tests/screenshots.spec.ts` against the mock SDK harness (`SHOT_SET=before|after`).

File names: `<desktop|mobile>-<light|dark>-<screen>.png` (desktop 1440×900 full page, mobile 390×844).

| Screen | Name |
|--------|------|
| Estoque | `estoque` |
| Item | `item` |
| Alertas | `alertas` |
| Minutas (lista) | `minutas` |
| Minuta (detalhe) | `minuta-detail` |
| Fornecedores | `fornecedores` |
| Fornecedor (detalhe) | `fornecedor-detail` |
| Movimentar | `movimentar` |
| Montagem | `montagem` |
| Busca ⌘K | `busca` |

The `before/` set used the old, smaller harness fixtures; `after/` uses the richer fixtures in
`tests/fixtures/sampleData.ts`, so row counts differ between the two sets.
