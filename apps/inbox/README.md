# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

**Status: skeleton (step 1).** Shell, navigation, routes and empty page frames. `flutics.yaml` has no tables, queries or actions yet. Row shapes for the next step are in `packages/ui/src/placeholders/inbox.ts`.

Routes: `/` (queue, thread and contact panes), `/conversas/:id`, `/respostas` (canned replies), `/canais`, `/ajustes`. On a phone, the queue and the conversation are separate screens, the reply box stays pinned to the bottom, and the contact opens as a bottom sheet.

## Screenshots

Skeleton shots are in `docs/screenshots/skeleton/`, named `{desktop|mobile}-{light|dark}-{conversas|conversa|respostas|canais|ajustes}.png`, plus `mobile-{light|dark}-contato.png`. Sizes are 1440×900 and 390×844.

```bash
npm run test:inbox:screenshots   # from the repo root
/tmp/flutics validate apps/inbox
```
