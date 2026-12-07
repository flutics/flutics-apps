# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

The UI runs on the live queries and actions. Two things need the platform or an external service and are **not** done: outbound replies are only queued (nothing calls Meta's Graph API), and inbound messages arrive only through the `meta_webhook_intake` SQL stub (no Graph calls; no-op when disabled). Leave `meta_app_secret` empty for the stub; setting it blocks intake until real HMAC exists. Snoozed conversations are reopened by hand or by a new customer message. Row shapes: `packages/ui/src/placeholders/inbox.ts`.

Postgres 16 migration smoke (CI uses [.github/workflows/inbox-schema-migrate.yml](../../.github/workflows/inbox-schema-migrate.yml); locally set `FLUTICS_CORE` and `FLUTICS_TEST_PG_URL`):

```bash
bash scripts/inbox_schema_migrate_test.sh
```

Routes: `/` (queue, thread and contact panes), `/conversas/:id`, `/respostas` (canned replies), `/canais`, `/ajustes`. On a phone, the queue and the conversation are separate screens, the reply box stays pinned to the bottom, and the contact opens as a bottom sheet.

## Screenshots

- `~/screenshots/inbox/`: step-2 approval set, `{desktop|mobile}-{light|dark}-{conversas|conversa|respostas|canais|ajustes}.png` plus `mobile-{light|dark}-contato.png` (contact sheet). Add `?state=empty|loading|error` to the harness URL to see a state; the clock is frozen at 26/11/2026 15:00 (São Paulo).
- Screenshots are not committed. They are written to `~/screenshots/<app>/` (override with `SHOTS_DIR`); attach the ones a pull request needs to its description.

Widths are 1440 (desktop) and 390 (phone); full-page captures grow the viewport to the page height.

```bash
npm run test:inbox               # from the repo root
npm run test:inbox:screenshots
/tmp/flutics validate apps/inbox
```
