const { queryNeon } = require("./_neon");
const { parseBody, cleanSlug, verifyToken, setHeaderSafe, applyCors } = require("./_validate");
const { checkPersistentRateLimit } = require("./_rate-limit");

const VALID_ATTENDING = new Set(["yes", "no", "maybe"]);

function cleanPhone(raw) {
  return String(raw || "").replace(/[^\d+\-\s()]/g, "").trim().slice(0, 30);
}

function cleanEvents(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((ev) => String(ev || "").trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);
}

module.exports = async (req, res) => {
  const originOk = applyCors(req, res, "GET, POST, OPTIONS", "Content-Type, X-Edit-Token");
  if (!originOk) {
    return res.status(403).json({ error: "Cross-origin request denied." });
  }

  if (req.method === "OPTIONS") return res.status(200).end();

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      error: "Neon DATABASE_URL not configured.",
      localFallback: true
    });
  }

  try {
    if (req.method === "GET") {
      const slug = cleanSlug(req.query && req.query.slug);
      if (!slug) {
        return res.status(400).json({ error: "Valid slug query parameter required." });
      }
      const candidateToken = String((req.headers && req.headers["x-edit-token"]) || "").trim();
      if (!candidateToken) {
        return res.status(403).json({ error: "Host X-Edit-Token header is required to view RSVPs." });
      }

      const inv = await queryNeon(
        "SELECT COALESCE(edit_token_hash, config->>'_editTokenHash') AS token_hash FROM invitations WHERE slug = $1 AND is_published = true LIMIT 1",
        [slug]
      );
      if (!inv.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }
      const expectedHash = inv.rows[0].token_hash;
      if (!expectedHash || !verifyToken(candidateToken, expectedHash)) {
        return res.status(403).json({ error: "Invalid Host Key for this invitation." });
      }

      const out = await queryNeon(
        "SELECT id, guest_name, phone, attending, guest_count, events_attending, dietary_note, updated_at FROM rsvp_responses WHERE invite_slug = $1 ORDER BY updated_at DESC LIMIT 200",
        [slug]
      );

      const responses = out.rows || [];
      let attendingGuests = 0;
      let yesCount = 0;
      let maybeCount = 0;
      let noCount = 0;
      for (const r of responses) {
        const count = Number(r.guest_count) || 0;
        if (r.attending === "yes") {
          yesCount += 1;
          attendingGuests += count;
        } else if (r.attending === "maybe") {
          maybeCount += 1;
        } else {
          noCount += 1;
        }
      }

      setHeaderSafe(res, "Cache-Control", "no-store");
      return res.status(200).json({
        ok: true,
        slug,
        summary: {
          totalResponses: responses.length,
          attendingGuests,
          yesCount,
          maybeCount,
          noCount
        },
        responses
      });
    }

    if (req.method === "POST") {
      const rate = await checkPersistentRateLimit(req, {
        prefix: "rsvp",
        limit: 10,
        windowMs: 60_000
      });
      if (!rate.allowed) {
        setHeaderSafe(res, "Retry-After", String(rate.retryAfterSec));
        return res.status(rate.unavailable ? 503 : 429).json({
          error: rate.unavailable ? "Service temporarily unavailable." : "Too many RSVP requests. Please wait a minute."
        });
      }

      const body = parseBody(req);
      const slug = cleanSlug(body.slug);
      const guestName = String(body.guestName || "").trim().slice(0, 80);
      const phone = cleanPhone(body.phone);
      const attending = String(body.attending || "yes").trim().toLowerCase();
      const rawCount = Number(body.guestCount);
      const guestCount = Number.isFinite(rawCount)
        ? Math.max(0, Math.min(25, Math.round(rawCount)))
        : (attending === "no" ? 0 : 1);
      const eventsAttending = cleanEvents(body.eventsAttending);
      const dietaryNote = String(body.dietaryNote || "").trim().slice(0, 240);

      if (!slug || guestName.length < 2) {
        return res.status(400).json({ error: "slug and guestName (at least 2 chars) are required." });
      }
      if (!VALID_ATTENDING.has(attending)) {
        return res.status(400).json({ error: "attending must be yes, no, or maybe." });
      }

      const parent = await queryNeon(
        "SELECT slug FROM invitations WHERE slug = $1 AND is_published = true LIMIT 1",
        [slug]
      );
      if (!parent.rows.length) {
        return res.status(404).json({ error: "Invitation not found." });
      }

      let updated = false;

      if (phone) {
        const upserted = await queryNeon(
          "INSERT INTO rsvp_responses (invite_slug, guest_name, phone, attending, guest_count, events_attending, dietary_note, updated_at) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, NOW()) ON CONFLICT (invite_slug, phone) WHERE phone IS NOT NULL AND phone <> '' DO UPDATE SET guest_name = EXCLUDED.guest_name, attending = EXCLUDED.attending, guest_count = EXCLUDED.guest_count, events_attending = EXCLUDED.events_attending, dietary_note = EXCLUDED.dietary_note, updated_at = NOW() RETURNING id, (xmax <> 0) AS was_updated",
          [slug, guestName, phone, attending, attending === "no" ? 0 : guestCount, JSON.stringify(eventsAttending), dietaryNote]
        );
        updated = Boolean(upserted.rows[0] && upserted.rows[0].was_updated);
      } else {
        await queryNeon(
          "INSERT INTO rsvp_responses (invite_slug, guest_name, phone, attending, guest_count, events_attending, dietary_note, updated_at) VALUES ($1, $2, '', $3, $4, $5::jsonb, $6, NOW())",
          [slug, guestName, attending, attending === "no" ? 0 : guestCount, JSON.stringify(eventsAttending), dietaryNote]
        );
      }

      return res.status(updated ? 200 : 201).json({
        ok: true,
        updated,
        rsvp: {
          slug,
          guestName,
          attending,
          guestCount: attending === "no" ? 0 : guestCount,
          eventsAttending
        }
      });
    }

    return res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    console.error("[api/rsvp]", err && err.message ? err.message : err);
    return res.status(500).json({ error: "Internal server error." });
  }
};
