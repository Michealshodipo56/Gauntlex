package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/Michealshodipo56/gauntlex/backend/internal/executionworker"
	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
)

func main() {
	token := os.Getenv("EXECUTION_SERVICE_TOKEN")
	if len(token) < 32 {
		log.Fatal("EXECUTION_SERVICE_TOKEN must contain at least 32 characters")
	}
	port := env("PORT", "8090")
	concurrency, err := strconv.Atoi(env("MAX_CONCURRENT_EXECUTIONS", "2"))
	if err != nil || concurrency < 1 || concurrency > 16 {
		log.Fatal("MAX_CONCURRENT_EXECUTIONS must be between 1 and 16")
	}
	checkCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := sandbox.ValidateDockerRuntime(checkCtx); err != nil {
		log.Fatalf("sandbox startup check failed: %v", err)
	}
	server := &http.Server{Addr: ":" + port, Handler: executionworker.New(sandbox.NewDockerRunner(), token, concurrency).Handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	log.Printf("gauntlex execution worker listening on :%s (max concurrent: %d)", port, concurrency)
	log.Fatal(server.ListenAndServe())
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
