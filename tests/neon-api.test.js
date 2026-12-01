"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

function mockRes() {
  return {
    statusCode: 0,
    headers: {},
    payload: null,
    ended: false,
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; },
    end() { this.ended = true; return this; }
  };
}

test("migrations list in order, lock, validate checksums, and execute idempotently", async () => {
  const { listMigrations, splitStatements, runMigrations } = require("../scripts/migrate");
  const list = listMigrations(path.resolve(__dirname, "..", "db", "migrations"));
  assert.ok(list.length >= 2);
  assert.equal(list[0].version, "001_initial.sql");
  assert.equal(list[1].version, "002_security_rsvp_ratelimits.sql");

  const stmts = splitStatements("-- comment; ignored\nCREATE TABLE a (id INT);\nINSERT INTO a VALUES ('x;y');\n");
  assert.equal(stmts.length, 2);
  assert.match(stmts[1], /'x;y'/);

  const appliedMap = new Map();
  let lockHeld = false;
  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (/INSERT INTO schema_migration_lock/i.test(body.query)) {
      if (lockHeld) return { ok: true, status: 200, json: async () => ({ rows: [] }) };
      lockHeld = true;
      return { ok: true, status: 200, json: async () => ({ rows: [{ id: 1 }] }) };
    }
    if (/DELETE FROM schema_migration_lock/i.test(body.query)) {
      lockHeld = false;
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    }
    if (/SELECT version, checksum FROM schema_migrations/i.test(body.query)) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          rows: Array.from(appliedMap.entries()).map(([version, checksum]) => ({ version, checksum }))
        })
      };
    }
    if (/INSERT INTO schema_migrations/i.test(body.query)) {
      appliedMap.set(body.params[0], body.params[1]);
    }
    return { ok: true, status: 200, json: async () => ({ rows: [] }) };
  };

  const firstRun = await runMigrations({
    connectionString: "postgres://user:pass@ep-demo.neon.tech/neondb",
    fetchFn: fakeFetch
  });
  assert.deepEqual(firstRun, ["001_initial.sql", "002_security_rsvp_ratelimits.sql"]);

  const secondRun = await runMigrations({
    connectionString: "postgres://user:pass@ep-demo.neon.tech/neondb",
    fetchFn: fakeFetch
  });
  assert.deepEqual(secondRun, []);

  // Verify checksum tamper detection
  appliedMap.set("001_initial.sql", "tampered-checksum");
  await assert.rejects(
    runMigrations({ connectionString: "postgres://user:pass@ep-demo.neon.tech/neondb", fetchFn: fakeFetch }),
    /checksum mismatch/i
  );

  // Verify lock contention fails cleanly
  lockHeld = true;
  await assert.rejects(
    runMigrations({ connectionString: "postgres://user:pass@ep-demo.neon.tech/neondb", fetchFn: fakeFetch }),
    /schema_migration_lock/i
  );
});

test("queryNeon retries transient 503 responses once and returns rows", async () => {
  const { queryNeon } = require("../api/_neon");
  let attempts = 0;
  const res = await queryNeon("SELECT 1", [], {
    connectionString: "postgres://user:pass@ep-demo.neon.tech/neondb",
    fetchFn: async () => {
      attempts += 1;
      if (attempts === 1) {
        return { ok: false, status: 503, json: async () => ({ message: "Waking compute" }) };
      }
      return { ok: true, status: 200, json: async () => ({ rows: [{ ok: 1 }] }) };
    }
  });
  assert.equal(attempts, 2);
  assert.deepEqual(res.rows, [{ ok: 1 }]);
});

test("_validate sanitizes invitation config and checks host tokens safely", () => {
  const { validateInviteConfig, hashToken, verifyToken, cleanSlug } = require("../api/_validate");
  assert.equal(cleanSlug("  Aarav & Ananya! 2027 "), "aarav-ananya-2027");
  assert.equal(cleanSlug("a"), "");

  const cleaned = validateInviteConfig({
    heading: "Vivah",
    _editTokenHash: "secret-should-strip",
    editToken: "raw-should-strip",
    music: "javascript:alert(1)",
    venue: { name: "Palace", mapLink: "data:text/html,<script>" },
    photos: { cover: "javascript:bad()", gallery: ["https://ok.example/a.jpg", "javascript:bad()"] },
    customDoodle: {
      title: "Lotus",
      motion: "float",
      svg: '<svg viewBox="0 0 24 24"><path d="M0 0"/><script>alert(1)</script></svg>'
    }
  });

  assert.equal("_editTokenHash" in cleaned, false);
  assert.equal("editToken" in cleaned, false);
  assert.equal(cleaned.music, "none");
  assert.equal("mapLink" in cleaned.venue, false);
  assert.equal(cleaned.photos.cover, "none");
  assert.deepEqual(cleaned.photos.gallery, ["https://ok.example/a.jpg"]);
  assert.doesNotMatch(cleaned.customDoodle.svg, /<script/i);

  const hash = hashToken("super-secret-token-value");
  assert.equal(verifyToken("super-secret-token-value", hash), true);
  assert.equal(verifyToken("wrong-secret-token-value", hash), false);
});

test("invitations, wishes, and rsvp handlers enforce auth, validation, parent checks, and upserts", async () => {
  const rl = require("../api/_rate-limit");
  rl.resetRateLimits();
  const prevDb = process.env.DATABASE_URL;
  const origFetch = global.fetch;
  process.env.DATABASE_URL = "postgres://u:p@db.example.neon.tech/neondb";

  const invStore = new Map();
  const wishesStore = [];
  const rsvpStore = [];
  let wishSeq = 1;

  global.fetch = async (_url, init) => {
    const { query, params } = JSON.parse(init.body);

    if (/INSERT INTO rate_limits/i.test(query)) {
      return { ok: true, status: 200, json: async () => ({ rows: [{ count: 1, retry_after: 60 }] }) };
    }
    if (/SELECT id, slug, title, config, updated_at FROM invitations/i.test(query)) {
      const row = invStore.get(params[0]);
      return { ok: true, status: 200, json: async () => ({ rows: (row && row.is_published !== false) ? [row] : [] }) };
    }
    if (/SELECT id FROM invitations WHERE slug = \$1/i.test(query)) {
      const row = invStore.get(params[0]);
      return { ok: true, status: 200, json: async () => ({ rows: row ? [{ id: row.id }] : [] }) };
    }
    if (/SELECT id, COALESCE\(edit_token_hash/i.test(query)) {
      const row = invStore.get(params[0]);
      return { ok: true, status: 200, json: async () => ({ rows: row ? [{ id: row.id, token_hash: row.edit_token_hash }] : [] }) };
    }
    if (/SELECT COALESCE\(edit_token_hash/i.test(query)) {
      const row = invStore.get(params[0]);
      return { ok: true, status: 200, json: async () => ({ rows: row ? [{ token_hash: row.edit_token_hash }] : [] }) };
    }
    if (/SELECT slug FROM invitations WHERE slug = \$1/i.test(query)) {
      const row = invStore.get(params[0]);
      return { ok: true, status: 200, json: async () => ({ rows: row ? [{ slug: row.slug }] : [] }) };
    }
    if (/INSERT INTO invitations/i.test(query)) {
      invStore.set(params[1], {
        id: params[0],
        slug: params[1],
        title: params[2],
        config: JSON.parse(params[3]),
        edit_token_hash: params[4],
        updated_at: new Date().toISOString()
      });
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    }
    if (/UPDATE invitations SET is_published = false/i.test(query)) {
      const row = invStore.get(params[0]);
      if (row) row.is_published = false;
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    }
    if (/UPDATE invitations/i.test(query)) {
      const row = invStore.get(params[0]);
      if (row) {
        row.title = params[1];
        row.config = JSON.parse(params[2]);
        row.edit_token_hash = params[3];
      }
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    }
    if (/INSERT INTO guest_wishes/i.test(query)) {
      const row = { id: wishSeq++, invite_slug: params[0], guest_name: params[1], message: params[2], created_at: new Date().toISOString() };
      wishesStore.push(row);
      return { ok: true, status: 200, json: async () => ({ rows: [{ id: row.id, created_at: row.created_at }] }) };
    }
    if (/SELECT id, guest_name, message, created_at FROM guest_wishes/i.test(query)) {
      return { ok: true, status: 200, json: async () => ({ rows: wishesStore.filter((w) => w.invite_slug === params[0]) }) };
    }
    if (/INSERT INTO rsvp_responses/i.test(query)) {
      const existingIdx = params[2] ? rsvpStore.findIndex((r) => r.invite_slug === params[0] && r.phone === params[2]) : -1;
      const entry = {
        id: existingIdx >= 0 ? rsvpStore[existingIdx].id : rsvpStore.length + 1,
        invite_slug: params[0],
        guest_name: params[1],
        phone: params[2] || "",
        attending: params[3],
        guest_count: params[4],
        events_attending: JSON.parse(params[5]),
        dietary_note: params[6],
        updated_at: new Date().toISOString()
      };
      if (existingIdx >= 0) {
        rsvpStore[existingIdx] = entry;
        return { ok: true, status: 200, json: async () => ({ rows: [{ id: entry.id, was_updated: true }] }) };
      }
      rsvpStore.push(entry);
      return { ok: true, status: 200, json: async () => ({ rows: [{ id: entry.id, was_updated: false }] }) };
    }
    if (/SELECT id, guest_name, phone, attending, guest_count/i.test(query)) {
      return { ok: true, status: 200, json: async () => ({ rows: rsvpStore.filter((r) => r.invite_slug === params[0]) }) };
    }
    return { ok: true, status: 200, json: async () => ({ rows: [] }) };
  };

  try {
    const invitationsHandler = require("../api/invitations");
    const wishesHandler = require("../api/wishes");
    const rsvpHandler = require("../api/rsvp");

    // 1. POST /api/invitations creates with generated UUID + editToken
    const createRes = mockRes();
    await invitationsHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.1" },
      body: { slug: "aarav-ananya-2027", config: { heading: "Shubh Vivah", rsvp: true } }
    }, createRes);
    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.payload.slug, "aarav-ananya-2027");
    assert.ok(createRes.payload.editToken.length >= 32);
    const hostToken = createRes.payload.editToken;

    // 2. Duplicate POST returns 409
    const dupRes = mockRes();
    await invitationsHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.1" },
      body: { slug: "aarav-ananya-2027", config: { heading: "Hijack Attempt" } }
    }, dupRes);
    assert.equal(dupRes.statusCode, 409);

    // 3. PUT with wrong token returns 403
    const badPut = mockRes();
    await invitationsHandler({
      method: "PUT",
      headers: { "x-forwarded-for": "10.0.0.1", "x-edit-token": "wrong-token-value-1234" },
      body: { slug: "aarav-ananya-2027", config: { heading: "Tampered" } }
    }, badPut);
    assert.equal(badPut.statusCode, 403);

    // 4. PUT with valid token updates row
    const okPut = mockRes();
    await invitationsHandler({
      method: "PUT",
      headers: { "x-forwarded-for": "10.0.0.1", "x-edit-token": hostToken },
      body: { slug: "aarav-ananya-2027", config: { heading: "Royal Vivah", rsvp: true } }
    }, okPut);
    assert.equal(okPut.statusCode, 200);

    // 5. GET never leaks token hash
    const getInv = mockRes();
    await invitationsHandler({ method: "GET", query: { slug: "aarav-ananya-2027" } }, getInv);
    assert.equal(getInv.statusCode, 200);
    assert.equal(getInv.payload.invitation.config.heading, "Royal Vivah");
    assert.equal("_editTokenHash" in getInv.payload.invitation.config, false);

    // 6. Wishes require slug on GET and valid parent on POST
    const badWishGet = mockRes();
    await wishesHandler({ method: "GET", query: {} }, badWishGet);
    assert.equal(badWishGet.statusCode, 400);

    const orphanWish = mockRes();
    await wishesHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.2" },
      body: { slug: "missing-invite", guestName: "Rohan", message: "Congrats" }
    }, orphanWish);
    assert.equal(orphanWish.statusCode, 404);

    const okWish = mockRes();
    await wishesHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.2" },
      body: { slug: "aarav-ananya-2027", guestName: "Rohan", message: "Warmest blessings!" }
    }, okWish);
    assert.equal(okWish.statusCode, 201);

    // 7. RSVP submit + phone upsert + host summary auth check
    const rsvpNew = mockRes();
    await rsvpHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.3" },
      body: {
        slug: "aarav-ananya-2027",
        guestName: "Priya Verma",
        phone: "+91 9876543210",
        attending: "yes",
        guestCount: 3,
        eventsAttending: ["Sangeet", "Shubh Vivah"],
        dietaryNote: "Jain meal for 1"
      }
    }, rsvpNew);
    assert.equal(rsvpNew.statusCode, 201);

    const rsvpUpsert = mockRes();
    await rsvpHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.3" },
      body: {
        slug: "aarav-ananya-2027",
        guestName: "Priya Verma",
        phone: "+91 9876543210",
        attending: "yes",
        guestCount: 4
      }
    }, rsvpUpsert);
    assert.equal(rsvpUpsert.statusCode, 200);
    assert.equal(rsvpUpsert.payload.updated, true);

    const rsvpNoAuth = mockRes();
    await rsvpHandler({ method: "GET", headers: {}, query: { slug: "aarav-ananya-2027" } }, rsvpNoAuth);
    assert.equal(rsvpNoAuth.statusCode, 403);

    const rsvpHostGet = mockRes();
    await rsvpHandler({
      method: "GET",
      headers: { "x-edit-token": hostToken },
      query: { slug: "aarav-ananya-2027" }
    }, rsvpHostGet);
    assert.equal(rsvpHostGet.statusCode, 200);
    assert.equal(rsvpHostGet.payload.summary.attendingGuests, 4);
    assert.equal(rsvpHostGet.payload.responses.length, 1);

    // 8. Showcase slug wish works cleanly without DB parent lookup
    const demoWish = mockRes();
    await wishesHandler({
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.4" },
      body: { slug: "vivek-tanya-2027", guestName: "Meera", message: "Lovely invite!" }
    }, demoWish);
    assert.equal(demoWish.statusCode, 201);

    // 9. Strict CORS blocks third-party *.vercel.app / *.onrender.com origins while allowing canonical origins
    for (const badOrigin of ["https://evil.example", "https://stranger-app.vercel.app", "https://other.onrender.com"]) {
      const deniedRes = mockRes();
      await rsvpHandler({
        method: "POST",
        headers: { origin: badOrigin, "x-forwarded-for": "10.0.0.5" },
        body: { slug: "aarav-ananya-2027", guestName: "Evil", attending: "yes" }
      }, deniedRes);
      assert.equal(deniedRes.statusCode, 403, `Expected 403 for ${badOrigin}`);
    }

    for (const okOrigin of [
      "https://shubh-nimantran-ashen.vercel.app",
      "https://shubh-nimantran-lxrf.onrender.com",
      "https://aakashsiwach.github.io"
    ]) {
      const trustedCorsRes = mockRes();
      await invitationsHandler({
        method: "OPTIONS",
        headers: { origin: okOrigin }
      }, trustedCorsRes);
      assert.equal(trustedCorsRes.statusCode, 200);
      assert.equal(trustedCorsRes.headers["access-control-allow-origin"], okOrigin);
    }

    // 10. Degraded rate-limit tightens emergency cap & supports fail-closed mode
    const savedFetch = global.fetch;
    const origErr = console.error;
    console.error = () => {};
    rl.resetRateLimits();
    try {
      global.fetch = async () => ({ ok: false, status: 500, json: async () => ({ message: "db down" }) });
      const rl1 = await rl.checkPersistentRateLimit({ headers: { "x-forwarded-for": "9.9.9.9" } }, { prefix: "deg", limit: 9, windowMs: 60000 });
      assert.equal(rl1.degraded, true);
      assert.equal(rl1.allowed, true);
      const rlStrict = await rl.checkPersistentRateLimit({ headers: { "x-forwarded-for": "9.9.9.8" } }, { prefix: "deg", limit: 9, failClosed: true });
      assert.equal(rlStrict.allowed, false);
      assert.equal(rlStrict.unavailable, true);
    } finally {
      global.fetch = savedFetch;
      console.error = origErr;
      rl.resetRateLimits();
    }

    // 10. DELETE /api/invitations requires valid Host Key and unpublishes slug
    const badDel = mockRes();
    await invitationsHandler({
      method: "DELETE",
      headers: { "x-edit-token": "wrong-token-123456" },
      query: { slug: "aarav-ananya-2027" }
    }, badDel);
    assert.equal(badDel.statusCode, 403);

    const okDel = mockRes();
    await invitationsHandler({
      method: "DELETE",
      headers: { "x-edit-token": hostToken },
      query: { slug: "aarav-ananya-2027" }
    }, okDel);
    assert.equal(okDel.statusCode, 200);

    const afterDelGet = mockRes();
    await invitationsHandler({ method: "GET", query: { slug: "aarav-ananya-2027" } }, afterDelGet);
    assert.equal(afterDelGet.statusCode, 404);

    // 11. Verify server.js registers /api/rsvp + builder short-slug pattern compiles under Unicode v-flag regex
    assert.match(readServer(), /\/api\/rsvp/);
    const builderSrc = require("node:fs").readFileSync(path.resolve(__dirname, "..", "assets", "js", "builder.js"), "utf8");
    const patMatch = builderSrc.match(/id="short-slug"[^>]*pattern="([^"]+)"/);
    assert.ok(patMatch, "short-slug input should have pattern attribute");
    const domPattern = JSON.parse('"' + patMatch[1] + '"');
    assert.doesNotThrow(() => new RegExp(domPattern, "v"));
    assert.match(builderSrc, /id="short-unpub"/);
  } finally {
    rl.resetRateLimits();
    global.fetch = origFetch;
    if (prevDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDb;
  }
});

function readServer() {
  return require("node:fs").readFileSync(path.resolve(__dirname, "..", "server.js"), "utf8");
}
