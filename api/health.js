"use strict";

const { applyCors, setHeaderSafe } = require("./_validate");

module.exports = function handler(req, res) {
  const originOk = applyCors(req, res, "GET, OPTIONS", "Content-Type");
  if (!originOk) {
    return res.status(403).json({ error: "Cross-origin request denied." });
  }
  if (req && req.method === "OPTIONS") {
    return typeof res.end === "function" ? res.status(200).end() : res.status(200).json({ ok: true });
  }
  setHeaderSafe(res, "Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    platform: "vercel",
    neonConfigured: Boolean(process.env.DATABASE_URL),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
};
