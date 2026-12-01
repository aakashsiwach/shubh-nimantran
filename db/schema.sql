-- Shubh Nimantran — Canonical PostgreSQL Schema (Neon Serverless Postgres)
-- Versioned migrations live in db/migrations/ and are applied via:
--   npm run migrate

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     TEXT PRIMARY KEY,
  applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invitations (
  id              TEXT PRIMARY KEY,
  slug            TEXT UNIQUE NOT NULL,
  title           TEXT NOT NULL,
  config          JSONB NOT NULL,
  edit_token_hash TEXT,
  schema_version  INT NOT NULL DEFAULT 2,
  is_published    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guest_wishes (
  id          BIGSERIAL PRIMARY KEY,
  invite_slug TEXT NOT NULL,
  guest_name  TEXT NOT NULL,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'approved',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guest_photos (
  id            BIGSERIAL PRIMARY KEY,
  invite_slug   TEXT NOT NULL,
  uploader_name TEXT,
  photo_url     TEXT NOT NULL,
  storage_key   TEXT,
  mime_type     TEXT,
  byte_size     INT,
  status        TEXT NOT NULL DEFAULT 'approved',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rsvp_responses (
  id               BIGSERIAL PRIMARY KEY,
  invite_slug      TEXT NOT NULL,
  guest_name       TEXT NOT NULL CHECK (char_length(guest_name) BETWEEN 1 AND 80),
  phone            TEXT,
  attending        TEXT NOT NULL CHECK (attending IN ('yes', 'no', 'maybe')),
  guest_count      INT NOT NULL DEFAULT 1 CHECK (guest_count BETWEEN 0 AND 25),
  events_attending JSONB NOT NULL DEFAULT '[]'::jsonb,
  dietary_note     TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invite_analytics (
  invite_slug TEXT NOT NULL,
  event_type  TEXT NOT NULL,
  bucket_date DATE NOT NULL DEFAULT CURRENT_DATE,
  count       BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (invite_slug, event_type, bucket_date)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count      INT NOT NULL DEFAULT 1,
  reset_at   TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_wishes_slug ON guest_wishes (invite_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guest_wishes_slug_status ON guest_wishes (invite_slug, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guest_photos_slug ON guest_photos (invite_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rsvp_slug ON rsvp_responses (invite_slug, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rsvp_slug_phone ON rsvp_responses (invite_slug, phone) WHERE phone IS NOT NULL AND phone <> '';
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits (reset_at);
