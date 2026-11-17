package main

import (
	"context"
	"log"
	"net/http"

	"github.com/joho/godotenv"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
	"github.com/Michealshodipo56/gauntlex/backend/internal/config"
	"github.com/Michealshodipo56/gauntlex/backend/internal/courses"
	"github.com/Michealshodipo56/gauntlex/backend/internal/curriculum"
	"github.com/Michealshodipo56/gauntlex/backend/internal/httpserver"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/Michealshodipo56/gauntlex/backend/internal/store"
)

func main() {
	// Local dev convenience only — Render injects real env vars in prod, so
	// a missing .env there is expected and fine to ignore.
	_ = godotenv.Load()

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	ctx := context.Background()

	st, err := store.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database error: %v", err)
	}
	if err := st.EnsurePlatformStateSchema(ctx); err != nil {
		log.Fatalf("platform state schema error: %v", err)
	}
	if err := st.ApplyMigrations(ctx, cfg.MigrationsPath); err != nil {
		log.Fatalf("database migration error: %v", err)
	}
	pythonCatalog := make([]store.CourseUnitSeed, len(courses.PythonCatalog))
	for index, unit := range courses.PythonCatalog {
		pythonCatalog[index] = store.CourseUnitSeed{
			Slug: unit.Slug, SourceID: unit.SourceID, Title: unit.Title,
			ModuleNumber: unit.ModuleNumber, OrderIndex: unit.OrderIndex,
			SourceKind: unit.SourceKind, SourceURL: unit.SourceURL,
		}
	}
	if err := st.SyncCourseCatalog(ctx, "python", "python-authored-v1", pythonCatalog); err != nil {
		log.Fatalf("python catalog synchronization error: %v", err)
	}
	shellCatalog := make([]store.CourseUnitSeed, len(courses.ShellCatalog))
	for index, unit := range courses.ShellCatalog {
		shellCatalog[index] = store.CourseUnitSeed{
			Slug: unit.Slug, SourceID: unit.SourceID, Title: unit.Title,
			ModuleNumber: unit.ModuleNumber, OrderIndex: unit.OrderIndex,
			SourceKind: unit.SourceKind, SourceURL: unit.SourceURL,
			Gated: unit.Gated, GateReason: unit.GateReason,
		}
	}
	if err := st.SyncCourseCatalog(ctx, "shell", "shell-authored-v1", shellCatalog); err != nil {
		log.Fatalf("shell catalog synchronization error: %v", err)
	}
	resolver := curriculum.NewResolver(cfg.CurriculumRoot)
	releasedSubjects, err := st.SyncFormalTestAvailability(ctx, resolver.SupportsFormalTests)
	if err != nil {
		log.Fatalf("curriculum release synchronization error: %v", err)
	}
	if releasedSubjects == 0 {
		log.Fatal("curriculum release synchronization found no subjects with trusted formal tests")
	}

	aiClient, err := ai.New(cfg.AIProvider, cfg.AnthropicAPIKey, cfg.OpenAIAPIKey, cfg.EvoMapAPIKey, cfg.AIModel)
	if err != nil {
		log.Fatalf("ai client error: %v", err)
	}

	var runner sandbox.Runner = sandbox.NewDockerRunner()
	if cfg.ExecutionServiceURL != "" {
		runner = sandbox.NewRemoteRunner(cfg.ExecutionServiceURL, cfg.ExecutionServiceToken)
	}
	srv := httpserver.New(st, aiClient, runner, resolver, cfg.FrontendOrigin, cfg.NeonAuthURL)

	log.Printf("gauntlex backend listening on :%s (ai provider: %s, released subjects: %d)", cfg.Port, cfg.AIProvider, releasedSubjects)
	if err := http.ListenAndServe(":"+cfg.Port, srv); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
