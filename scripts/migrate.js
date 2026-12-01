"use strict";

var fs = require("node:fs");
var path = require("node:path");
var crypto = require("node:crypto");
var neon = require("../api/_neon");

function checksumSql(sql) {
  return crypto.createHash("sha256").update(String(sql || "").replace(/\r\n/g, "\n")).digest("hex");
}

function listMigrations(dir) {
  var target = dir || path.resolve(__dirname, "..", "db", "migrations");
  if (!fs.existsSync(target)) return [];
  return fs.readdirSync(target)
    .filter(function (f) { return /^\d+.*\.sql$/i.test(f); })
    .sort()
    .map(function (f) {
      var sql = fs.readFileSync(path.join(target, f), "utf8");
      return {
        version: f,
        path: path.join(target, f),
        sql: sql,
        checksum: checksumSql(sql)
      };
    });
}

function splitStatements(sql) {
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

async function acquireLock(conn, fetchFn, lockOwner) {
  await neon.queryNeon(
    "CREATE TABLE IF NOT EXISTS schema_migration_lock (id INT PRIMARY KEY, locked_by TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL)",
    [],
    { connectionString: conn, fetchFn: fetchFn }
  );
  var res = await neon.queryNeon(
    "INSERT INTO schema_migration_lock (id, locked_by, expires_at) VALUES (1, $1, NOW() + interval '5 minutes') " +
    "ON CONFLICT (id) DO UPDATE SET locked_by = EXCLUDED.locked_by, expires_at = EXCLUDED.expires_at " +
    "WHERE schema_migration_lock.expires_at < NOW() RETURNING id",
    [lockOwner],
    { connectionString: conn, fetchFn: fetchFn }
  );
  if (!res.rows || !res.rows.length) {
    throw new Error("Another migration process currently holds schema_migration_lock.");
  }
}

async function releaseLock(conn, fetchFn, lockOwner) {
  try {
    await neon.queryNeon(
      "DELETE FROM schema_migration_lock WHERE id = 1 AND locked_by = $1",
      [lockOwner],
      { connectionString: conn, fetchFn: fetchFn }
    );
  } catch (e) {
    // Best-effort release; lease expires automatically
  }
}

async function runMigrations(options) {
  var opts = options || {};
  var conn = opts.connectionString || process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || "";
  if (!conn) throw new Error("Set MIGRATION_DATABASE_URL or DATABASE_URL before running migrations.");

  await neon.queryNeon(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, checksum TEXT, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
    [],
    { connectionString: conn, fetchFn: opts.fetchFn }
  );
  await neon.queryNeon(
    "ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum TEXT",
    [],
    { connectionString: conn, fetchFn: opts.fetchFn }
  );

  var lockOwner = crypto.randomUUID();
  await acquireLock(conn, opts.fetchFn, lockOwner);

  try {
    var appliedRes = await neon.queryNeon("SELECT version, checksum FROM schema_migrations", [], { connectionString: conn, fetchFn: opts.fetchFn });
    var appliedMap = new Map();
    (appliedRes.rows || []).forEach(function (r) { appliedMap.set(r.version, r.checksum || null); });

    var migrations = listMigrations(opts.migrationsDir);
    var executed = [];
    for (var i = 0; i < migrations.length; i++) {
      var m = migrations[i];
      if (appliedMap.has(m.version)) {
        var recordedChecksum = appliedMap.get(m.version);
        if (recordedChecksum && recordedChecksum !== m.checksum) {
          throw new Error("Migration checksum mismatch for " + m.version + " (already applied file was modified).");
        }
        if (!recordedChecksum) {
          await neon.queryNeon(
            "UPDATE schema_migrations SET checksum = $2 WHERE version = $1 AND checksum IS NULL",
            [m.version, m.checksum],
            { connectionString: conn, fetchFn: opts.fetchFn }
          );
        }
        continue;
      }

      var statements = splitStatements(m.sql);
      for (var s = 0; s < statements.length; s++) {
        await neon.queryNeon(statements[s], [], { connectionString: conn, fetchFn: opts.fetchFn });
      }
      await neon.queryNeon(
        "INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)",
        [m.version, m.checksum],
        { connectionString: conn, fetchFn: opts.fetchFn }
      );
      executed.push(m.version);
    }
    return executed;
  } finally {
    await releaseLock(conn, opts.fetchFn, lockOwner);
  }
}

if (require.main === module) {
  runMigrations()
    .then(function (done) { console.log("Applied migrations:", done.length ? done.join(", ") : "none (up to date)"); })
    .catch(function (err) { console.error("Migration failed:", err.message); process.exit(1); });
}

module.exports = {
  checksumSql: checksumSql,
  listMigrations: listMigrations,
  splitStatements: splitStatements,
  runMigrations: runMigrations
};
