-- Migration 001: Initial Shubh Nimantran tables

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guest_wishes (
  id BIGSERIAL PRIMARY KEY,
  invite_slug TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guest_wishes_slug
  ON guest_wishes (invite_slug, created_at DESC);

CREATE TABLE IF NOT EXISTS guest_photos (
  id BIGSERIAL PRIMARY KEY,
  invite_slug TEXT NOT NULL,
  uploader_name TEXT,
  photo_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guest_photos_slug
  ON guest_photos (invite_slug, created_at DESC);
