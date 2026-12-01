"use strict";

var neon = require("./_neon");
var buckets = new Map();

function getClientIp(req) {
  var h = (req && req.headers) || {};
  var vercelFwd = h["x-vercel-forwarded-for"] || h["cf-connecting-ip"] || h["x-real-ip"];
  if (typeof vercelFwd === "string" && vercelFwd.trim()) return vercelFwd.split(",")[0].trim();
  var fwd = h["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  return (req && req.socket && req.socket.remoteAddress) || "unknown";
}

function checkRateLimit(req, options) {
  var opts = options || {};
  var limit = opts.limit || 30;
  var windowMs = opts.windowMs || 60000;
  var key = (opts.prefix || "api") + ":" + getClientIp(req);
  var now = Date.now();

  var entry = buckets.get(key);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
  }
  entry.count += 1;
  buckets.set(key, entry);

  if (buckets.size > 500) {
    for (var pair of buckets.entries()) {
      if (now >= pair[1].resetAt) buckets.delete(pair[0]);
    }
  }

  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    count: entry.count
  };
}

async function checkPersistentRateLimit(req, options) {
  var opts = options || {};
  var limit = opts.limit || 30;
  var mem = checkRateLimit(req, opts);
  if (!mem.allowed) return mem;
  if (!process.env.DATABASE_URL || opts.skipDb) return mem;

  var windowSec = Math.max(1, Math.ceil((opts.windowMs || 60000) / 1000));
  var key = ((opts.prefix || "api") + ":" + getClientIp(req)).slice(0, 140);

  try {
    var res = await neon.queryNeon(
      "INSERT INTO rate_limits (bucket_key, count, reset_at) " +
      "VALUES ($1, 1, NOW() + ($2::text || ' seconds')::interval) " +
      "ON CONFLICT (bucket_key) DO UPDATE SET " +
      "count = CASE WHEN rate_limits.reset_at <= NOW() THEN 1 ELSE rate_limits.count + 1 END, " +
      "reset_at = CASE WHEN rate_limits.reset_at <= NOW() THEN NOW() + ($2::text || ' seconds')::interval ELSE rate_limits.reset_at END " +
      "RETURNING count, GREATEST(1, EXTRACT(EPOCH FROM (reset_at - NOW()))::int) AS retry_after",
      [key, String(windowSec)]
    );
    var row = res.rows && res.rows[0];
    if (!row) return mem;
    var count = Number(row.count) || 1;
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSec: Number(row.retry_after) || windowSec,
      degraded: false
    };
  } catch (err) {
    console.error("[rate-limit] persistent Neon lookup failed:", err && err.message ? err.message : err);
    if (opts.failClosed || process.env.RATE_LIMIT_FAIL_CLOSED === "1") {
      return {
        allowed: false,
        unavailable: true,
        degraded: true,
        remaining: 0,
        retryAfterSec: 30
      };
    }
    // Tightened emergency per-instance cap while DB limiter is degraded
    var emergencyLimit = Math.max(2, Math.floor(limit / 3));
    return {
      allowed: mem.count <= emergencyLimit,
      remaining: Math.max(0, emergencyLimit - mem.count),
      retryAfterSec: mem.retryAfterSec,
      degraded: true
    };
  }
}

function resetRateLimits() {
  buckets.clear();
}

module.exports = {
  getClientIp: getClientIp,
  checkRateLimit: checkRateLimit,
  checkPersistentRateLimit: checkPersistentRateLimit,
  resetRateLimits: resetRateLimits
};
