"use strict";

function resolveNeonSqlEndpoint(connectionString) {
  var raw = String(connectionString || "").trim();
  if (!raw) throw new Error("DATABASE_URL is not configured.");
  var parsed = new URL(raw);
  if (!parsed.hostname) throw new Error("Invalid DATABASE_URL hostname.");
  return "https://" + parsed.hostname + "/sql";
}

async function queryNeon(sql, params, options) {
  var opts = options || {};
  var conn = opts.connectionString || process.env.DATABASE_URL || "";
  var endpoint = resolveNeonSqlEndpoint(conn);
  var fetchFn = opts.fetchFn || fetch;

  var res = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": conn
    },
    body: JSON.stringify({
      query: sql,
      params: Array.isArray(params) ? params : []
    })
  });

  var data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    var msg = (data && (data.message || data.error)) || ("Neon SQL request failed (" + res.status + ").");
    throw new Error(msg);
  }
  return data || { rows: [] };
}

module.exports = {
  resolveNeonSqlEndpoint: resolveNeonSqlEndpoint,
  queryNeon: queryNeon
};
