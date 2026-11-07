package httpserver

import (
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
	"strings"
	"testing"
)

func TestPythonAuditUsesPinnedBrief(t *testing.T) {
	server := &Server{}
	trusted, err := server.trustedTaskContext(store.Subject{Slug: "python-001-hello"})
	if err != nil || !strings.Contains(trusted.Brief, "# First Signal") || trusted.Audit == "" {
		t.Fatalf("trusted Python audit context: %+v, %v", trusted, err)
	}
	if strings.Contains(trusted.Brief, "import pytest") {
		t.Fatal("test implementation leaked into brief")
	}
	if _, err := server.trustedTaskContext(store.Subject{Slug: "python-missing"}); err == nil {
		t.Fatal("unknown Python task received audit context")
	}
}
