package main

import (
	"context"
	"log"
	"net/http"

	"github.com/clerk/clerk-sdk-go/v2"
	"github.com/joho/godotenv"

	"github.com/Michealshodipo56/gauntlex/backend/internal/ai"
	"github.com/Michealshodipo56/gauntlex/backend/internal/config"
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

	clerk.SetKey(cfg.ClerkSecretKey)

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

	aiClient, err := ai.New(cfg.AIProvider, cfg.AnthropicAPIKey, cfg.OpenAIAPIKey, cfg.EvoMapAPIKey, cfg.AIModel)
	if err != nil {
		log.Fatalf("ai client error: %v", err)
	}

	var runner sandbox.Runner = sandbox.NewDockerRunner()
	if cfg.ExecutionServiceURL != "" {
		runner = sandbox.NewRemoteRunner(cfg.ExecutionServiceURL, cfg.ExecutionServiceToken)
	}
	srv := httpserver.New(st, aiClient, runner, curriculum.NewResolver(cfg.CurriculumRoot), cfg.FrontendOrigin)

	log.Printf("gauntlex backend listening on :%s (ai provider: %s)", cfg.Port, cfg.AIProvider)
	if err := http.ListenAndServe(":"+cfg.Port, srv); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
