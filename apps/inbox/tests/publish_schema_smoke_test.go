// Inbox publish smoke test for Flutics core (Sales first when inbox imports sales.*).
// scripts/inbox_schema_migrate_test.sh copies this into github.com/flutics/flutics
// as internal/core/flutics_apps_inbox_test.go before go test. It also holds the WhatsApp
// behaviour test, which runs the app's actions against that core.
package core

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/flutics/flutics/internal/events"
)

func TestPublishFluticsAppsInboxSchema(t *testing.T) {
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
	if _, err := f.publish(t, f.wsA, f.owner, string(inboxYAML)); err != nil {
		t.Fatal("publish inbox:", err)
	}
	t.Log("inbox schema migrate: ok")
}
func readManifest(t *testing.T, env string) string {
	t.Helper()
	b, err := os.ReadFile(os.Getenv(env))
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// Events from the hub become conversations and delivery states; replies leave
// through the hub only for the recipient the conversation really has.
func TestFluticsAppsInboxWhatsApp(t *testing.T) {
	f := setup(t)
	eventsOutbox(f)
	if _, err := f.publish(t, f.wsA, f.owner, readManifest(t, "FLUTICS_APPS_SALES_MANIFEST")); err != nil {
		t.Fatal(err)
	}
	pr, err := f.publish(t, f.wsA, f.owner, readManifest(t, "FLUTICS_APPS_INBOX_MANIFEST"))
	must(t, err)
	app := pr.App.ID

	// The groups the manifest's policies use.
	for _, g := range []string{"Sales", "Sales Manager"} {
		grp, err := f.s.CreateGroup(ctx, f.wsA.ID, g, "", "local", nil)
		must(t, err)
		must(t, f.s.SetGroupMembers(ctx, f.wsA.ID, grp.ID, []string{f.alice.ID, f.owner.ID}))
	}
	alice, owner := f.ident(t, f.alice, f.wsA), f.ident(t, f.owner, f.wsA)
	hook := HookIdentity()
	// Inside the 24 h window, so replies are allowed.
	base := time.Now().UTC().Truncate(time.Minute).Add(-2 * time.Hour)
	at := func(min int) string { return base.Add(time.Duration(min) * time.Minute).Format(time.RFC3339) }

	run := func(id *Identity, action string, args map[string]any) error {
		_, err := f.s.RunAction(ctx, app, action, args, id, nil)
		return err
	}
	rows := func(q string, args map[string]any) []map[string]any {
		t.Helper()
		r, err := f.s.RunQuery(ctx, app, q, args, owner)
		must(t, err)
		return r.Rows
	}
	event := func(a map[string]any) error {
		a["event_id"] = "e-" + t.Name() + a["type"].(string) + a["message_id"].(string) + a["at"].(string) + a["status"].(string)
		return run(hook, "meta_hub_event", a)
	}
	msg := func(id, at, text string) map[string]any {
		return map[string]any{"type": "message", "phone_number_id": "PN1", "contact_id": "U1", "phone": "5511999", "name": "Ana",
			"message_id": id, "at": at, "kind": "text", "text": text, "status": "", "ref": ""}
	}
	status := func(id, ref, st, code string) map[string]any {
		return map[string]any{"type": "status", "phone_number_id": "PN1", "message_id": id, "ref": ref, "status": st, "error_code": code, "at": at(60)}
	}

	must(t, run(owner, "save_channel", map[string]any{"id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "kind": "whatsapp", "name": "Loja", "external_account_id": "PN1", "secret_name": "unused"}))

	// An unknown number is refused, so the hub keeps retrying until the channel exists.
	other := msg("wamid.X", at(0), "oi")
	other["phone_number_id"] = "PN-unknown"
	if err := event(other); err == nil {
		t.Fatal("event for an unknown channel must be rejected")
	}

	must(t, event(msg("wamid.2", at(5), "segunda")))
	must(t, event(msg("wamid.2", at(5), "segunda"))) // duplicate delivery
	must(t, event(msg("wamid.1", at(0), "primeira"))) // arrives late
	vid := msg("wamid.3", at(6), "")
	vid["kind"] = "image"
	must(t, event(vid))

	conv := rows("conversations_queue", map[string]any{})
	if len(conv) != 1 {
		t.Fatalf("want one conversation, got %d", len(conv))
	}
	cid := conv[0]["id"].(string)
	list := rows("messages_list", map[string]any{"conversation_id": cid})
	if len(list) != 3 || list[0]["body"] != "primeira" || list[1]["body"] != "segunda" || !strings.Contains(list[2]["body"].(string), "image") {
		t.Fatalf("messages: %v", list)
	}
	detail := rows("conversation_detail", map[string]any{"conversation_id": cid})[0]
	if detail["recipient_id"] != "U1" || detail["channel_account_id"] != "PN1" || conv[0]["participant_name"] != "Ana" {
		t.Fatalf("detail: %v", detail)
	}
	if !strings.HasPrefix(detail["last_inbound_at"].(string), at(6)[:16]) {
		t.Fatalf("a late message must not move the clock back or the new one aside: %v", detail["last_inbound_at"])
	}

	// A reply for someone else's id, or another number, is refused; the right one is queued and handed to the hub.
	ref := "11111111-1111-4111-8111-111111111111"
	reply := func(to, num, r string) error {
		return run(alice, "send_reply", map[string]any{"conversation_id": cid, "body": "olá", "client_ref": r, "recipient_id": to, "channel_account_id": num})
	}
	if err := reply("U-other", "PN1", ref); err == nil {
		t.Fatal("reply to a recipient that is not in the conversation must be refused")
	}
	if err := reply("U1", "PN-other", ref); err == nil {
		t.Fatal("reply through a number that is not the channel's must be refused")
	}
	must(t, reply("U1", "PN1", ref))
	var hooked []events.EventWebhook
	n, err := f.s.Bus.Queue().(*events.Outbox).DispatchOnce(ctx, func(_ context.Context, d events.Delivery) error {
		if d.Event.Delivery != nil && d.Event.Delivery.Webhook != nil {
			hooked = append(hooked, *d.Event.Delivery.Webhook)
		}
		return nil
	})
	must(t, err)
	if n == 0 || len(hooked) != 1 {
		t.Fatalf("exactly the accepted reply must reach the hub: n=%d hooks=%d", n, len(hooked))
	}
	var body map[string]string
	must(t, json.Unmarshal(hooked[0].Body, &body))
	if body["ref"] != ref || body["to_id"] != "U1" || body["phone_number_id"] != "PN1" || body["text"] != "olá" ||
		hooked[0].Sign != "meta_hub_out" || !hooked[0].Optional || !strings.HasSuffix(hooked[0].URL, "/messages") {
		t.Fatalf("hub request: %+v %s", hooked[0], hooked[0].Body)
	}

	// Delivery states only move forward; a failure never overrides delivery.
	state := func() map[string]any {
		for _, m := range rows("messages_list", map[string]any{"conversation_id": cid}) {
			if m["direction"] == "outbound" {
				return m
			}
		}
		t.Fatal("no outbound message")
		return nil
	}
	for _, st := range []struct{ send, want string }{{"sent", "sent"}, {"read", "read"}, {"delivered", "read"}, {"failed", "read"}, {"sent", "read"}} {
		must(t, event(status("wamid.out", ref, st.send, "")))
		if got := state()["delivery_status"]; got != st.want {
			t.Fatalf("after %s: want %s, got %v", st.send, st.want, got)
		}
	}
	ref2 := "22222222-2222-4222-8222-222222222222"
	must(t, reply("U1", "PN1", ref2))
	must(t, event(status("wamid.out2", ref2, "failed", "131047")))
	for _, m := range rows("messages_list", map[string]any{"conversation_id": cid}) {
		if m["direction"] == "outbound" && m["delivery_status"] == "failed" && m["error_code"] != "131047" {
			t.Fatalf("failed send must keep the code: %v", m)
		}
	}
	must(t, event(status("wamid.none", "not-a-uuid", "sent", ""))) // not ours: ignored

	// The hub hook is dormant unless called as a hook, and nobody else can use it.
	if err := run(alice, "meta_hub_event", msg("wamid.9", at(0), "x")); err == nil {
		t.Fatal("a signed-in user must not be able to run the hub hook")
	}
}
