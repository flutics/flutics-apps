# Inbox

App Flutics v1 para conversas dos canais de atendimento e tarefas da equipe. Conversas podem virar oportunidades em Vendas (`sales.opportunities.inbox_conversation_id`).

**Status: esqueleto (etapa 1).** Shell, navegação, rotas e páginas vazias. Sem queries, ações ou tabelas no `flutics.yaml` ainda.

Rotas: `/` (conversas), `/conversas/:id`, `/tarefas`.

## Screenshots

Esqueleto aprovado em `docs/screenshots/skeleton/` (`{desktop|mobile}-{light|dark}-{conversas|conversa|tarefas}.png`, 1440×900 e 390×844).

```bash
npm run test:inbox:screenshots   # da raiz
/tmp/flutics validate apps/inbox
```
