-- Least-privilege runtime role setup for Neon PostgreSQL.
-- Run as the Neon database owner AFTER applying db/migrations/*.sql.
-- Replace 'REPLACE_WITH_STRONG_PASSWORD' before executing.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shubh_runtime') THEN
    CREATE ROLE shubh_runtime LOGIN PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO shubh_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE invitations, guest_wishes, guest_photos, rsvp_responses, invite_analytics, rate_limits TO shubh_runtime;
GRANT SELECT ON TABLE schema_migrations TO shubh_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO shubh_runtime;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
