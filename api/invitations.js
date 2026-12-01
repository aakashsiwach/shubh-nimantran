"use strict";

var crypto = require("node:crypto");
var neon = require("./_neon");
var rateLimit = require("./_rate-limit");

function parseBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return req.body;
}

function cleanSlug(raw) {
  return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function hashToken(tok) {
  return crypto.createHash("sha256").update(String(tok || "")).digest("hex");
}

module.exports = async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    res.status(503).json({
      error: "Neon DATABASE_URL is not configured yet. Add DATABASE_URL in Vercel Environment Variables and run db/schema.sql."
    });
    return;
  }

  try {
    if (req.method === "GET") {
      var slug = cleanSlug((req.query && req.query.slug) || "");
      if (!slug) { res.status(400).json({ error: "Missing ?slug= parameter." }); return; }
      var found = await neon.queryNeon(
        "SELECT id, slug, title, config, created_at, updated_at FROM invitations WHERE slug = $1 LIMIT 1",
        [slug]
      );
      var row = found.rows && found.rows[0];
      if (!row) { res.status(404).json({ error: "Invitation not found." }); return; }
      var safeCfg = Object.assign({}, row.config || {});
      delete safeCfg._editTokenHash;
      res.status(200).json({ invitation: Object.assign({}, row, { config: safeCfg }) });
      return;
    }

    if (req.method === "POST") {
      var rl = rateLimit.checkRateLimit(req, { prefix: "invitations", limit: 20, windowMs: 60000 });
      if (!rl.allowed) {
        res.status(429).json({ error: "Too many requests. Please wait " + rl.retryAfterSec + "s and try again." });
        return;
      }

      var body = parseBody(req);
      var postSlug = cleanSlug(body.slug || body.title);
      if (!postSlug || !body.config || typeof body.config !== "object" || Array.isArray(body.config)) {
        res.status(400).json({ error: "Provide valid slug and config object." });
        return;
      }
      var serializedSize = JSON.stringify(body.config).length;
      if (serializedSize > 120000) {
        res.status(413).json({ error: "Invitation payload is too large." });
        return;
      }

      var headerToken = req.headers && (req.headers["x-edit-token"] || req.headers["X-Edit-Token"]);
      var editToken = String(headerToken || body.editToken || "").trim();
      var existing = await neon.queryNeon(
        "SELECT slug, config->>'_editTokenHash' AS token_hash FROM invitations WHERE slug = $1 LIMIT 1",
        [postSlug]
      );
      var existingRow = existing.rows && existing.rows[0];
      if (existingRow) {
        var existingHash = existingRow.token_hash;
        if (!existingHash) {
          res.status(409).json({ error: "This short link slug already exists and is locked from public overwrite." });
          return;
        }
        if (!editToken || hashToken(editToken) !== existingHash) {
          res.status(403).json({ error: "This short link slug is already claimed. Pick another slug or use the original recovery key." });
          return;
        }
      }

      var cfgToStore = Object.assign({}, body.config);
      if (editToken) cfgToStore._editTokenHash = hashToken(editToken);
      else delete cfgToStore._editTokenHash;

      var id = String(body.id || postSlug).slice(0, 80);
      var title = String(body.title || postSlug).slice(0, 140);
      var saved = await neon.queryNeon(
        "INSERT INTO invitations (id, slug, title, config) VALUES ($1, $2, $3, $4::jsonb) " +
        "ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, config = EXCLUDED.config, updated_at = NOW() " +
        "RETURNING id, slug, title, updated_at",
        [id, postSlug, title, JSON.stringify(cfgToStore)]
      );
      res.status(200).json({ ok: true, invitation: (saved.rows && saved.rows[0]) || { id: id, slug: postSlug, title: title } });
      return;
    }

    res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    console.error("[invitations-api] request failed:", err);
    res.status(500).json({ error: "Internal server error." });
  }
};
