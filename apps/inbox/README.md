# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

**Status: step 3 in progress.** Schema tables and RLS live on branch `t3/inbox-schema` (PR #14). This manifest adds queries (`conversations_queue`, `conversation_detail`, `participant_detail`, `messages_list`, `channels_list`, `canned_replies_list`, `get_settings`, `meta_webhook_verify`), transactional idempotent actions (reply, note, assign, snooze, close, reconnect, canned replies, Sales link helpers), `conversations_v1` export, Sales imports (`contacts_v1`, `opportunities_v1`, `accounts_v1`, `create_contact_v1`, `create_opportunity_v1`), and a Meta webhook stub (`meta_webhook_intake` + settings fields; no Graph calls; no-op when disabled). Leave `meta_app_secret` empty for the SQL stub; setting it blocks intake until real HMAC exists. UI wiring is a later PR. Row shapes: `packages/ui/src/placeholders/inbox.ts`; fixtures: `tests/fixtures/sampleData.ts`.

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
