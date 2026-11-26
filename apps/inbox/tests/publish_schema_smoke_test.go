// Inbox schema publish smoke test for Flutics core.
// scripts/inbox_schema_migrate_test.sh copies this file into a github.com/flutics/flutics
// checkout as internal/core/flutics_apps_inbox_test.go before go test.
package core

import (
	"os"
	"testing"
)

func TestPublishFluticsAppsInboxSchema(t *testing.T) {
	path := os.Getenv("FLUTICS_APPS_INBOX_MANIFEST")
	if path == "" {
		t.Fatal("FLUTICS_APPS_INBOX_MANIFEST must point at apps/inbox/flutics.yaml")
	}
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	f := setup(t)
	if _, err := f.publish(t, f.wsA, f.owner, string(b)); err != nil {
		t.Fatal(err)
	}
	t.Log("inbox schema migrate: ok")
}