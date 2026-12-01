-- Migration 002: Ownership hardening, RSVP persistence, rate limits, and analytics

ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS edit_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS schema_version INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE guest_wishes
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

CREATE INDEX IF NOT EXISTS idx_guest_wishes_slug_status
  ON guest_wishes (invite_slug, status, created_at DESC);

ALTER TABLE guest_photos
  ADD COLUMN IF NOT EXISTS storage_key TEXT,
  ADD COLUMN IF NOT EXISTS mime_type TEXT,
  ADD COLUMN IF NOT EXISTS byte_size INT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

CREATE TABLE IF NOT EXISTS rsvp_responses (
  id BIGSERIAL PRIMARY KEY,
  invite_slug TEXT NOT NULL,
  guest_name TEXT NOT NULL CHECK (char_length(guest_name) BETWEEN 1 AND 80),
  phone TEXT,
  attending TEXT NOT NULL CHECK (attending IN ('yes', 'no', 'maybe')),
  guest_count INT NOT NULL DEFAULT 1 CHECK (guest_count BETWEEN 0 AND 25),
  events_attending JSONB NOT NULL DEFAULT '[]'::jsonb,
  dietary_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rsvp_slug
  ON rsvp_responses (invite_slug, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rsvp_slug_phone
  ON rsvp_responses (invite_slug, phone)
  WHERE phone IS NOT NULL AND phone <> '';

CREATE TABLE IF NOT EXISTS invite_analytics (
  invite_slug TEXT NOT NULL,
  event_type TEXT NOT NULL,
  bucket_date DATE NOT NULL DEFAULT CURRENT_DATE,
  count BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (invite_slug, event_type, bucket_date)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INT NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_reset
  ON rate_limits (reset_at);
