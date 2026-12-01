const crypto = require("crypto");
const { queryNeon } = require("./_neon");
const {
  parseBody,
  cleanSlug,
  hashToken,
  verifyToken,
  validateInviteConfig,
  setHeaderSafe,
  applyCors
} = require("./_validate");
const { checkPersistentRateLimit } = require("./_rate-limit");

function sanitizePublicConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return {};
  const clone = { ...config };
  delete clone._editTokenHash;
  delete clone.editToken;
  return clone;
}

module.exports = async (req, res) => {
  const originOk = applyCors(req, res, "GET, POST, PUT, DELETE, OPTIONS", "Content-Type, X-Edit-Token");
  if (!originOk && req.method !== "GET") {
    return res.status(403).json({ error: "Cross-origin request denied." });
  }

  if (req.method === "OPTIONS") return res.status(200).end();

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      error: "Neon DATABASE_URL not configured in environment variables."
    });
  }

  try {
    if (req.method === "GET") {
      const slug = cleanSlug(req.query && req.query.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug query parameter required." });
      }
      const out = await queryNeon(
        "SELECT id, slug, title, config, updated_at FROM invitations WHERE slug = $1 AND is_published = true LIMIT 1",
        [slug]
      );
      if (!out.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }
      const row = out.rows[0];
      setHeaderSafe(res, "Cache-Control", "public, max-age=0, must-revalidate");
      return res.status(200).json({
        invitation: {
          ...row,
          config: sanitizePublicConfig(row.config)
        }
      });
    }

    if (req.method === "POST") {
      const rate = await checkPersistentRateLimit(req, {
        prefix: "inv-create",
        limit: 12,
        windowMs: 60_000
      });
      if (!rate.allowed) {
        setHeaderSafe(res, "Retry-After", String(rate.retryAfterSec));
        return res.status(rate.unavailable ? 503 : 429).json({
          error: rate.unavailable ? "Service temporarily unavailable." : "Too many save requests. Please wait a minute."
        });
      }

      const body = parseBody(req);
      const slug = cleanSlug(body.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug (at least 2 chars) is required." });
      }
      if (!body.config || typeof body.config !== "object" || Array.isArray(body.config)) {
        return res.status(400).json({ error: "config object is required." });
      }

      let safeConfig;
      try {
        safeConfig = validateInviteConfig(body.config);
      } catch (valErr) {
        return res.status(400).json({ error: valErr.message || "Invalid invitation config." });
      }

      const providedToken = String(body.editToken || req.headers["x-edit-token"] || "").trim();
      if (providedToken && providedToken.length < 16) {
        return res.status(400).json({ error: "editToken must be at least 16 characters if provided." });
      }
      const rawEditToken = providedToken || crypto.randomBytes(16).toString("hex");
      const tokenHash = hashToken(rawEditToken);

      const title = String(
        body.title ||
          body.coupleTitle ||
          safeConfig.heading ||
          (Array.isArray(safeConfig.names) && safeConfig.names.length ? safeConfig.names.join(" & ") : "") ||
          slug
      ).slice(0, 140);

      const existing = await queryNeon(
        "SELECT id FROM invitations WHERE slug = $1 LIMIT 1",
        [slug]
      );
      if (existing.rows.length) {
        return res.status(409).json({
          error: "This short link slug is already claimed. Choose another slug or use PUT with your Host Key to update it."
        });
      }

      const id = crypto.randomUUID();
      await queryNeon(
        "INSERT INTO invitations (id, slug, title, config, edit_token_hash, schema_version, is_published, updated_at) VALUES ($1, $2, $3, $4::jsonb, $5, 2, true, NOW())",
        [id, slug, title, JSON.stringify(safeConfig), tokenHash]
      );

      return res.status(201).json({
        ok: true,
        id,
        slug,
        editToken: rawEditToken,
        shortUrl: `/?slug=${encodeURIComponent(slug)}`
      });
    }

    if (req.method === "PUT") {
      const rate = await checkPersistentRateLimit(req, {
        prefix: "inv-update",
        limit: 20,
        windowMs: 60_000
      });
      if (!rate.allowed) {
        setHeaderSafe(res, "Retry-After", String(rate.retryAfterSec));
        return res.status(rate.unavailable ? 503 : 429).json({
          error: rate.unavailable ? "Service temporarily unavailable." : "Too many update requests. Please wait a minute."
        });
      }

      const body = parseBody(req);
      const slug = cleanSlug((req.query && req.query.slug) || body.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug (at least 2 chars) is required." });
      }
      if (!body.config || typeof body.config !== "object" || Array.isArray(body.config)) {
        return res.status(400).json({ error: "config object is required." });
      }

      const candidateToken = String(req.headers["x-edit-token"] || body.editToken || "").trim();
      if (!candidateToken) {
        return res.status(403).json({ error: "Host editToken is required to update this invitation." });
      }

      const existing = await queryNeon(
        "SELECT id, COALESCE(edit_token_hash, config->>'_editTokenHash') AS token_hash FROM invitations WHERE slug = $1 LIMIT 1",
        [slug]
      );
      if (!existing.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }

      const expectedHash = existing.rows[0].token_hash;
      if (!expectedHash) {
        return res.status(409).json({
          error: "This legacy slug has no host ownership token configured. Please claim a new slug."
        });
      }
      if (!verifyToken(candidateToken, expectedHash)) {
        return res.status(403).json({
          error: "Invalid editToken for this short link slug."
        });
      }

      let safeConfig;
      try {
        safeConfig = validateInviteConfig(body.config);
      } catch (valErr) {
        return res.status(400).json({ error: valErr.message || "Invalid invitation config." });
      }

      const title = String(
        body.title ||
          body.coupleTitle ||
          safeConfig.heading ||
          (Array.isArray(safeConfig.names) && safeConfig.names.length ? safeConfig.names.join(" & ") : "") ||
          slug
      ).slice(0, 140);

      await queryNeon(
        "UPDATE invitations SET title = $2, config = $3::jsonb, edit_token_hash = COALESCE(edit_token_hash, $4), updated_at = NOW() WHERE slug = $1",
        [slug, title, JSON.stringify(safeConfig), expectedHash]
      );

      setHeaderSafe(res, "Cache-Control", "no-store");
      return res.status(200).json({
        ok: true,
        slug,
        shortUrl: `/?slug=${encodeURIComponent(slug)}`
      });
    }

    if (req.method === "DELETE") {
      const body = parseBody(req);
      const slug = cleanSlug((req.query && req.query.slug) || body.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug is required." });
      }
      const candidateToken = String((req.headers && req.headers["x-edit-token"]) || body.editToken || "").trim();
      if (!candidateToken) {
        return res.status(403).json({ error: "Host X-Edit-Token is required to delete this invitation." });
      }
      const existing = await queryNeon(
        "SELECT id, COALESCE(edit_token_hash, config->>'_editTokenHash') AS token_hash FROM invitations WHERE slug = $1 LIMIT 1",
        [slug]
      );
      if (!existing.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }
      const expectedHash = existing.rows[0].token_hash;
      if (!expectedHash || !verifyToken(candidateToken, expectedHash)) {
        return res.status(403).json({ error: "Invalid editToken for this short link slug." });
      }
      await queryNeon(
        "UPDATE invitations SET is_published = false, updated_at = NOW() WHERE slug = $1",
        [slug]
      );
      setHeaderSafe(res, "Cache-Control", "no-store");
      return res.status(200).json({ ok: true, unpublished: slug });
    }

    return res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    console.error("[api/invitations]", err && err.message ? err.message : err);
    return res.status(500).json({ error: "Internal server error." });
  }
};
