const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function filesUnder(dir) {
  const absolute = path.join(root, dir);
  return fs.readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(relative) : [relative];
  });
}

test("all project JavaScript files parse", () => {
  const files = ["config.js", "server.js", ...filesUnder("assets/js"), ...filesUnder("examples"), ...filesUnder("api")];
  for (const file of files) {
    const result = spawnSync(process.execPath, ["--check", path.join(root, file)], { encoding: "utf8" });
    assert.equal(result.status, 0, `${file} failed syntax check:\n${result.stderr}`);
  }
});

test("classic invitation config loads and contains no removed RSVP option", () => {
  const context = { window: {} };
  vm.runInNewContext(read("config.js"), context, { filename: "config.js" });
  assert.ok(context.window.INVITE);
  assert.equal(context.window.INVITE.type, "wedding");
  assert.equal(Object.hasOwn(context.window.INVITE, "rsvp"), false);
});

test("published links point to this repository", () => {
  const readme = read("README.md");
  const gallery = read("assets/js/gallery.js");
  assert.match(readme, /https:\/\/aakashsiwach\.github\.io\/shubh-nimantran\//);
  assert.match(gallery, /https:\/\/github\.com\/aakashsiwach\/shubh-nimantran/);
  assert.doesNotMatch(readme + gallery, /aakashsiwach\/(?:shubh-invite|shubh-invitation)/);
});

test("builder and documentation do not advertise removed WhatsApp RSVP functionality", () => {
  assert.doesNotMatch(read("config.js"), /WhatsApp RSVP|rsvp\.whatsapp/i, "config.js contains stale RSVP references");
  for (const file of ["assets/js/builder.js", "assets/js/app.js"]) {
    assert.doesNotMatch(read(file), /WhatsApp RSVP|rsvp\.whatsapp/i, `${file} contains stale WhatsApp RSVP references`);
  }
  assert.doesNotMatch(read("README.md"), /RSVP on WhatsApp|RSVP form|rsvp\.whatsapp|countdown, venue, RSVP/i);
});

test("shared invitation payloads round-trip Unicode through base64url", () => {
  const payload = { names: ["आरव", "Ananya"], heading: "शुभ विवाह", venue: { name: "दिल्ली" } };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  assert.deepEqual(decoded, payload);
});

test("expanded template catalogue contains 112 valid occasion presets", () => {
  const context = { window: {} };
  vm.runInNewContext(read("assets/js/template-catalog.js"), context, { filename: "template-catalog.js" });
  const catalogue = context.window.SHUBH_TEMPLATES;
  assert.ok(catalogue.length >= 112);
  assert.equal(new Set(catalogue.map((item) => item.id)).size, 112);
  for (const item of catalogue) {
    assert.ok(item.name && item.category && item.config);
    assert.ok(["wedding", "engagement", "anniversary", "birthday", "babyshower", "housewarming", "puja", "party"].includes(item.type));
    assert.ok(item.config.palette && Array.isArray(item.config.effects) && Array.isArray(item.config.decor));
  }
  for (const motif of ["krishna", "radha", "shiv", "ram-sita", "lakshmi", "saraswati"]) {
    assert.ok(catalogue.some((item) => item.config.motif === motif), `Missing devotional motif: ${motif}`);
  }
  const categories = new Set(catalogue.map((item) => item.category));
  for (const category of ["wedding", "engagement", "anniversary", "birthday", "baby", "house", "puja", "festival", "party"]) {
    assert.ok(categories.has(category), `Missing template category: ${category}`);
  }
});

test("both website and video creation entry points are published", () => {
  assert.match(read("index.html"), /href="builder.html"/);
  assert.match(read("index.html"), /href="video.html"/);
  assert.match(read("invite.html"), /template-catalog\.js/);
  assert.match(read("builder.html"), /template-catalog\.js/);
  assert.match(read("video.html"), /assets\/js\/video\.js/);
});

test("share codec compresses invitation payloads and reads legacy links", async () => {
  const context = {
    window: {},
    Blob,
    Response,
    TextEncoder,
    TextDecoder,
    CompressionStream,
    DecompressionStream,
    Uint8Array,
    btoa: (value) => Buffer.from(value, "binary").toString("base64"),
    atob: (value) => Buffer.from(value, "base64").toString("binary")
  };
  vm.runInNewContext(read("assets/js/share-codec.js"), context, { filename: "share-codec.js" });
  const payload = {
    heading: "शुभ विवाह",
    names: ["Aarav", "Ananya"],
    events: Array.from({ length: 8 }, (_, i) => ({ title: "Wedding celebration " + i, venue: "The Royal Palace, Jaipur", note: "Join us with your family and blessings." }))
  };
  const encoded = await context.window.SHUBH_LINK_CODEC.encode(payload);
  const decoded = await context.window.SHUBH_LINK_CODEC.decode(encoded);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)), payload);
  assert.equal(encoded[0], "z");
  const legacy = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const oldDecoded = await context.window.SHUBH_LINK_CODEC.decode(legacy);
  assert.deepEqual(JSON.parse(JSON.stringify(oldDecoded)), payload);
  assert.ok(encoded.length < legacy.length * 0.8, "compressed payload should be materially shorter");
});

test("builder, invitation viewer and grouped viewer load the shared codec", () => {
  assert.match(read("builder.html"), /assets\/js\/share-codec\.js/);
  assert.match(read("invite.html"), /assets\/js\/share-codec\.js/);
  assert.match(read("group.html"), /assets\/js\/share-codec\.js/);
  assert.match(read("assets/js/builder.js"), /SHUBH_LINK_CODEC\.encode/);
  assert.match(read("assets/js/app.js"), /SHUBH_LINK_CODEC\.decode/);
  assert.match(read("assets/js/group.js"), /SHUBH_LINK_CODEC\.decode/);
});

test("every template and type emblem exists in INVITE_ICONS", () => {
  const context = { window: {} };
  vm.runInNewContext(read("assets/js/icons.js"), context, { filename: "icons.js" });
  vm.runInNewContext(read("assets/js/themes.js"), context, { filename: "themes.js" });
  vm.runInNewContext(read("assets/js/template-catalog.js"), context, { filename: "template-catalog.js" });
  const icon = context.window.INVITE_ICONS;
  for (const [typeName, typeDef] of Object.entries(context.window.INVITE_TYPES)) {
    assert.ok(typeDef.emblem === "om" || icon.has(typeDef.emblem), `Missing icon for type ${typeName}: ${typeDef.emblem}`);
  }
  for (const tpl of context.window.SHUBH_TEMPLATES) {
    assert.ok(tpl.config.emblem === "om" || icon.has(tpl.config.emblem), `Missing icon for template ${tpl.id}: ${tpl.config.emblem}`);
  }
});

test("all I18N keys referenced in app.js exist in English and Hindi dictionaries", () => {
  const appSrc = read("assets/js/app.js");
  const enMatch = /en:\s*\{([\s\S]*?)\n\s*\},/.exec(appSrc);
  const hiMatch = /hi:\s*\{([\s\S]*?)\n\s*\}\s*\};/.exec(appSrc);
  assert.ok(enMatch && hiMatch, "I18N dictionaries not found");
  const keys = new Set([...appSrc.matchAll(/\bT\("([^"]+)"\)/g)].map((m) => m[1]));
  assert.ok(keys.size > 0);
  for (const k of keys) {
    const keyRe = new RegExp(`\\b${k}\\s*:`);
    assert.match(enMatch[1], keyRe, `Missing I18N.en key: ${k}`);
    assert.match(hiMatch[1], keyRe, `Missing I18N.hi key: ${k}`);
  }
});

test("examples contain no stale RSVP properties", () => {
  for (const file of filesUnder("examples")) {
    assert.doesNotMatch(read(file), /RSVP|rsvp/i, `${file} contains stale RSVP reference`);
  }
});

test("builder lock, template update, hashchange preview, and video wrap guards are present", () => {
  const builderSrc = read("assets/js/builder.js");
  const appSrc = read("assets/js/app.js");
  assert.match(builderSrc, /if\s*\(!state\.user\s*\|\|\s*!state\.unlocked\)\s*return renderLogin\(\)/);
  assert.match(builderSrc, /openTemplateChooser\(card\.sub,\s*card\)/);
  assert.match(appSrc, /addEventListener\("hashchange"/);
  assert.match(appSrc, /qNow\.has\("template"\)/);
  assert.match(appSrc, /location\.href\.replace\(\/\[\?#\]\.\*\$\/,\s*""\)/);

  const drawn = [];
  const mockCtx = {
    measureText: (s) => ({ width: s.length * 10 }),
    fillText: (line) => drawn.push(line),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillRect: () => {}, beginPath: () => {}, roundRect: () => {}, stroke: () => {},
    save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {},
    ellipse: () => {}, fill: () => {}, moveTo: () => {}, lineTo: () => {}
  };
  const noopEl = () => ({
    value: "x", addEventListener: () => {}, appendChild: () => {},
    getContext: () => mockCtx, width: 720, height: 1280
  });
  const vCtx = {
    window: {},
    document: { getElementById: noopEl, createElement: noopEl },
    location: { search: "" },
    URLSearchParams,
    performance: { now: () => 0 },
    requestAnimationFrame: () => 0
  };
  const videoSrc = read("assets/js/video.js").replace(
    /\}\)\(\);\s*$/,
    "window.__testWrap = wrap; })();"
  );
  vm.runInNewContext(videoSrc, vCtx, { filename: "video.js" });
  vCtx.window.__testWrap("one two three four five six seven eight nine ten", 0, 0, 50, 20, 2);
  assert.equal(drawn.length, 2);
});

test("builder loads Gemini assistant and calls v1/interactions with structured output", async () => {
  assert.match(read("builder.html"), /assets\/js\/gemini-assistant\.js/);
  assert.match(read("assets/js/builder.js"), /openGeminiAssistant/);

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
  }

  const sessionStorage = createMemoryStorage();
  const localStorage = createMemoryStorage();
  const context = {
    window: { sessionStorage, localStorage },
    URLSearchParams
  };
  vm.runInNewContext(read("assets/js/gemini-assistant.js"), context, { filename: "gemini-assistant.js" });
  const gemini = context.window.SHUBH_GEMINI;
  assert.ok(gemini);

  const clone = (v) => JSON.parse(JSON.stringify(v));

  gemini.setStoredKey("test-key-session", false);
  assert.deepEqual(clone(gemini.getStoredKey()), { key: "test-key-session", remembered: false });
  assert.equal(localStorage.getItem("shubh.gemini.key.v1"), null);

  gemini.setStoredKey("test-key-local", true);
  assert.deepEqual(clone(gemini.getStoredKey()), { key: "test-key-local", remembered: true });
  assert.equal(sessionStorage.getItem("shubh.gemini.key.v1"), null);

  gemini.clearStoredKey();
  assert.deepEqual(clone(gemini.getStoredKey()), { key: "", remembered: false });

  await assert.rejects(() => gemini.generateInvitationCopy({ apiKey: "" }), /API key/i);

  let capturedUrl = "";
  let capturedInit = null;
  const sampleDraft = {
    topLine: "॥ श्री गणेशाय नमः ॥",
    heroLabel: "Together with their families",
    heading: "Shubh Vivah",
    shloka: "मंगलम भगवान विष्णु",
    invitationMessage: "We joyfully invite you to celebrate with us.",
    invitationAfter: "Dinner to follow",
    footer: "Your blessings are our greatest gift",
    compliments: "Sharma & Mehta Families",
    recommendedGate: "royal-gate",
    recommendedEffects: "rosePetals",
    recommendedMotif: "krishna",
    recommendedDoodles: "floating-lotus"
  };

  const result = await gemini.generateInvitationCopy({
    apiKey: "AIzaFakeKey123",
    mode: "draft",
    language: "English",
    tone: "Warm & Elegant",
    occasionLabel: "Shaadi / Wedding",
    card: {
      sub: "shaadi",
      data: {
        parties: [{ role: "Groom", name: "Aarav" }, { role: "Bride", name: "Ananya" }],
        place: "Jaipur"
      }
    },
    fetchFn: async (url, init) => {
      capturedUrl = url;
      capturedInit = init;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "v1_test",
          model: "gemini-4-hydrogen",
          status: "completed",
          steps: [
            { type: "thought", signature: "sig" },
            { type: "model_output", content: [{ type: "text", text: JSON.stringify(sampleDraft) }] }
          ]
        })
      };
    }
  });

  assert.equal(capturedUrl, "https://generativelanguage.googleapis.com/v1/interactions");
  assert.equal(capturedInit.method, "POST");
  assert.equal(capturedInit.headers["x-goog-api-key"], "AIzaFakeKey123");
  const reqBody = JSON.parse(capturedInit.body);
  assert.equal(reqBody.model, "gemini-4-hydrogen");
  assert.equal(reqBody.store, false);
  assert.equal(reqBody.response_format.type, "text");
  assert.equal(reqBody.response_format.mime_type, "application/json");
  assert.deepEqual(clone(result.draft), sampleDraft);
});

test("wedding-invite page includes all 8 sections, empty artwork frames, petals, and Google Calendar link", () => {
  const html = read("wedding-invite.html");
  const css = read("assets/css/wedding-invite.css");
  assert.match(html, /Cinzel\+Decorative/);
  assert.match(html, /Cormorant\+Garamond/);
  assert.match(css, /#fbf5e6/i);
  assert.match(css, /aspect-ratio:\s*9\s*\/\s*16/);
  assert.match(css, /\.card-frame[\s\S]*min-width:\s*0/);
  for (const id of ["sec-ganesh", "sec-scroll", "sec-blessings", "sec-families", "sec-celebrations", "sec-shoot", "sec-rsvp", "sec-wishes", "sec-album", "sec-venue"]) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing section ${id}`);
  }
  assert.match(html, /Send Your Wishes/);
  assert.match(html, /Share Your Photos/);
  assert.match(html, /album-progress-bar/);
  assert.match(html, /EMPTY ART FRAME/);
  assert.match(html, /Open in Google Maps/);

  const context = { window: {} };
  vm.runInNewContext(read("assets/js/wedding-invite.js"), context, { filename: "wedding-invite.js" });
  const mod = context.window.SHUBH_WEDDING_INVITE;
  assert.ok(mod && mod.INVITE_DATA);
  assert.deepEqual(Array.from(mod.INVITE_DATA.events.map((e) => e.name)), ["Mehndi", "Sangeet", "Haldi", "Shubh Vivah"]);
  assert.deepEqual(
    Array.from(mod.INVITE_DATA.events.map((e) => e.themeLabel)),
    ["Shades of green", "Jewel tones", "Yellow and white", "Royal pastels"]
  );
  assert.match(read("assets/js/wedding-invite.js"), /class="event-slide"[\s\S]*dress-code-note/);
  const calUrl = mod.buildGoogleCalendarUrl(mod.INVITE_DATA);
  assert.match(calUrl, /calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
  assert.match(calUrl, /20270221T133000Z/);
  assert.match(calUrl, /Rambagh%20Palace/);
  const mapsUrl = mod.buildGoogleMapsUrl(mod.INVITE_DATA);
  assert.equal(mapsUrl, "https://www.google.com/maps/search/?api=1&query=Rambagh%20Palace%2C%20Jaipur");
  const waUrl = mod.buildWhatsAppWishUrl("Riya", "Congratulations Vivek & Tanya!", mod.INVITE_DATA);
  assert.match(waUrl, /^https:\/\/wa\.me\/919876500000\?text=/);
  assert.match(decodeURIComponent(waUrl), /Riya/);
  assert.match(decodeURIComponent(waUrl), /Congratulations Vivek & Tanya!/);
  assert.match(read("assets/js/wedding-invite.js"), /launchPetals\(7000\)/);
});

test("effects, gates, divine motifs, moving doodles, and Gemini SVG sanitizer work", async () => {
  const fxCtx = { window: {} };
  vm.runInNewContext(read("assets/js/effects.js"), fxCtx, { filename: "effects.js" });
  const kinds = Array.from(fxCtx.window.InviteEffects.kinds);
  for (const expected of ["petals", "rosePetals", "lotusPetals", "jasminePetals", "cherryPetals", "goldLeaves", "feathers", "embers"]) {
    assert.ok(kinds.includes(expected), `Missing effect kind: ${expected}`);
  }

  const appSrc = read("assets/js/app.js");
  const styleSrc = read("assets/css/style.css");
  for (const gate of ["royal-gate", "bhagwan", "scroll", "lotus-bloom", "doli", "doors", "curtain", "unfold"]) {
    assert.ok(appSrc.includes(gate), `Missing gate in app.js: ${gate}`);
  }
  assert.match(styleSrc, /\.gate-royal-gate/);
  assert.match(styleSrc, /\.gate-bhagwan/);
  assert.match(styleSrc, /\.moving-doodles/);
  assert.match(appSrc, /name === "ganesh"/);

  const builderSrc = read("assets/js/builder.js");
  for (const key of ["motif", "effectsPick", "doodles", "Royal Palace Gate", "Bhagwan Darshan Entry", "Rose petals", "Lotus petals"]) {
    assert.ok(builderSrc.includes(key), `Missing builder option: ${key}`);
  }

  const gCtx = { window: {}, URLSearchParams };
  vm.runInNewContext(read("assets/js/gemini-assistant.js"), gCtx, { filename: "gemini-assistant.js" });
  const gemini = gCtx.window.SHUBH_GEMINI;
  const cleaned = gemini.sanitizeSvg('<svg viewBox="0 0 80 80" onclick="alert(1)"><script>evil()</script><circle cx="40" cy="40" r="10"/></svg>');
  assert.doesNotMatch(cleaned, /script|onclick|alert/i);
  assert.match(cleaned, /<circle cx="40" cy="40" r="10"\/>/);

  const doodleRes = await gemini.generateMovingDoodle({
    apiKey: "AIzaFakeKey",
    idea: "Lotus & diya",
    motion: "bloom",
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        model: "gemini-4-hydrogen",
        steps: [{
          type: "model_output",
          content: [{
            type: "text",
            text: JSON.stringify({
              title: "Golden Lotus",
              motion: "bloom",
              svg: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="18" fill="none" stroke="currentColor"/></svg>'
            })
          }]
        }]
      })
    })
  });
  assert.equal(doodleRes.doodle.motion, "bloom");
  assert.match(doodleRes.doodle.svg, /<svg viewBox="0 0 80 80">/);
});

test("Vercel config, Neon schema, and serverless API endpoints behave cleanly", async () => {
  const vercelCfg = JSON.parse(read("vercel.json"));
  assert.ok(Array.isArray(vercelCfg.headers));
  assert.match(read("db/schema.sql"), /CREATE TABLE IF NOT EXISTS invitations/);
  assert.match(read("db/schema.sql"), /CREATE TABLE IF NOT EXISTS guest_wishes/);

  const neonMod = require("../api/_neon");
  assert.equal(
    neonMod.resolveNeonSqlEndpoint("postgres://user:pass@ep-cool-rain-1234.us-east-2.aws.neon.tech/neondb?sslmode=require"),
    "https://ep-cool-rain-1234.us-east-2.aws.neon.tech/sql"
  );

  let sentUrl = "";
  let sentBody = null;
  const qRes = await neonMod.queryNeon("SELECT 1", ["a"], {
    connectionString: "postgres://u:p@db.example.neon.tech/neondb",
    fetchFn: async (url, init) => {
      sentUrl = url;
      sentBody = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ rows: [{ ok: 1 }] }) };
    }
  });
  assert.equal(sentUrl, "https://db.example.neon.tech/sql");
  assert.deepEqual(sentBody, { query: "SELECT 1", params: ["a"] });
  assert.deepEqual(qRes.rows, [{ ok: 1 }]);

  function mockRes() {
    return {
      statusCode: 0,
      payload: null,
      status(code) { this.statusCode = code; return this; },
      json(obj) { this.payload = obj; return this; }
    };
  }

  const prevDb = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const hRes = mockRes();
    require("../api/health")({ method: "GET" }, hRes);
    assert.equal(hRes.statusCode, 200);
    assert.equal(hRes.payload.neonConfigured, false);

    const wRes = mockRes();
    await require("../api/wishes")({ method: "GET", query: {} }, wRes);
    assert.equal(wRes.statusCode, 503);
  } finally {
    if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
  }

  // Test api/invitations.js & api/wishes.js with mocked Neon HTTP SQL
  process.env.DATABASE_URL = "postgres://u:p@db.example.neon.tech/neondb";
  const origFetch = global.fetch;
  try {
    const crypto = require("node:crypto");
    const validHash = crypto.createHash("sha256").update("tok1234567890123456").digest("hex");

    global.fetch = async (url, init) => {
      const q = JSON.parse(init.body);
      if (/COALESCE\(edit_token_hash/.test(q.query)) {
        return { ok: true, status: 200, json: async () => ({ rows: [{ id: "1", slug: "test-slug", token_hash: validHash }] }) };
      }
      if (/SELECT id, slug, title, config/.test(q.query)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            rows: [{ id: "1", slug: "test-slug", title: "Test", config: { heading: "Shubh Vivah", _editTokenHash: validHash } }]
          })
        };
      }
      if (/SELECT slug FROM invitations WHERE slug = \$1/.test(q.query)) {
        return { ok: true, status: 200, json: async () => ({ rows: [{ slug: "test-slug" }] }) };
      }
      if (/INSERT INTO invitations/.test(q.query)) {
        return { ok: true, status: 200, json: async () => ({ rows: [{ id: "1", slug: "test-slug", title: "Test" }] }) };
      }
      if (/INSERT INTO guest_wishes/.test(q.query)) {
        return { ok: true, status: 201, json: async () => ({ rows: [{ id: 1, invite_slug: "test-slug", guest_name: "Riya", message: "Best wishes!" }] }) };
      }
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    };

    const invHandler = require("../api/invitations");
    const getRes = mockRes();
    await invHandler({ method: "GET", query: { slug: "test-slug" } }, getRes);
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.payload.invitation.config._editTokenHash, undefined);

    const badTokRes = mockRes();
    await invHandler({ method: "PUT", headers: { "x-edit-token": "wrong-token-123456" }, body: { slug: "test-slug", config: { heading: "Hi" } } }, badTokRes);
    assert.equal(badTokRes.statusCode, 403);

    const okPutRes = mockRes();
    await invHandler({ method: "PUT", headers: { "x-edit-token": "tok1234567890123456" }, body: { slug: "test-slug", config: { heading: "Hi" } } }, okPutRes);
    assert.equal(okPutRes.statusCode, 200);

    const okPostRes = mockRes();
    await invHandler({ method: "POST", body: { slug: "brand-new-slug", config: { heading: "Hi" }, editToken: "tok1234567890123456" } }, okPostRes);
    assert.equal(okPostRes.statusCode, 201);

    const wishHandler = require("../api/wishes");
    const badWish = mockRes();
    await wishHandler({ method: "POST", body: { guestName: "", message: "" } }, badWish);
    assert.equal(badWish.statusCode, 400);

    const okWish = mockRes();
    await wishHandler({ method: "POST", body: { inviteSlug: "test-slug", guestName: "Riya", message: "Best wishes!" } }, okWish);
    assert.equal(okWish.statusCode, 201);
  } finally {
    global.fetch = origFetch;
    if (prevDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDb;
  }
});

test("gallery categorization, SVG XSS hardening, builder handoff, and video category filter are present", () => {
  const gallerySrc = read("assets/js/gallery.js");
  assert.match(gallerySrc, /"divine-puja":\s*"home"/);
  assert.match(gallerySrc, /data-divine=/);
  assert.match(read("index.html"), /id="search"/);

  const appSrc = read("assets/js/app.js");
  assert.match(appSrc, /animateTransform\|set\|feImage/);
  assert.match(appSrc, /customize-fab/);
  assert.match(appSrc, /q\.get\("preview"\)\s*===\s*"open"/);

  const builderSrc = read("assets/js/builder.js");
  assert.doesNotMatch(builderSrc, /\bprompt\(/);
  assert.match(builderSrc, /seedFromQuery/);
  assert.match(builderSrc, /previewCardURL/);

  assert.match(read("video.html"), /id="category"/);
  assert.match(read("assets/js/video.js"), /fillTemplates/);
});

test("core SVG sanitizer, QR generator, rate limiter, unclaimed slug 409, and Render server work", async () => {
  const san = require("../assets/js/core/sanitize");
  const evil = '<svg viewBox="0 0 80 80" onclick="alert(1)"><script>x()</script><use href="#a"/><animateTransform/><path d="M0 0h10" fill="currentColor"/></svg>';
  const clean = san.sanitizeSvg(evil);
  assert.doesNotMatch(clean, /script|onclick|use|animateTransform|href/i);
  assert.match(clean, /<path d="M0 0h10" fill="currentColor"\/>/);
  assert.equal(san.sanitizeSvg('<svg><path d="M0 0"/>hello</svg>'), "");

  const qr = require("../assets/js/core/qr");
  const mat = qr.encodeMatrix("https://shubh-nimantran-ashen.vercel.app/invite.html?slug=aarav-ananya");
  assert.equal(mat.matrix[0][0], 1);
  assert.equal(mat.matrix[3][3], 1);
  assert.equal(mat.matrix[0][mat.size - 1], 1);
  assert.equal(mat.matrix[mat.size - 1][0], 1);
  const svg = qr.toSvg("https://example.com");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.throws(() => qr.encodeMatrix("x".repeat(2500)), /too long/i);

  const rl = require("../api/_rate-limit");
  rl.resetRateLimits();
  for (let i = 0; i < 3; i++) {
    assert.equal(rl.checkRateLimit({ headers: { "x-forwarded-for": "1.2.3.4" } }, { prefix: "t", limit: 3 }).allowed, true);
  }
  assert.equal(rl.checkRateLimit({ headers: { "x-forwarded-for": "1.2.3.4" } }, { prefix: "t", limit: 3 }).allowed, false);
  rl.resetRateLimits();

  // Verify 409 Conflict for unclaimed legacy slug on PUT + duplicate slug on POST
  const prevDb = process.env.DATABASE_URL;
  const origFetch = global.fetch;
  process.env.DATABASE_URL = "postgres://u:p@db.example.neon.tech/neondb";
  try {
    global.fetch = async (url, init) => {
      const q = JSON.parse(init.body);
      if (/FROM invitations WHERE slug = \$1/.test(q.query)) {
        return { ok: true, status: 200, json: async () => ({ rows: [{ id: "legacy", token_hash: null }] }) };
      }
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    };
    const resPost409 = { statusCode: 0, payload: null, status(c) { this.statusCode = c; return this; }, json(v) { this.payload = v; return this; } };
    await require("../api/invitations")({
      method: "POST",
      headers: { "x-forwarded-for": "5.6.7.8" },
      body: { slug: "legacy-slug", config: { heading: "Test" } }
    }, resPost409);
    assert.equal(resPost409.statusCode, 409);

    const resPut409 = { statusCode: 0, payload: null, status(c) { this.statusCode = c; return this; }, json(v) { this.payload = v; return this; } };
    await require("../api/invitations")({
      method: "PUT",
      headers: { "x-forwarded-for": "5.6.7.8", "x-edit-token": "mykey-at-least-16-chars" },
      body: { slug: "legacy-slug", config: { heading: "Test" } }
    }, resPut409);
    assert.equal(resPut409.statusCode, 409);
  } finally {
    global.fetch = origFetch;
    if (prevDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDb;
  }

  // Verify Render server.js adapter & deployment files
  const srv = require("../server");
  assert.equal(typeof srv.createApp, "function");
  assert.match(read("render.yaml"), /startCommand:\s*npm start/);
  assert.match(read(".env.example"), /DATABASE_URL=/);
  const vCfg = JSON.parse(read("vercel.json"));
  assert.ok(vCfg.headers[0].headers.some((h) => h.key === "Content-Security-Policy"));

  // Verify live preview postMessage, QR button, and SHA-256 PIN hashing wiring
  assert.match(read("builder.html"), /core\/qr\.js/);
  assert.match(read("invite.html"), /core\/sanitize\.js/);
  assert.match(read("assets/js/builder.js"), /shubh-preview-update/);
  assert.match(read("assets/js/builder.js"), /hashPin/);
  assert.match(read("assets/js/app.js"), /shubh-preview-update/);
  assert.match(read("assets/js/app.js"), /langOverride/);
});
