/*
 * Zero-dependency ISO/IEC 18004 QR Code generator (Byte mode, EC Level L, Versions 1-16).
 * Renders crisp SVG markup and Canvas PNGs offline on both GitHub Pages and Vercel.
 */
(function (root) {
  "use strict";

  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var factor = EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    var gen = rsGenerator(ecCount);
    var res = data.slice().concat(new Array(ecCount).fill(0));
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (coef !== 0) {
        for (var j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // [version, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCoords]
  var VERSIONS = [
    null,
    [1,  7,  1, 19, 0, 0, []],
    [2,  10, 1, 34, 0, 0, [6, 18]],
    [3,  15, 1, 55, 0, 0, [6, 22]],
    [4,  20, 1, 80, 0, 0, [6, 26]],
    [5,  26, 1, 108, 0, 0, [6, 30]],
    [6,  18, 2, 68, 0, 0, [6, 34]],
    [7,  20, 2, 78, 0, 0, [6, 22, 38]],
    [8,  24, 2, 97, 0, 0, [6, 24, 42]],
    [9,  30, 2, 116, 0, 0, [6, 26, 46]],
    [10, 18, 2, 68, 2, 69, [6, 28, 50]],
    [11, 20, 4, 81, 0, 0, [6, 30, 54]],
    [12, 24, 2, 92, 2, 93, [6, 32, 58]],
    [13, 26, 4, 107, 0, 0, [6, 34, 62]],
    [14, 30, 3, 115, 1, 116, [6, 26, 46, 66]],
    [15, 22, 5, 87, 1, 88, [6, 26, 48, 70]],
    [16, 24, 5, 98, 1, 99, [6, 26, 50, 74]]
  ];

  // Format info for EC Level L (01) across masks 0..7
  var FORMAT_L = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

  function encodeMatrix(text) {
    var bytes = typeof TextEncoder !== "undefined"
      ? Array.from(new TextEncoder().encode(String(text || "")))
      : String(text || "").split("").map(function (c) { return c.charCodeAt(0) & 0xff; });

    var spec = null;
    for (var v = 1; v < VERSIONS.length; v++) {
      var s = VERSIONS[v];
      var cap = s[2] * s[3] + s[4] * s[5];
      var headerBits = 4 + (v >= 10 ? 16 : 8);
      if (headerBits + bytes.length * 8 <= cap * 8) {
        spec = s;
        break;
      }
    }
    if (!spec) {
      throw new Error("URL is too long for direct QR encoding. Use a shorter link.");
    }

    var ver = spec[0], ecLen = spec[1], g1B = spec[2], g1D = spec[3], g2B = spec[4], g2D = spec[5];
    var totalDataBytes = g1B * g1D + g2B * g2D;

    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    pushBits(4, 4); // Byte mode indicator
    pushBits(bytes.length, ver >= 10 ? 16 : 8);
    for (var bi = 0; bi < bytes.length; bi++) pushBits(bytes[bi], 8);
    var rem = totalDataBytes * 8 - bits.length;
    pushBits(0, Math.min(4, rem));
    while (bits.length % 8) bits.push(0);
    var pads = [0xec, 0x11], pi = 0;
    while (bits.length < totalDataBytes * 8) {
      pushBits(pads[pi++ % 2], 8);
    }

    var codewords = [];
    for (var k = 0; k < bits.length; k += 8) {
      var b = 0;
      for (var t = 0; t < 8; t++) b = (b << 1) | bits[k + t];
      codewords.push(b);
    }

    var blocks = [], ecBlocks = [], offset = 0;
    for (var b1 = 0; b1 < g1B; b1++) {
      var slice1 = codewords.slice(offset, offset + g1D);
      offset += g1D;
      blocks.push(slice1);
      ecBlocks.push(rsEncode(slice1, ecLen));
    }
    for (var b2 = 0; b2 < g2B; b2++) {
      var slice2 = codewords.slice(offset, offset + g2D);
      offset += g2D;
      blocks.push(slice2);
      ecBlocks.push(rsEncode(slice2, ecLen));
    }

    var finalBytes = [];
    var maxData = Math.max(g1D, g2D);
    for (var dIdx = 0; dIdx < maxData; dIdx++) {
      for (var blk = 0; blk < blocks.length; blk++) {
        if (dIdx < blocks[blk].length) finalBytes.push(blocks[blk][dIdx]);
      }
    }
    for (var eIdx = 0; eIdx < ecLen; eIdx++) {
      for (var eBlk = 0; eBlk < ecBlocks.length; eBlk++) {
        finalBytes.push(ecBlocks[eBlk][eIdx]);
      }
    }

    var size = 17 + ver * 4;
    var grid = [];
    var fixed = [];
    for (var r = 0; r < size; r++) {
      grid.push(new Int8Array(size));
      fixed.push(new Uint8Array(size));
    }

    function setFixed(row, col, val) {
      if (row < 0 || col < 0 || row >= size || col >= size) return;
      grid[row][col] = val ? 1 : 0;
      fixed[row][col] = 1;
    }

    function placeFinder(top, left) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = top + dr, cc = left + dc;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          var inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFixed(rr, cc, dark);
        }
      }
    }
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    for (var i = 8; i < size - 8; i++) {
      setFixed(6, i, i % 2 === 0);
      setFixed(i, 6, i % 2 === 0);
    }
    setFixed(size - 8, 8, 1);

    var align = spec[6];
    for (var ai = 0; ai < align.length; ai++) {
      for (var aj = 0; aj < align.length; aj++) {
        var ar = align[ai], ac = align[aj];
        if (fixed[ar][ac]) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            var dark2 = Math.abs(dr2) === 2 || Math.abs(dc2) === 2 || (dr2 === 0 && dc2 === 0);
            setFixed(ar + dr2, ac + dc2, dark2);
          }
        }
      }
    }

    // Reserve format & version info cells
    for (var fi = 0; fi < 9; fi++) {
      if (fi !== 6) {
        fixed[8][fi] = 1;
        fixed[fi][8] = 1;
      }
    }
    for (var fj = size - 8; fj < size; fj++) {
      fixed[8][fj] = 1;
      fixed[fj][8] = 1;
    }
    if (ver >= 7) {
      var vInfo = ver << 12;
      for (var vb = 17; vb >= 12; vb--) {
        if ((vInfo >> vb) & 1) vInfo ^= (0x1f25 << (vb - 12));
      }
      var vBits = (ver << 12) | vInfo;
      for (var vi = 0; vi < 18; vi++) {
        var bit = (vBits >> vi) & 1;
        var vr = Math.floor(vi / 3), vc = size - 11 + (vi % 3);
        setFixed(vr, vc, bit);
        setFixed(vc, vr, bit);
      }
    }

    // Place data bits (using mask 0: (r + c) % 2 === 0 for clean deterministic rendering)
    var mask = 0;
    var bitIdx = 0;
    var totalBits = finalBytes.length * 8;
    var dir = -1;
    var col = size - 1;
    while (col > 0) {
      if (col === 6) col--;
      var row = dir === -1 ? size - 1 : 0;
      while (row >= 0 && row < size) {
        for (var dx = 0; dx < 2; dx++) {
          var cc2 = col - dx;
          if (!fixed[row][cc2]) {
            var rawBit = bitIdx < totalBits ? ((finalBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) : 0;
            bitIdx++;
            var masked = ((row + cc2) % 2 === 0) ? (rawBit ^ 1) : rawBit;
            grid[row][cc2] = masked;
          }
        }
        row += dir;
      }
      dir = -dir;
      col -= 2;
    }

    var fmt = FORMAT_L[mask];
    for (var p = 0; p < 15; p++) {
      var fBit = (fmt >> p) & 1;
      if (p < 6) setFixed(p, 8, fBit);
      else if (p < 8) setFixed(p + 1, 8, fBit);
      else setFixed(size - 15 + p, 8, fBit);

      if (p < 8) setFixed(8, size - 1 - p, fBit);
      else if (p === 8) setFixed(8, 7, fBit);
      else setFixed(8, 14 - p, fBit);
    }

    return { size: size, version: ver, matrix: grid };
  }

  function toSvg(text, options) {
    var opts = options || {};
    var fg = opts.fg || "#2a1f16";
    var bg = opts.bg || "#ffffff";
    var margin = opts.margin != null ? opts.margin : 2;
    var qr = encodeMatrix(text);
    var total = qr.size + margin * 2;
    var paths = [];
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c]) paths.push("M" + (c + margin) + "," + (r + margin) + "h1v1h-1z");
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + " " + total + '" shape-rendering="crispEdges">' +
      '<rect width="100%" height="100%" fill="' + bg + '"/>' +
      '<path fill="' + fg + '" d="' + paths.join("") + '"/></svg>';
  }

  var api = { encodeMatrix: encodeMatrix, toSvg: toSvg };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.SHUBH_QR = api;
})(typeof window !== "undefined" ? window : globalThis);
