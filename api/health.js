"use strict";

module.exports = function handler(req, res) {
  res.status(200).json({
    ok: true,
    platform: "vercel",
    neonConfigured: Boolean(process.env.DATABASE_URL),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
};
