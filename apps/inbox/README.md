# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

The UI runs on the live queries and actions. WhatsApp runs through the Flutics messaging hub: inbound messages and delivery states arrive at the signed `meta_hub_event` hook (secret `meta_hub_in`), and replies leave through an `after_commit` webhook to the hub (`meta_hub_connection`, `meta_hub_out`); add `hub.flutics.com` to the workspace webhook allowlist. All three secrets are optional; until they are set the integration is dormant and replies stay queued. Instagram and Facebook do not send or receive yet (replies are disabled there; the old `meta_*` settings columns are unused). Media is shown as a placeholder entry; templates are not supported, so the composer stays closed after the 24 h window. A reply the hub rejects (for example a paused connection) is retried by the platform for about 7.5 hours and stays "na fila de envio". Snoozed conversations are reopened by hand or by a new customer message. Row shapes: `packages/ui/src/placeholders/inbox.ts`.

Postgres 16 migration smoke (CI uses [.github/workflows/inbox-schema-migrate.yml](../../.github/workflows/inbox-schema-migrate.yml); locally set `FLUTICS_CORE` and `FLUTICS_TEST_PG_URL`):

```bash
bash scripts/inbox_schema_migrate_test.sh
```

Routes: `/` (queue, thread and contact panes), `/conversas/:id`, `/respostas` (canned replies), `/canais`, `/ajustes`. On a phone, the queue and the conversation are separate screens, the reply box stays pinned to the bottom, and the contact opens as a bottom sheet.

## Screenshots

- `docs/screenshots/placeholder/{populated,empty,loading,error}/`: step-2 approval set, `{desktop|mobile}-{light|dark}-{conversas|conversa|respostas|canais|ajustes}.png` plus `mobile-{light|dark}-contato.png` (contact sheet). Add `?state=empty|loading|error` to the harness URL to see a state; the clock is frozen at 26/11/2026 15:00 (São Paulo).
- `docs/screenshots/skeleton/`: the approved step-1 skeleton, kept as a record.

Widths are 1440 (desktop) and 390 (phone); full-page captures grow the viewport to the page height.

```bash
npm run test:inbox               # from the repo root
npm run test:inbox:screenshots
/tmp/flutics validate apps/inbox
```
