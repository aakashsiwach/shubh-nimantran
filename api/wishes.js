const { queryNeon } = require("./_neon");
const { parseBody, cleanSlug } = require("./_validate");
const { checkPersistentRateLimit } = require("./_rate-limit");

function setHeader(res, name, value) {
  if (typeof res.setHeader === "function") res.setHeader(name, value);
}

module.exports = async (req, res) => {
  setHeader(res, "Access-Control-Allow-Origin", "*");
  setHeader(res, "Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  setHeader(res, "Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      error: "Neon DATABASE_URL not configured.",
      localFallback: true
    });
  }

  try {
    if (req.method === "GET") {
      const slug = cleanSlug(req.query && req.query.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug query parameter required." });
      }
      const out = await queryNeon(
        "SELECT id, guest_name, message, created_at FROM guest_wishes WHERE invite_slug = $1 AND status = 'approved' ORDER BY created_at DESC LIMIT 80",
        [slug]
      );
      setHeader(res, "Cache-Control", "public, max-age=10, stale-while-revalidate=30");
      return res.status(200).json({ wishes: out.rows });
    }

    if (req.method === "POST") {
      const rate = await checkPersistentRateLimit(req, {
        prefix: "wishes",
        limit: 8,
        windowMs: 60_000
      });
      if (!rate.allowed) {
        setHeader(res, "Retry-After", String(rate.retryAfterSec));
        return res.status(429).json({ error: "Please wait a minute before posting another blessing." });
      }

      const body = parseBody(req);
      const slug = cleanSlug(body.slug || body.inviteSlug);
      const guestName = String(body.guestName || "").trim().slice(0, 60);
      const message = String(body.message || "").trim().slice(0, 320);

      if (!slug || !guestName || !message) {
        return res.status(400).json({ error: "slug, guestName, and message are required." });
      }

      const parent = await queryNeon(
        "SELECT slug FROM invitations WHERE slug = $1 AND is_published = true LIMIT 1",
        [slug]
      );
      if (!parent.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }

      const inserted = await queryNeon(
        "INSERT INTO guest_wishes (invite_slug, guest_name, message, status) VALUES ($1, $2, $3, 'approved') RETURNING id, created_at",
        [slug, guestName, message]
      );
      const row = (inserted.rows && inserted.rows[0]) || {};

      return res.status(201).json({
        ok: true,
        wish: {
          id: row.id || null,
          guest_name: guestName,
          message,
          created_at: row.created_at || new Date().toISOString()
        }
      });
    }

    return res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    console.error("[api/wishes]", err && err.message ? err.message : err);
    return res.status(500).json({ error: "Internal server error." });
  }
};
