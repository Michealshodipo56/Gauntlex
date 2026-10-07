package httpserver

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/go-jose/go-jose/v3"
	"github.com/go-jose/go-jose/v3/jwt"
)

func TestNeonJWTVerifierAcceptsTrustedToken(t *testing.T) {
	verifier, sign := testNeonVerifier(t)
	userID, err := verifier.Verify(context.Background(), sign(t, "user_123", ""))
	if err != nil {
		t.Fatalf("trusted token rejected: %v", err)
	}
	if userID != "user_123" {
		t.Fatalf("subject = %q, want user_123", userID)
	}
}

func TestNeonJWTVerifierRejectsWrongIssuerAndForgery(t *testing.T) {
	verifier, sign := testNeonVerifier(t)
	if _, err := verifier.Verify(context.Background(), sign(t, "user_123", "https://attacker.example")); err == nil {
		t.Fatal("accepted a token from the wrong issuer")
	}

	otherKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	forgedSigner, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: jose.JSONWebKey{Key: otherKey, KeyID: "trusted-key"}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	forged, err := jwt.Signed(forgedSigner).Claims(jwt.Claims{
		Issuer: verifier.issuerURL, Subject: "attacker", Expiry: jwt.NewNumericDate(time.Now().Add(time.Hour)),
	}).CompactSerialize()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := verifier.Verify(context.Background(), forged); err == nil {
		t.Fatal("accepted a token signed by an untrusted key")
	}
}

func TestNeonJWTVerifierRejectsAnonymousToken(t *testing.T) {
	verifier, sign := testNeonVerifier(t)
	if _, err := verifier.Verify(context.Background(), sign(t, "anonymous", "")); err == nil {
		t.Fatal("accepted an anonymous token for the private API")
	}
}

func testNeonVerifier(t *testing.T) (*neonJWTVerifier, func(*testing.T, string, string) string) {
	t.Helper()
	privateKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	publicKey := jose.JSONWebKey{Key: &privateKey.PublicKey, KeyID: "trusted-key", Algorithm: string(jose.RS256), Use: "sig"}
	var issuer string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/neondb/auth/.well-known/jwks.json" {
			http.NotFound(w, r)
			return
		}
		_ = json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{publicKey}})
	}))
	t.Cleanup(server.Close)
	issuer = server.URL
	verifier := newNeonJWTVerifier(issuer + "/neondb/auth")
	if verifier.issuerURL != issuer {
		t.Fatalf("issuer URL = %q, want %q", verifier.issuerURL, issuer)
	}

	sign := func(t *testing.T, subject, overrideIssuer string) string {
		t.Helper()
		tokenIssuer := issuer
		if overrideIssuer != "" {
			tokenIssuer = overrideIssuer
		}
		signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: jose.JSONWebKey{Key: privateKey, KeyID: publicKey.KeyID}}, nil)
		if err != nil {
			t.Fatal(err)
		}
		raw, err := jwt.Signed(signer).Claims(jwt.Claims{
			Issuer: tokenIssuer, Subject: subject,
			IssuedAt: jwt.NewNumericDate(time.Now().Add(-time.Minute)),
			Expiry:   jwt.NewNumericDate(time.Now().Add(time.Hour)),
		}).CompactSerialize()
		if err != nil {
			t.Fatal(err)
		}
		return raw
	}
	return verifier, sign
}
