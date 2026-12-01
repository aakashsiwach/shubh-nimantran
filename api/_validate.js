"use strict";

var crypto = require("node:crypto");
var sanitize = require("../assets/js/core/sanitize");

function parseBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return req.body;
}

function cleanSlug(raw) {
  var s = String(raw || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return s.length >= 2 ? s : "";
}

function hashToken(tok) {
  return crypto.createHash("sha256").update(String(tok || "")).digest("hex");
}

function verifyToken(candidate, expectedHex) {
  var cand = String(candidate || "").trim();
  var exp = String(expectedHex || "").trim();
  if (!cand || !/^[a-f0-9]{64}$/i.test(exp)) return false;
  var candBuf = Buffer.from(hashToken(cand), "hex");
  var expBuf = Buffer.from(exp, "hex");
  if (candBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(candBuf, expBuf);
}

function isSafeUrl(u, allowTelMail) {
  var s = String(u || "").trim();
  if (!s) return true;
  if (s === "auto" || s === "none") return true;
  if (s.indexOf("//") === 0) return false;
  if (allowTelMail && /^(mailto:|tel:)/i.test(s)) return true;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[\w.\-/ %]+$/.test(s);
}

function validateInviteConfig(rawCfg) {
  if (!rawCfg || typeof rawCfg !== "object" || Array.isArray(rawCfg)) {
    throw new Error("Invalid invitation configuration object.");
  }
  var cfg = JSON.parse(JSON.stringify(rawCfg));
  delete cfg._editTokenHash;
  delete cfg.editToken;

  if (cfg.photos && typeof cfg.photos === "object") {
    if (cfg.photos.cover && !isSafeUrl(cfg.photos.cover, false)) cfg.photos.cover = "none";
    if (Array.isArray(cfg.photos.gallery)) {
      cfg.photos.gallery = cfg.photos.gallery.filter(function (u) { return isSafeUrl(u, false); }).slice(0, 120);
    }
  }
  if (cfg.music && !isSafeUrl(cfg.music, false)) cfg.music = "none";
  if (cfg.venue && cfg.venue.mapLink && !isSafeUrl(cfg.venue.mapLink, false)) {
    delete cfg.venue.mapLink;
  }
  if (Array.isArray(cfg.events)) {
    cfg.events = cfg.events.slice(0, 30).map(function (ev) {
      if (ev && ev.mapLink && !isSafeUrl(ev.mapLink, false)) {
        var copy = Object.assign({}, ev);
        delete copy.mapLink;
        return copy;
      }
      return ev;
    });
  }
  if (cfg.customDoodle && typeof cfg.customDoodle === "object") {
    var safeSvg = sanitize.sanitizeSvg(cfg.customDoodle.svg);
    if (safeSvg) {
      cfg.customDoodle = {
        title: String(cfg.customDoodle.title || "Custom Doodle").slice(0, 80),
        motion: /^(float|sway|orbit|twinkle|bloom)$/.test(cfg.customDoodle.motion || "") ? cfg.customDoodle.motion : "float",
        svg: safeSvg
      };
    } else {
      delete cfg.customDoodle;
    }
  }
  return cfg;
}

function setHeaderSafe(res, name, value) {
  if (res && typeof res.setHeader === "function") res.setHeader(name, value);
}

function isAllowedOrigin(origin, hostHeader) {
  var raw = String(origin || "").trim();
  if (!raw) return true;
  var parsed;
  try { parsed = new URL(raw); } catch (e) { return false; }
  var hostname = parsed.hostname.toLowerCase();
  var protocol = parsed.protocol;
  if (protocol !== "https:" && protocol !== "http:") return false;

  if (hostHeader && parsed.host.toLowerCase() === String(hostHeader).toLowerCase()) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;

  var allowlist = new Set([
    "https://shubh-nimantran-ashen.vercel.app",
    "https://shubh-nimantran-lxrf.onrender.com",
    "https://aakashsiwach.github.io"
  ]);
  [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  ].forEach(function (envHost) {
    if (envHost && String(envHost).trim()) {
      allowlist.add("https://" + String(envHost).trim().toLowerCase());
    }
  });
  String(process.env.ALLOWED_ORIGINS || "").split(",").forEach(function (entry) {
    var v = entry.trim().toLowerCase();
    if (v) allowlist.add(v);
  });

  return allowlist.has(parsed.origin.toLowerCase());
}

function applyCors(req, res, methods, allowHeaders) {
  var origin = req && req.headers && req.headers.origin;
  var host = req && req.headers && req.headers.host;
  var allowed = isAllowedOrigin(origin, host);
  if (origin && allowed) {
    setHeaderSafe(res, "Access-Control-Allow-Origin", origin);
    setHeaderSafe(res, "Vary", "Origin");
  }
  setHeaderSafe(res, "Access-Control-Allow-Methods", methods || "GET, POST, OPTIONS");
  setHeaderSafe(res, "Access-Control-Allow-Headers", allowHeaders || "Content-Type");
  return allowed;
}

module.exports = {
  parseBody: parseBody,
  cleanSlug: cleanSlug,
  hashToken: hashToken,
  verifyToken: verifyToken,
  isSafeUrl: isSafeUrl,
  validateInviteConfig: validateInviteConfig,
  setHeaderSafe: setHeaderSafe,
  isAllowedOrigin: isAllowedOrigin,
  applyCors: applyCors
};
