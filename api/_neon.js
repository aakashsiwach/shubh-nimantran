"use strict";

function resolveNeonSqlEndpoint(connectionString) {
  var raw = String(connectionString || "").trim();
  if (!raw) throw new Error("DATABASE_URL is not configured.");
  var parsed = new URL(raw);
  if (!parsed.hostname) throw new Error("Invalid DATABASE_URL hostname.");
  return "https://" + parsed.hostname + "/sql";
}

function isTransientStatus(status) {
  return status === 502 || status === 503 || status === 504;
}

async function queryNeon(sql, params, options) {
  var opts = options || {};
  var conn = opts.connectionString || process.env.DATABASE_URL || "";
  var endpoint = resolveNeonSqlEndpoint(conn);
  var fetchFn = opts.fetchFn || fetch;
  var timeoutMs = opts.timeoutMs || 8000;
  var maxAttempts = opts.retries != null ? opts.retries + 1 : 2;
  var payloadBody = JSON.stringify({
    query: sql,
    params: Array.isArray(params) ? params : []
  });

  var lastErr = null;
  for (var attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      var fetchInit = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Neon-Connection-String": conn
        },
        body: payloadBody
      };
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
        fetchInit.signal = AbortSignal.timeout(timeoutMs);
      }

      var res = await fetchFn(endpoint, fetchInit);
      var data = null;
      try { data = await res.json(); } catch (e) { data = null; }

      if (!res.ok) {
        if (isTransientStatus(res.status) && attempt < maxAttempts) {
          await new Promise(function (r) { setTimeout(r, 250); });
          continue;
        }
        var msg = (data && (data.message || data.error)) || ("Neon SQL request failed (" + res.status + ").");
        throw new Error(msg);
      }
      return data || { rows: [] };
    } catch (err) {
      lastErr = err;
      var transientNet = err && (err.name === "AbortError" || err.name === "TimeoutError" || /fetch failed|ECONNRESET|ETIMEDOUT/i.test(err.message || ""));
      if (transientNet && attempt < maxAttempts) {
        await new Promise(function (r) { setTimeout(r, 250); });
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr || new Error("Neon SQL request failed.");
}

module.exports = {
  resolveNeonSqlEndpoint: resolveNeonSqlEndpoint,
  queryNeon: queryNeon
};
