package httpserver

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/go-jose/go-jose/v4"
	"github.com/go-jose/go-jose/v4/jwt"
)

type contextKey string

const userIDContextKey contextKey = "userID"

type sessionTokenVerifier interface {
	Verify(context.Context, string) (string, error)
}

type neonJWTVerifier struct {
	authURL   string
	issuerURL string
	jwksURL   string
	client    *http.Client
	mu        sync.RWMutex
	keys      jose.JSONWebKeySet
	fetchedAt time.Time
}

type neonTokenClaims struct {
	Role string `json:"role"`
}

func newNeonJWTVerifier(authURL string) *neonJWTVerifier {
	authURL = strings.TrimRight(strings.TrimSpace(authURL), "/")
	issuerURL := authURL
	if parsed, err := url.Parse(authURL); err == nil && parsed.Scheme != "" && parsed.Host != "" {
		// Neon Auth's authenticated JWTs are issued by the Neon Auth host,
		// even though the API and JWKS live below the database /auth path.
		issuerURL = parsed.Scheme + "://" + parsed.Host
	}
	return &neonJWTVerifier{
		authURL:   authURL,
		issuerURL: issuerURL,
		jwksURL:   authURL + "/.well-known/jwks.json",
		client:    &http.Client{Timeout: 5 * time.Second},
	}
}

func (v *neonJWTVerifier) Verify(ctx context.Context, rawToken string) (string, error) {
	parsed, err := jwt.ParseSigned(rawToken, []jose.SignatureAlgorithm{jose.RS256, jose.ES256, jose.EdDSA})
	if err != nil || len(parsed.Headers) != 1 {
		return "", errors.New("malformed session token")
	}
	header := parsed.Headers[0]
	if header.KeyID == "" || !allowedNeonJWTAlgorithm(header.Algorithm) {
		return "", errors.New("unsupported session token")
	}

	key, err := v.keyForID(ctx, header.KeyID, false)
	if err != nil {
		// Refresh once so normal Neon signing-key rotation does not log users out.
		key, err = v.keyForID(ctx, header.KeyID, true)
	}
	if err != nil {
		return "", err
	}

	if key.Use != "" && key.Use != "sig" || key.Algorithm != "" && key.Algorithm != header.Algorithm {
		return "", errors.New("unsupported session signing key")
	}

	var claims jwt.Claims
	var neonClaims neonTokenClaims
	if err := parsed.Claims(key.Key, &claims, &neonClaims); err != nil {
		return "", errors.New("invalid session signature")
	}
	if claims.Expiry == nil {
		return "", errors.New("session token has no expiry")
	}
	if err := claims.ValidateWithLeeway(jwt.Expected{Issuer: v.issuerURL, Time: time.Now()}, 30*time.Second); err != nil {
		return "", errors.New("expired or invalid session token")
	}
	if strings.TrimSpace(claims.Subject) == "" {
		return "", errors.New("session token has no subject")
	}
	if claims.Subject == "anonymous" || neonClaims.Role == "anonymous" {
		return "", errors.New("anonymous token cannot access private API")
	}
	return claims.Subject, nil
}

func allowedNeonJWTAlgorithm(algorithm string) bool {
	switch algorithm {
	case string(jose.RS256), string(jose.ES256), string(jose.EdDSA):
		return true
	default:
		return false
	}
}

func (v *neonJWTVerifier) keyForID(ctx context.Context, keyID string, forceRefresh bool) (jose.JSONWebKey, error) {
	v.mu.RLock()
	if !forceRefresh && time.Since(v.fetchedAt) < 10*time.Minute {
		if keys := v.keys.Key(keyID); len(keys) == 1 {
			v.mu.RUnlock()
			return keys[0], nil
		}
	}
	v.mu.RUnlock()

	if err := v.refreshKeys(ctx); err != nil {
		return jose.JSONWebKey{}, err
	}
	v.mu.RLock()
	defer v.mu.RUnlock()
	keys := v.keys.Key(keyID)
	if len(keys) != 1 {
		return jose.JSONWebKey{}, errors.New("session signing key not found")
	}
	return keys[0], nil
}

func (v *neonJWTVerifier) refreshKeys(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.jwksURL, nil)
	if err != nil {
		return err
	}
	response, err := v.client.Do(req)
	if err != nil {
		return fmt.Errorf("load Neon Auth signing keys: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("load Neon Auth signing keys: status %d", response.StatusCode)
	}
	var keys jose.JSONWebKeySet
	if err := json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&keys); err != nil {
		return fmt.Errorf("decode Neon Auth signing keys: %w", err)
	}
	if len(keys.Keys) == 0 {
		return errors.New("Neon Auth returned no signing keys")
	}
	v.mu.Lock()
	v.keys = keys
	v.fetchedAt = time.Now()
	v.mu.Unlock()
	return nil
}

// requireAuth accepts only a signed Neon Auth JWT and stores its immutable
// subject as the owner ID used by every private database query.
func requireAuth(verifier sessionTokenVerifier) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			authHeader := r.Header.Get("Authorization")
			token, ok := strings.CutPrefix(authHeader, "Bearer ")
			if !ok || strings.TrimSpace(token) == "" {
				http.Error(w, "missing bearer token", http.StatusUnauthorized)
				return
			}
			if verifier == nil {
				http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
				return
			}
			userID, err := verifier.Verify(r.Context(), token)
			if err != nil {
				http.Error(w, "invalid session token", http.StatusUnauthorized)
				return
			}
			ctx := context.WithValue(r.Context(), userIDContextKey, userID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func userIDFromContext(ctx context.Context) (string, bool) {
	userID, ok := ctx.Value(userIDContextKey).(string)
	return userID, ok
}
