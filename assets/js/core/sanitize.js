/*
 * Strict allowlist SVG sanitizer for custom moving doodles.
 * Shared across app.js, gemini-assistant.js, and Node tests.
 */
(function (root) {
  "use strict";

  var ALLOWED_TAGS = {
    svg: true, g: true, path: true, circle: true, ellipse: true,
    rect: true, polygon: true, polyline: true, line: true
  };
  var ALLOWED_ATTRS = {
    viewbox: true, width: true, height: true, fill: true, stroke: true,
    "stroke-width": true, "stroke-linecap": true, "stroke-linejoin": true,
    "stroke-dasharray": true, opacity: true, "fill-opacity": true,
    "stroke-opacity": true, transform: true, d: true, cx: true, cy: true,
    r: true, rx: true, ry: true, x: true, y: true, x1: true, y1: true,
    x2: true, y2: true, points: true, "aria-hidden": true, xmlns: true
  };

  function sanitizeSvg(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (s.indexOf("```") === 0) {
      s = s.replace(/^```(?:svg|xml)?\s*/i, "").replace(/\s*```$/, "").trim();
    }
    if (!/^<svg\b/i.test(s)) return "";
    if (/javascript:|data:text\/html|expression\s*\(|url\s*\(/i.test(s)) return "";

    var out = [];
    var stack = [];
    var skipStack = [];
    var tagRe = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g;
    var match;
    var lastIndex = 0;

    while ((match = tagRe.exec(s)) !== null) {
      var full = match[0];
      var tag = match[1].toLowerCase();
      var attrRaw = match[2] || "";
      var isClose = full.charAt(1) === "/";
      var isSelfClose = /\/\s*>$/.test(full);

      var between = s.slice(lastIndex, match.index);
      if (!skipStack.length && /\S/.test(between)) return "";
      lastIndex = tagRe.lastIndex;

      if (!ALLOWED_TAGS[tag]) {
        if (isClose) {
          if (skipStack.length && skipStack[skipStack.length - 1] === tag) skipStack.pop();
        } else if (!isSelfClose) {
          skipStack.push(tag);
        }
        continue;
      }
      if (skipStack.length) continue;

      if (isClose) {
        if (stack.length && stack[stack.length - 1] === tag) {
          stack.pop();
          out.push("</" + tag + ">");
        }
        continue;
      }

      var attrs = [];
      var attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      var am;
      while ((am = attrRe.exec(attrRaw)) !== null) {
        var name = am[1].toLowerCase();
        var val = am[2] != null ? am[2] : (am[3] || "");
        if (!ALLOWED_ATTRS[name]) continue;
        if (/[<>]/.test(val)) continue;
        var canonical = name === "viewbox" ? "viewBox" : name;
        attrs.push(canonical + '="' + val.replace(/"/g, "&quot;") + '"');
      }

      if (tag === "svg" && attrs.every(function (a) { return a.indexOf("viewBox=") !== 0; })) {
        attrs.unshift('viewBox="0 0 80 80"');
      }

      out.push("<" + tag + (attrs.length ? " " + attrs.join(" ") : "") + (isSelfClose ? "/>" : ">"));
      if (!isSelfClose) stack.push(tag);
    }

    if (/\S/.test(s.slice(lastIndex))) return "";
    while (stack.length) out.push("</" + stack.pop() + ">");

    var result = out.join("");
    return /^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(result) ? result : "";
  }

  var api = { sanitizeSvg: sanitizeSvg };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.SHUBH_SANITIZE = api;
})(typeof window !== "undefined" ? window : globalThis);
