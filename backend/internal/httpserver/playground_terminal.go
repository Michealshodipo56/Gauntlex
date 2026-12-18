package httpserver

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/Michealshodipo56/gauntlex/backend/internal/sandbox"
	"github.com/go-chi/chi/v5"
)

type playgroundTerminalClient interface {
	PlaygroundTerminal(context.Context, any) (int, json.RawMessage, error)
}

var playgroundSessionID = regexp.MustCompile(`^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$`)

func (s *Server) handlePlaygroundTerminal(w http.ResponseWriter, r *http.Request) {
	owner, ok := requestUserID(w, r)
	if !ok {
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	worker, ok := s.runner.(playgroundTerminalClient)
	if !ok {
		http.Error(w, "The playground requires the isolated execution worker.", http.StatusServiceUnavailable)
		return
	}
	forwardPlaygroundTerminal(w, r, owner, "gauntlex-playground:", worker.PlaygroundTerminal)
}

func forwardPlaygroundTerminal(w http.ResponseWriter, r *http.Request, owner, namespace string, operate func(context.Context, any) (int, json.RawMessage, error)) {
	identity := sha256.Sum256([]byte(namespace + owner))
	payload := map[string]any{"owner": hex.EncodeToString(identity[:])}
	id := chi.URLParam(r, "terminalID")
	if id != "" {
		if !playgroundSessionID.MatchString(id) {
			http.Error(w, "Terminal session not found.", http.StatusNotFound)
			return
		}
		payload["id"] = id
	}
	decode := func(limit int64, input any) bool {
		r.Body = http.MaxBytesReader(w, r.Body, limit)
		decoder := json.NewDecoder(r.Body)
		decoder.DisallowUnknownFields()
		return decoder.Decode(input) == nil && decoder.Decode(new(any)) == io.EOF
	}
	switch {
	case (id == "" && r.Method == http.MethodPost) || (id != "" && r.Method == http.MethodPut):
		input := struct {
			Files   map[string]string `json:"files"`
			Dirs    []string          `json:"dirs"`
			Cols    int               `json:"cols"`
			Rows    int               `json:"rows"`
			Command *string           `json:"command"`
		}{}
		if !decode(540_000, &input) || input.Files == nil || len(input.Files) > 64 || len(input.Dirs) > 100 ||
			input.Cols < 2 || input.Cols > 400 || input.Rows < 2 || input.Rows > 200 {
			http.Error(w, "Invalid playground workspace or terminal size.", http.StatusBadRequest)
			return
		}
		total := 0
		for path, data := range input.Files {
			if len(path) == 0 || len(path) > 120 || len(data) > sandbox.MaxFileBytes {
				http.Error(w, "Invalid workspace file.", http.StatusBadRequest)
				return
			}
			total += len(data)
		}
		if total > sandbox.MaxRequestBytes {
			http.Error(w, "The playground workspace is too large.", http.StatusBadRequest)
			return
		}
		if input.Dirs == nil {
			input.Dirs = []string{}
		}
		action := "open"
		if id != "" {
			if input.Command == nil {
				http.Error(w, "Provide a single terminal command under 2 KB.", http.StatusBadRequest)
				return
			}
			action = "restart"
		}
		if input.Command != nil {
			if strings.TrimSpace(*input.Command) == "" || len(*input.Command) > 2048 ||
				strings.ContainsAny(*input.Command, "\u2028\u2029") || strings.ContainsFunc(*input.Command, unicode.IsControl) {
				http.Error(w, "Provide a single terminal command under 2 KB.", http.StatusBadRequest)
				return
			}
			payload["command"] = *input.Command
		}
		payload["action"], payload["files"], payload["dirs"] = action, input.Files, input.Dirs
		payload["cols"], payload["rows"] = input.Cols, input.Rows
	case id != "" && r.Method == http.MethodGet:
		cursor := r.URL.Query().Get("cursor")
		var value uint64
		if cursor != "" {
			var err error
			value, err = strconv.ParseUint(cursor, 10, 32)
			if err != nil {
				http.Error(w, "Invalid terminal cursor.", http.StatusBadRequest)
				return
			}
		}
		payload["action"], payload["cursor"] = "read", value
		if wait := r.URL.Query().Get("waitMs"); wait != "" {
			ms, err := strconv.ParseUint(wait, 10, 16)
			if err != nil || ms > 1200 {
				http.Error(w, "Invalid terminal wait time.", http.StatusBadRequest)
				return
			}
			payload["waitMs"] = ms
		}
	case id != "" && r.Method == http.MethodPost:
		input := struct {
			Data string `json:"data"`
			Cols *int   `json:"cols"`
			Rows *int   `json:"rows"`
		}{}
		if !decode(25_000, &input) || len(input.Data) > 21_848 {
			http.Error(w, "Invalid terminal input.", http.StatusBadRequest)
			return
		}
		payload["action"], payload["data"] = "write", input.Data
		if input.Cols != nil || input.Rows != nil {
			payload["cols"], payload["rows"] = input.Cols, input.Rows
		}
	case id != "" && r.Method == http.MethodDelete:
		payload["action"] = "close"
	default:
		http.NotFound(w, r)
		return
	}

	deadline := 28 * time.Second
	if r.Method == http.MethodGet {
		deadline = 5 * time.Second
	}
	ctx, cancel := context.WithTimeout(r.Context(), deadline)
	defer cancel()
	status, body, err := operate(ctx, payload)
	if err != nil {
		http.Error(w, "The isolated terminal is unavailable. Try again shortly.", http.StatusServiceUnavailable)
		return
	}
	if status != http.StatusOK {
		var reply struct {
			Error string `json:"error"`
		}
		_ = json.Unmarshal(body, &reply)
		switch status {
		case 400, 404, 409, 410, 413, 429, 502:
		default:
			status, reply.Error = http.StatusServiceUnavailable, ""
		}
		if reply.Error == "" || len(reply.Error) > 240 {
			reply.Error = "The terminal could not complete this request."
		}
		http.Error(w, reply.Error, status)
		return
	}
	if r.Method == http.MethodDelete {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if id == "" {
		w.WriteHeader(http.StatusCreated)
	}
	_, _ = w.Write(body)
}
