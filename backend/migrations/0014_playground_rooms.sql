-- Invite-only editable Playground snapshots. Only token digests are persisted.
CREATE TABLE IF NOT EXISTS playground_rooms (
    token_digest bytea PRIMARY KEY CHECK (octet_length(token_digest) = 32),
    owner_user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    files jsonb NOT NULL CHECK (jsonb_typeof(files) = 'object'),
    dirs jsonb NOT NULL CHECK (jsonb_typeof(dirs) = 'array'),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
CREATE INDEX IF NOT EXISTS playground_rooms_expiration_idx ON playground_rooms(expires_at);
CREATE INDEX IF NOT EXISTS playground_rooms_owner_expiration_idx ON playground_rooms(owner_user_id, expires_at);
-- The API owns all access. In particular this is not a readable tenant table
-- through a public SQL principal/adapter, and there is no listing endpoint.
ALTER TABLE playground_rooms ENABLE ROW LEVEL SECURITY;
