"use strict";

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
  return String(raw || "default").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 80) || "default";
}

module.exports = async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    res.status(503).json({
      error: "Neon DATABASE_URL is not configured yet. Wishes still work via WhatsApp."
    });
    return;
  }

  try {
    if (req.method === "GET") {
      var slug = cleanSlug(req.query && req.query.slug);
      var result = await neon.queryNeon(
        "SELECT id, invite_slug, guest_name, message, created_at FROM guest_wishes WHERE invite_slug = $1 ORDER BY created_at DESC LIMIT 50",
        [slug]
      );
      res.status(200).json({ wishes: result.rows || [] });
      return;
    }

    if (req.method === "POST") {
      var rl = rateLimit.checkRateLimit(req, { prefix: "wishes", limit: 15, windowMs: 60000 });
      if (!rl.allowed) {
        res.status(429).json({ error: "Too many wishes submitted. Please wait " + rl.retryAfterSec + "s." });
        return;
      }
      var body = parseBody(req);
      var postSlug = cleanSlug(body.inviteSlug || body.slug);
      var guestName = String(body.guestName || "").trim().slice(0, 80);
      var message = String(body.message || "").trim().slice(0, 400);
      if (!guestName || !message) {
        res.status(400).json({ error: "Both guestName and message are required." });
        return;
      }
      var inserted = await neon.queryNeon(
        "INSERT INTO guest_wishes (invite_slug, guest_name, message) VALUES ($1, $2, $3) " +
        "RETURNING id, invite_slug, guest_name, message, created_at",
        [postSlug, guestName, message]
      );
      res.status(201).json({ ok: true, wish: inserted.rows && inserted.rows[0] });
      return;
    }

    res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    console.error("[wishes-api] request failed:", err);
    res.status(500).json({ error: "Internal server error." });
  }
};
