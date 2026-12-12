// Inbox publish smoke test for Flutics core (Sales first when inbox imports sales.*).
// scripts/inbox_schema_migrate_test.sh copies this into github.com/flutics/flutics
// as internal/core/flutics_apps_inbox_test.go before go test.
package core

import (
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/flutics/flutics/internal/manifest"
)

func publishInbox(t *testing.T) (*fixture, string) {
	t.Helper()
	inboxPath := os.Getenv("FLUTICS_APPS_INBOX_MANIFEST")
	if inboxPath == "" {
		t.Fatal("FLUTICS_APPS_INBOX_MANIFEST must point at apps/inbox/flutics.yaml")
	}
	inboxYAML, err := os.ReadFile(inboxPath)
	if err != nil {
		t.Fatal(err)
	}
	f := setup(t)
	if strings.Contains(string(inboxYAML), "\nimports:") {
		publishDep := func(envKey, label string) {
			path := os.Getenv(envKey)
			if path == "" {
				t.Fatalf("%s required when inbox manifest has imports", envKey)
			}
			yaml, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if _, err := f.publish(t, f.wsA, f.owner, string(yaml)); err != nil {
				t.Fatalf("publish %s: %v", label, err)
			}
			t.Logf("%s migrate: ok", label)
		}
		publishDep("FLUTICS_APPS_SALES_MANIFEST", "sales-stub")
	}
	pr, err := f.publish(t, f.wsA, f.owner, string(inboxYAML))
	if err != nil {
		t.Fatal("publish inbox:", err)
	}
	return f, pr.App.ID
}

func TestPublishFluticsAppsInboxSchema(t *testing.T) {
	publishInbox(t)
	t.Log("inbox schema migrate: ok")
}

func TestInboxMetaBroker(t *testing.T) {
	f, app := publishInbox(t)
	schema := manifest.QuoteIdent(appSchema(t, f, app))
	channelID := "00000000-0000-4000-8000-0000000000c1"
	if _, err := f.s.DB.Exec(ctx, fmt.Sprintf(
		`insert into %s.channels (id, kind, name, external_account_id, secret_name, status)
		 values ($1, 'instagram', 'Loja', '17841400000000001', 'meta_broker', 'active')`, schema), channelID); err != nil {
		t.Fatal("insert channel:", err)
	}
	g, err := f.s.CreateGroup(ctx, f.wsA.ID, "Sales", "", "local", nil)
	must(t, err)
	must(t, f.s.SetGroupMembers(ctx, f.wsA.ID, g.ID, []string{f.owner.ID}))

	mid := fmt.Sprintf("mid.%d", time.Now().UnixNano())
	event := map[string]any{
		"id": "17841400000000001", "time": 1,
		"messaging": []any{
			map[string]any{
				"sender":    map[string]any{"id": "17841455500000001"},
				"recipient": map[string]any{"id": "17841400000000001"},
				"timestamp": time.Now().UnixMilli(),
				"message":   map[string]any{"mid": mid, "text": "Oi, tudo bem?"},
			},
			map[string]any{
				"sender":    map[string]any{"id": "17841400000000001"},
				"recipient": map[string]any{"id": "17841455500000001"},
				"timestamp": time.Now().UnixMilli(),
				"message":   map[string]any{"mid": mid + ".echo", "text": "Resposta nossa", "is_echo": true},
			},
		},
	}
	args := map[string]any{"account_id": "17841400000000001", "delivery_id": "delivery-1", "event": event}
	var messages int64
	var conversationsBefore int64
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.conversations`, schema)).Scan(&conversationsBefore))
	if _, err := f.s.RunAction(ctx, app, "meta_event", args, HookIdentity(), nil); err != nil {
		t.Fatal("hook action:", err)
	}
	// Core only retries a failed delivery and the action itself is idempotent on the message id.
	for _, delivery := range []string{"delivery-1", "delivery-2"} {
		args["delivery_id"] = delivery
		if _, err := f.s.RunAction(ctx, app, "meta_event", args, HookIdentity(), nil); err != nil {
			t.Fatal("repeat hook action:", err)
		}
	}
	if _, err := f.s.RunAction(ctx, app, "meta_event", args, f.ident(t, f.owner, f.wsA), nil); err == nil {
		t.Fatal("an ordinary user could run the hook action")
	}
	var conversations int64
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.messages where source_key = $1`, schema), "meta:"+mid).Scan(&messages))
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.conversations`, schema)).Scan(&conversations))
	if messages != 1 || conversations != conversationsBefore+1 {
		t.Fatalf("inbound stored %d messages in %d conversations, want 1 new", messages, conversations)
	}
	var channel string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select c.channel_id::text from %s.conversations c
		join %s.participants p on p.id = c.participant_id where p.external_id = $1`, schema, schema), "17841455500000001").Scan(&channel))
	if channel != channelID {
		t.Fatalf("conversation routed to %s, want %s", channel, channelID)
	}

	var convID string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select c.id::text from %s.conversations c
		join %s.participants p on p.id = c.participant_id where p.external_id = $1`, schema, schema), "17841455500000001").Scan(&convID))
	reply := map[string]any{"conversation_id": convID, "body": "Tudo ótimo!", "client_ref": "00000000-0000-4000-8000-000000000001"}
	who := f.ident(t, f.owner, f.wsA)
	if _, err := f.s.RunAction(ctx, app, "send_reply", reply, who, nil); err != nil {
		t.Fatal("send_reply:", err)
	}
	if _, err := f.s.RunAction(ctx, app, "mark_reply_status", map[string]any{"client_ref": reply["client_ref"], "status": "sent"}, who, nil); err != nil {
		t.Fatal("mark sent:", err)
	}
	var status string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select delivery_status from %s.messages where client_ref = $1`, schema), reply["client_ref"]).Scan(&status))
	if status != "sent" {
		t.Fatalf("reply status %q, want sent", status)
	}

	failed := map[string]any{"conversation_id": convID, "body": "De novo", "client_ref": "00000000-0000-4000-8000-000000000002"}
	if _, err := f.s.RunAction(ctx, app, "send_reply", failed, who, nil); err != nil {
		t.Fatal("send_reply retry:", err)
	}
	if _, err := f.s.RunAction(ctx, app, "mark_reply_status", map[string]any{"client_ref": failed["client_ref"], "status": "failed", "error": "conta desconectada"}, who, nil); err != nil {
		t.Fatal("mark failed:", err)
	}
	if _, err := f.s.RunAction(ctx, app, "send_reply", failed, who, nil); err != nil {
		t.Fatalf("a failed reply must be retryable: %v", err)
	}
	var errText string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select delivery_status, coalesce(delivery_error, '') from %s.messages where client_ref = $1`, schema), failed["client_ref"]).Scan(&status, &errText))
	if status != "queued" || errText != "" {
		t.Fatalf("retry status %q error %q, want queued and no error", status, errText)
	}

	// Older callers approved a draft without a client_ref; the action still queues it.
	var draftID string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`insert into %s.messages (conversation_id, direction, source_key, body, sent_at, delivery_status)
		values ($1, 'outbound', 'draft:1', 'Rascunho', now(), 'draft') returning id::text`, schema), convID).Scan(&draftID))
	if _, err := f.s.RunAction(ctx, app, "approve_draft", map[string]any{"message_id": draftID, "body": "Rascunho aprovado"}, who, nil); err != nil {
		t.Fatalf("approve_draft without client_ref: %v", err)
	}
	var generated string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select client_ref::text from %s.messages where id = $1`, schema), draftID).Scan(&generated))
	if generated == "" {
		t.Fatal("approve_draft did not generate a client_ref")
	}

	if _, err := f.s.RunAction(ctx, app, "meta_event", map[string]any{
		"account_id": "999", "delivery_id": "delivery-3", "event": event,
	}, HookIdentity(), nil); err != nil {
		t.Fatalf("unknown account must be acknowledged: %v", err)
	}
}
