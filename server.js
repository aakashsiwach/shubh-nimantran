"use strict";

var http = require("node:http");
var fs = require("node:fs");
var path = require("node:path");

var ROOT = __dirname;
var MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon"
};

var API_ROUTES = {
  "/api/health": require("./api/health"),
  "/api/invitations": require("./api/invitations"),
  "/api/wishes": require("./api/wishes"),
  "/api/rsvp": require("./api/rsvp")
};

function readRequestBody(req) {
  return new Promise(function (resolve, reject) {
    var chunks = [];
    var total = 0;
    req.on("data", function (chunk) {
      total += chunk.length;
      if (total > 200000) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", function () {
      resolve(chunks.length ? Buffer.concat(chunks).toString("utf8") : "");
    });
    req.on("error", reject);
  });
}

function wrapRes(res) {
  var statusCode = 200;
  return {
    setHeader: function (k, v) { res.setHeader(k, v); },
    status: function (code) { statusCode = code; return this; },
    json: function (payload) {
      res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff"
      });
      res.end(JSON.stringify(payload));
      return this;
    },
    end: function (body) {
      if (!res.headersSent) res.writeHead(statusCode);
      res.end(body || "");
      return this;
    }
  };
}

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' https: data: blob:; connect-src 'self' https://generativelanguage.googleapis.com; frame-ancestors 'self';"
  );
}

async function handleRequest(req, res) {
  setSecurityHeaders(res);
  var urlObj = new URL(req.url || "/", "http://127.0.0.1");
  var pathname = decodeURIComponent(urlObj.pathname);

  if (API_ROUTES[pathname]) {
    var query = {};
    urlObj.searchParams.forEach(function (v, k) { query[k] = v; });
    var rawBody = "";
    if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH" || req.method === "DELETE") {
      try { rawBody = await readRequestBody(req); }
      catch (e) { wrapRes(res).status(413).json({ error: "Payload too large." }); return; }
    }
    var adaptedReq = {
      method: req.method,
      headers: req.headers,
      socket: req.socket,
      query: query,
      body: rawBody
    };
    await API_ROUTES[pathname](adaptedReq, wrapRes(res));
    return;
  }

  var rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  var filePath = path.resolve(ROOT, rel);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (/^(api|db|tests|\.git|\.github)\b/i.test(rel) || /^\./.test(path.basename(filePath))) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  var ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

function createApp() {
  return http.createServer(function (req, res) {
    handleRequest(req, res).catch(function (err) {
      console.error("[server] unhandled error:", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Internal server error." }));
      }
    });
  });
}

if (require.main === module) {
  var port = Number(process.env.PORT) || 3000;
  createApp().listen(port, "0.0.0.0", function () {
    console.log("Shubh Nimantran server listening on port " + port);
  });
}

module.exports = { createApp: createApp, handleRequest: handleRequest };
