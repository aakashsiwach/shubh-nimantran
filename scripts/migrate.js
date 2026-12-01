"use strict";

var fs = require("node:fs");
var path = require("node:path");
var neon = require("../api/_neon");

function listMigrations(dir) {
  var target = dir || path.resolve(__dirname, "..", "db", "migrations");
  if (!fs.existsSync(target)) return [];
  return fs.readdirSync(target)
    .filter(function (f) { return /^\d+.*\.sql$/i.test(f); })
    .sort()
    .map(function (f) { return { version: f, path: path.join(target, f), sql: fs.readFileSync(path.join(target, f), "utf8") }; });
}

function splitStatements(sql) {
  // Strip SQL line comments (-- ...) and split top-level statements by semicolon outside single-quoted strings
  var cleaned = String(sql || "").replace(/^\s*--.*$/gm, "");
  var stmts = [];
  var cur = "";
  var inQuote = false;
  for (var i = 0; i < cleaned.length; i++) {
    var ch = cleaned[i];
    if (ch === "'" && cleaned[i - 1] !== "\\") inQuote = !inQuote;
    if (ch === ";" && !inQuote) {
      var trimmed = cur.trim();
      if (trimmed) stmts.push(trimmed);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

async function runMigrations(options) {
  var opts = options || {};
  var conn = opts.connectionString || process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || "";
  if (!conn) throw new Error("Set MIGRATION_DATABASE_URL or DATABASE_URL before running migrations.");

  await neon.queryNeon(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
    [],
    { connectionString: conn, fetchFn: opts.fetchFn }
  );

  var appliedRes = await neon.queryNeon("SELECT version FROM schema_migrations", [], { connectionString: conn, fetchFn: opts.fetchFn });
  var applied = new Set((appliedRes.rows || []).map(function (r) { return r.version; }));

  var migrations = listMigrations(opts.migrationsDir);
  var executed = [];
  for (var i = 0; i < migrations.length; i++) {
    var m = migrations[i];
    if (applied.has(m.version)) continue;
    var statements = splitStatements(m.sql);
    for (var s = 0; s < statements.length; s++) {
      await neon.queryNeon(statements[s], [], { connectionString: conn, fetchFn: opts.fetchFn });
    }
    await neon.queryNeon("INSERT INTO schema_migrations (version) VALUES ($1)", [m.version], { connectionString: conn, fetchFn: opts.fetchFn });
    executed.push(m.version);
  }
  return executed;
}

if (require.main === module) {
  runMigrations()
    .then(function (done) { console.log("Applied migrations:", done.length ? done.join(", ") : "none (up to date)"); })
    .catch(function (err) { console.error("Migration failed:", err.message); process.exit(1); });
}

module.exports = { listMigrations: listMigrations, splitStatements: splitStatements, runMigrations: runMigrations };
