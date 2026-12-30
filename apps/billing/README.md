# Faturamento (billing)

Localization: the UI follows the shell locale (`@flutics/sdk`), with English source copy and a Brazilian Portuguese catalog under `src/locales/`; manifest display labels live in `flutics.yaml` under `labels:`.

App Flutics v1 para faturas, parcelas e recebíveis da demo **Lumina Bronze Iluminação**.

Integração opcional com **Vendas** (`sales.order_lines_v3`, `sales.accounts_v1`). O app funciona standalone com clientes locais.

A lista de faturas exporta CSV (BOM UTF-8, `;`, valores em pt-BR), filtra **Vencidas** na própria lista e permite **Duplicar** no detalhe para emitir nova fatura com os mesmos itens; use **Imprimir / PDF** para imprimir itens, parcelas e totais em A4. **Notas de crédito** (`/notas-credito` ou **Emitir nota de crédito** no detalhe da fatura) reduzem o saldo como um pagamento; a data de emissão é opcional (padrão hoje, sem datas futuras) e o total creditado não pode passar o valor da fatura. Nas notas de crédito, **Imprimir / PDF** abre a prévia do documento A4 em um modal.

**Fluxo de caixa** (`/caixa`, grupos `finance`, `viewer` ou `ops-admin`) mostra a **Previsão de caixa** por mês em horizontes de 30, 60 e 90 dias, comparando **Previsto** (parcelas e contas em aberto) com **Realizado** (pagamentos e contas pagas) em Entradas, Saídas, Saldo do período e Saldo acumulado. Logo abaixo, **Vencimentos (Aging)** agrupa contas a receber e a pagar em **A vencer**, **1–30**, **31–60**, **61–90** e **90+ dias**; clicar em uma faixa filtra o detalhamento por cliente ou fornecedor. Usa `cash_flow` e `cash_aging_items` (só BRL; saldos após pagamentos e notas de crédito, sem faturas anuladas/rascunhos nem contas canceladas/rejeitadas; limite de 5.000 itens, com aviso se atingido) e exporta resumo e itens em CSV.

Em **Recorrentes** (`/recorrentes`), há duas abas: **Faturas recorrentes** (`invoice_templates`) e **Contas a pagar recorrentes** (`bill_templates`). Ambas suportam periodicidade mensal, trimestral ou anual, situação ativa/pausada e data final opcional; ao retomar um modelo de conta, um `next_due_date` no passado permanece para a agenda gerar o backlog.

Faturas: a geração manual usa `expected_run`; faturas idempotentes por período via `client_ref` determinístico (`billing_template_period_client_ref`). Agenda `billing_recurring_invoices` (cron `0 6 * * *`, grupo `finance`) → `generate_due_invoice_templates` (até 12 períodos em atraso por modelo por execução). Ações: `save_invoice_template`, `set_invoice_template_status`, `generate_from_template`, `delete_invoice_template`.

Contas: geração idempotente com `source_key = 'tpl:' || template_id || ':' || next_due_date` e `on conflict (source_key) … do nothing` na tabela `bills`. Agenda `billing_recurring_bills` (cron `10 6 * * *`) → `generate_due_bill_templates`. Ações: `save_bill_template`, `set_bill_template_status`, `generate_bill_template`, `delete_bill_template`, query `bill_templates_list`. Quando a próxima data calculada passa da `end_date`, o modelo é pausado automaticamente.

O envio por e-mail no detalhe da fatura exige remetente configurado na célula; sem remetente ou com limite de taxa, a UI mostra mensagem em português e não registra falha de envio.

No detalhe da fatura, **Enviar lembrete** envia um e-mail de cobrança por parcela vencida (`send_overdue_reminder`), com intervalo mínimo de 24 h entre lembretes da mesma fatura.

**Contas a pagar** (`/pagar`) conferência 3 vias com **Estoque** via import `inventory.purchase_order_receiving_v1` e query `po_matching` (pedido, recebido e faturado por PO; contas `void` e moeda diferente ficam de fora do total faturado). Na nova conta, `save_bill` aceita `po_id` e `po_number` opcionais (só na criação); editar uma conta aberta preserva o vínculo. Regras de situação: tolerância de 1 centavo; **Conferido** quando faturado ≈ recebido; **Parcial** quando falta faturar; **Divergência** quando faturado passa do pedido ou do recebido. Um pedido já faturado com as parcelas combinadas (`client_ref` igual ao id do pedido) não aceita segunda fatura; repetir com o mesmo `client_ref` devolve a fatura existente, enquanto faturas manuais parciais seguem limitadas ao saldo das linhas.

**Conciliação bancária** (`/conciliacao`, grupo `finance` ou `ops-admin`) importa extratos CSV (`;` ou `,`, valores `R$ 1.234,56` ou `1234.56`, colunas Valor ou Crédito/Débito) e OFX no navegador e grava os lançamentos em `bank_transactions` (`import_bank_lines`, até 500 por chamada). A chave de deduplicação é `fitid|data|valor|descrição|n`, então reimportar o mesmo arquivo não duplica. `reconcile_bank_transaction` é atômica: entrada paga uma fatura pelo mesmo caminho de `record_payment` (saldo e situação da fatura respeitados, sem pagar a mais) e saída paga uma conta a pagar de valor idêntico por `pay_bill` (aprovação exigida acima do limite). Lançamentos sem título (tarifas, impostos, transferências) ficam em **Ignorados** e podem ser restaurados. Sugestões vêm de `bank_match_targets`: saldo exato primeiro, depois data de vencimento e nome da contraparte.

## Contrato do importador (v1)

Ações protegidas `upsert_client_v1`, `upsert_invoice_v1`, `upsert_payment_v1`, `upsert_credit_note_v1` e `upsert_bill_v1` (600/min, grupos `finance` ou `ops-admin`). Cada resposta traz `row_count`: **1** se o registro foi criado nesta chamada, **0** se já existia (reimport ou vínculo por `sales_account_id` / `tax_id`). `upsert_credit_note_v1` não usa mutação em `credit_notes` (RLS de update desligado): `row_count` fica **0** mesmo na primeira gravação; reimportações devolvem o mesmo id sem alterar dados (nota imutável). `external_ref` é obrigatório e único por entidade.

Resolva ids com a exportação `external_refs_v1` / `billing_external_refs_v1` (ou, dentro do billing, a query `external_refs`; `entity` = `client` | `invoice` | `payment` | `credit_note` | `bill`, `external_ref`, `id`). Contas a pagar importadas também publicam `bill_external_refs_v1` (`external_ref`, `id`).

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
