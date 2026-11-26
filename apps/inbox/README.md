# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

**Status: full UI on placeholder data (step 2).** No backend: `flutics.yaml` has no tables, queries or actions yet. Screens read these query ids, served only by the harness mock SDK: `conversations_queue`, `conversation_detail`, `participant_detail`, `messages_list`, `channels_list`, `canned_replies_list`, `get_settings`. Row shapes are in `packages/ui/src/placeholders/inbox.ts`; fixtures in `tests/fixtures/sampleData.ts`.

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
