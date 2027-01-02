package sandbox

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// RemoteRunner delegates execution to a separately isolated worker service.
// This is the production path for hosts such as Render that do not expose a
// Docker daemon to application containers.
type RemoteRunner struct {
	URL, Token string
	Client     *http.Client
}

func NewRemoteRunner(url, token string) *RemoteRunner {
	return &RemoteRunner{URL: strings.TrimRight(url, "/"), Token: token, Client: &http.Client{Timeout: 50 * time.Second}}
}

// ReadinessAuthorized keeps anonymous requests to the public API from waking
// an isolated worker. The existing server-to-server token is also required by
// the worker's own read-only readiness endpoint.
func (r *RemoteRunner) ReadinessAuthorized(header string) bool {
	supplied, ok := strings.CutPrefix(header, "Bearer ")
	return ok && r.Token != "" && subtle.ConstantTimeCompare([]byte(supplied), []byte(r.Token)) == 1
}

func (r *RemoteRunner) Ready(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, r.URL+"/ready", nil)
	if err != nil {
		return err
	}
	if r.Token != "" {
		req.Header.Set("Authorization", "Bearer "+r.Token)
	}
	response, err := r.Client.Do(req)
	if err != nil {
		return fmt.Errorf("execution worker readiness: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(response.Body, 4<<10))
		return fmt.Errorf("execution worker is not ready (%s): %s", response.Status, strings.TrimSpace(string(body)))
	}
	return nil
}

func (r *RemoteRunner) Run(ctx context.Context, input SubmitRequest) (*Result, error) {
	body, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.URL+"/execute", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	if r.Token != "" {
		req.Header.Set("Authorization", "Bearer "+r.Token)
	}
	response, err := r.Client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("execution worker: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(response.Body, 16<<10))
		var payload struct {
			Error string `json:"error"`
		}
		if json.Unmarshal(body, &payload) == nil && strings.TrimSpace(payload.Error) != "" {
			return nil, fmt.Errorf("execution worker returned %s: %s", response.Status, strings.TrimSpace(payload.Error))
		}
		return nil, fmt.Errorf("execution worker returned %s", response.Status)
	}
	var result Result
	if err = json.NewDecoder(response.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("decode execution result: %w", err)
	}
	return &result, nil
}

// PlaygroundTerminal uses the isolated worker with server-established identity.
// There is deliberately no corresponding host runner implementation.
func (r *RemoteRunner) PlaygroundTerminal(ctx context.Context, input any) (int, json.RawMessage, error) {
	return r.playgroundTerminal(ctx, "/playground-terminal", input)
}

// GuestPlaygroundTerminal uses a separate worker route. Existing workers
// without guest isolation and quota support fail closed rather than running it.
func (r *RemoteRunner) GuestPlaygroundTerminal(ctx context.Context, input any) (int, json.RawMessage, error) {
	return r.playgroundTerminal(ctx, "/playground-guest-terminal", input)
}

func (r *RemoteRunner) playgroundTerminal(ctx context.Context, path string, input any) (int, json.RawMessage, error) {
	body, err := json.Marshal(input)
	if err != nil {
		return 0, nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.URL+path, bytes.NewReader(body))
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+r.Token)
	response, err := r.Client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer response.Body.Close()
	result, err := io.ReadAll(io.LimitReader(response.Body, 190_000))
	if err != nil || !json.Valid(result) {
		return 0, nil, fmt.Errorf("invalid playground terminal worker response")
	}
	return response.StatusCode, result, nil
}
