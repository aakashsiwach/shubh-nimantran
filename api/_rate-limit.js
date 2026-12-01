"use strict";

var buckets = new Map();

function getClientIp(req) {
  var fwd = req && req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"]);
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

  // Opportunistic cleanup so memory stays bounded in warm serverless/Node processes
  if (buckets.size > 500) {
    for (var pair of buckets.entries()) {
      if (now >= pair[1].resetAt) buckets.delete(pair[0]);
    }
  }

  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
  };
}

function resetRateLimits() {
  buckets.clear();
}

module.exports = {
  checkRateLimit: checkRateLimit,
  resetRateLimits: resetRateLimits
};
