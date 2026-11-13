package config

import (
	"fmt"
	"net/url"
	"os"
	"strings"
)

type Config struct {
	Environment           string
	Port                  string
	DatabaseURL           string
	NeonAuthURL           string
	AIProvider            string // "anthropic" | "openai" | "evomap"
	AnthropicAPIKey       string
	OpenAIAPIKey          string
	EvoMapAPIKey          string
	AIModel               string
	FrontendOrigin        string
	ExecutionServiceURL   string
	ExecutionServiceToken string
	MigrationsPath        string
	CurriculumRoot        string
}

func Load() (*Config, error) {
	cfg := &Config{
		Environment:           getEnv("APP_ENV", "development"),
		Port:                  getEnv("PORT", "8080"),
		DatabaseURL:           os.Getenv("DATABASE_URL"),
		NeonAuthURL:           strings.TrimRight(strings.TrimSpace(os.Getenv("NEON_AUTH_URL")), "/"),
		AIProvider:            getEnv("AI_PROVIDER", "anthropic"),
		AnthropicAPIKey:       os.Getenv("ANTHROPIC_API_KEY"),
		OpenAIAPIKey:          os.Getenv("OPENAI_API_KEY"),
		EvoMapAPIKey:          os.Getenv("EVOMAP_API_KEY"),
		AIModel:               os.Getenv("AI_MODEL"),
		FrontendOrigin:        getEnv("FRONTEND_ORIGIN", "http://localhost:5173"),
		ExecutionServiceURL:   os.Getenv("EXECUTION_SERVICE_URL"),
		ExecutionServiceToken: os.Getenv("EXECUTION_SERVICE_TOKEN"),
		MigrationsPath:        getEnv("MIGRATIONS_PATH", "migrations"),
		CurriculumRoot:        getEnv("CURRICULUM_ROOT", "../01"),
	}

	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.NeonAuthURL == "" {
		return nil, fmt.Errorf("NEON_AUTH_URL is required")
	}
	authURL, err := url.Parse(cfg.NeonAuthURL)
	if err != nil || authURL.Host == "" || (authURL.Scheme != "https" && authURL.Hostname() != "localhost") {
		return nil, fmt.Errorf("NEON_AUTH_URL must be a valid HTTPS URL (HTTP is allowed only for localhost)")
	}
	if cfg.ExecutionServiceURL != "" && len(cfg.ExecutionServiceToken) < 32 {
		return nil, fmt.Errorf("EXECUTION_SERVICE_TOKEN must contain at least 32 characters when EXECUTION_SERVICE_URL is set")
	}
	if cfg.Environment == "production" && cfg.ExecutionServiceURL == "" {
		return nil, fmt.Errorf("EXECUTION_SERVICE_URL is required in production")
	}
	switch cfg.AIProvider {
	case "anthropic":
		if cfg.AnthropicAPIKey == "" {
			return nil, fmt.Errorf("AI_PROVIDER=anthropic requires ANTHROPIC_API_KEY")
		}
	case "openai":
		if cfg.OpenAIAPIKey == "" {
			return nil, fmt.Errorf("AI_PROVIDER=openai requires OPENAI_API_KEY")
		}
	case "evomap":
		if cfg.EvoMapAPIKey == "" {
			return nil, fmt.Errorf("AI_PROVIDER=evomap requires EVOMAP_API_KEY")
		}
		if cfg.AIModel == "" || cfg.AIModel == "evomap-deepseek-v4-flash" || cfg.AIModel == "deepseek-v4-flash" {
			cfg.AIModel = "evomap-gpt-5.6-sol"
		}
	default:
		return nil, fmt.Errorf("AI_PROVIDER must be \"anthropic\", \"openai\", or \"evomap\", got %q", cfg.AIProvider)
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
