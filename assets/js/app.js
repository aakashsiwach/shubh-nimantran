/*
 * Invitation engine. Reads your settings from config.js, finds your photos
 * and music, and builds the page. You don't need to edit this file.
 */
(function () {
  "use strict";

  var ICON = window.INVITE_ICONS;
  var TYPES = window.INVITE_TYPES;
  var PALETTES = window.INVITE_PALETTES;

  /* ---------- language (English / Hindi) ---------- */
  var LANG = "en";
  var I18N = {
    en: {
      countdownTitle: "Counting down the days", days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds",
      celebrations: "The Celebrations", moments: "Moments", venue: "The Venue", saveDate: "Save the Date",
      mapMain: "View location on Google Maps", mapSub: "Tap to open the map & get directions",
      gcal: "Add to Google Calendar", pcal: "Add to phone calendar",
      saveDateNote: "Save the date — add a reminder below so you don't miss it.",
      compliments: "With compliments", toHindi: "हिन्दी", toEnglish: "English",
      allDesigns: "All designs", customize: "Customize", openInvitation: "Open Invitation", dear: "Dear ", withWord: "with",
      rsvpTitle: "Confirm Your Presence", rsvpSub: "Kindly let our families know if you will join the celebrations.",
      rsvpName: "Full name", rsvpPhone: "Mobile number (optional)", rsvpStatus: "Attendance",
      rsvpYes: "Joyfully accepts", rsvpMaybe: "Will confirm soon", rsvpNo: "Regretfully declines",
      rsvpGuests: "Number of guests", rsvpNote: "Dietary note or message (optional)",
      rsvpSubmit: "Submit RSVP", rsvpSending: "Saving RSVP…",
      rsvpSaved: "Thank you! Your RSVP has been recorded.", rsvpUpdated: "Thank you! Your RSVP has been updated.",
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      daysLong: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    },
    hi: {
      countdownTitle: "शुभ दिन की प्रतीक्षा", days: "दिन", hours: "घंटे", minutes: "मिनट", seconds: "सेकंड",
      celebrations: "समारोह", moments: "कुछ पल", venue: "स्थान", saveDate: "तिथि सुरक्षित रखें",
      mapMain: "गूगल मैप पर स्थान देखें", mapSub: "मैप खोलें और रास्ता पाएँ",
      gcal: "गूगल कैलेंडर में जोड़ें", pcal: "फ़ोन कैलेंडर में जोड़ें",
      saveDateNote: "तिथि सुरक्षित रखें — नीचे रिमाइंडर जोड़ें ताकि आप न भूलें।",
      compliments: "शुभेच्छु", toHindi: "हिन्दी", toEnglish: "English",
      allDesigns: "सभी डिज़ाइन", customize: "कस्टमाइज़ करें", openInvitation: "निमंत्रण खोलें", dear: "प्रिय ", withWord: "एवं",
      rsvpTitle: "अपनी उपस्थिति दर्ज करें", rsvpSub: "कृपया परिवार को सूचित करें कि आप समारोह में सम्मिलित हो सकेंगे या नहीं।",
      rsvpName: "आपका पूरा नाम", rsvpPhone: "मोबाइल नंबर (वैकल्पिक)", rsvpStatus: "उपस्थिति",
      rsvpYes: "सप्रेम स्वीकृति (हाँ)", rsvpMaybe: "शीघ्र सूचित करेंगे", rsvpNo: "क्षमा करें (शामिल नहीं हो पाएँगे)",
      rsvpGuests: "अतिथियों की संख्या", rsvpNote: "भोजन या विशेष संदेश (वैकल्पिक)",
      rsvpSubmit: "RSVP भेजें", rsvpSending: "सहेजा जा रहा है…",
      rsvpSaved: "धन्यवाद! आपका RSVP सहेजा गया है।", rsvpUpdated: "धन्यवाद! आपका RSVP अपडेट हो गया है।",
      months: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
      daysLong: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"]
    }
  };
  function T(k) { var d = I18N[LANG] || I18N.en; return d[k] != null ? d[k] : (I18N.en[k] != null ? I18N.en[k] : k); }
  function isLightColor(hex) {
    var c = String(hex || "").replace("#", "");
    if (c.length !== 6) return false;
    var r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function txt(s) { return esc(s).replace(/\n/g, "<br>"); }
  function has(v) { return v != null && String(v).trim() !== ""; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function arr(v) { return Array.isArray(v) ? v : has(v) ? [v] : []; }
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u || u.indexOf("//") === 0) return "#";
    return /^(https?:|mailto:|tel:)/i.test(u) || /^[\w.\-\/ %]+$/.test(u) ? u : "#";
  }
  function safeMediaUrl(u) {
    u = String(u || "").trim();
    if (!u || u.indexOf("//") === 0) return "";
    return /^https?:/i.test(u) || /^[\w.\-\/ %]+$/.test(u) ? u : "";
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    });
  }

  /* ---------- finding photos & music in the folders ---------- */
  var EXTS = ["jpg", "jpeg", "png", "webp", "JPG", "JPEG", "PNG", "WEBP"];
  function probe(src) {
    return new Promise(function (res) {
      var i = new Image();
      i.onload = function () { res(src); };
      i.onerror = function () { res(null); };
      i.src = src;
    });
  }
  function findAny(base) {
    return Promise.all(EXTS.map(function (e) { return probe(base + "." + e); }))
      .then(function (a) { for (var i = 0; i < a.length; i++) if (a[i]) return a[i]; return null; });
  }
  function findCover(setting) {
    if (setting === false || setting === "" || setting === "none") return Promise.resolve(null);
    if (has(setting) && setting !== "auto") {
      var u = safeMediaUrl(String(setting).indexOf("/") < 0 ? "photos/" + setting : setting);
      return u ? probe(u) : Promise.resolve(null);
    }
    return findAny("photos/cover");
  }
  async function findGallery(setting) {
    if (setting === false || setting === "none") return [];
    if (Array.isArray(setting)) {
      return setting.map(function (f) { return safeMediaUrl(String(f).indexOf("/") < 0 ? "photos/gallery/" + f : f); }).filter(Boolean);
    }
    var out = [], n = 1, done = false;
    while (!done && n <= 120) {
      var batch = [];
      for (var i = 0; i < 6; i++) batch.push(findAny("photos/gallery/" + (n + i)));
      var found = await Promise.all(batch);
      for (var j = 0; j < found.length; j++) {
        if (found[j]) out.push(found[j]); else { done = true; break; }
      }
      n += 6;
    }
    return out;
  }
  function findMusic(setting) {
    if (setting === false || setting === "" || setting === "none") return Promise.resolve(null);
    var list = has(setting) && setting !== "auto"
      ? [safeMediaUrl(String(setting).indexOf("/") < 0 ? "music/" + setting : setting)].filter(Boolean)
      : ["music/song.mp3", "music/song.m4a", "music/song.ogg"];
    return new Promise(function (res) {
      (function tryNext(i) {
        if (i >= list.length) return res(null);
        var a = new Audio(); var settled = false;
        function ok() { if (!settled) { settled = true; res(list[i]); } }
        function bad() { if (!settled) { settled = true; tryNext(i + 1); } }
        a.addEventListener("loadedmetadata", ok);
        a.addEventListener("error", bad);
        setTimeout(bad, 4000);
        a.preload = "metadata"; a.src = list[i];
      })(0);
    });
  }

  /* ---------- dates ---------- */
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function parseWhen(date, tz) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(String(date || "").trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], hasTime = m[4] != null, hh = hasTime ? +m[4] : 0, mm = hasTime ? +m[5] : 0;
    var t = /^([+-])(\d{1,2}):?(\d{2})$/.exec(String(tz || "+05:30").trim());
    var off = t ? (t[1] === "-" ? -1 : 1) * (+t[2] * 60 + +t[3]) : 330;
    return { y: y, mo: mo, d: d, hh: hh, mm: mm, hasTime: hasTime, ts: Date.UTC(y, mo - 1, d, hh, mm) - off * 60000 };
  }
  function fmtDate(w) {
    var days = (I18N[LANG] && I18N[LANG].daysLong) || DAYS;
    var months = (I18N[LANG] && I18N[LANG].months) || MONTHS;
    return days[new Date(Date.UTC(w.y, w.mo - 1, w.d)).getUTCDay()] + ", " + w.d + " " + months[w.mo - 1] + " " + w.y;
  }
  function fmtTime(w) {
    if (!w.hasTime) return "";
    return (w.hh % 12 || 12) + ":" + String(w.mm).padStart(2, "0") + " " + (w.hh < 12 ? "AM" : "PM");
  }
  function stamp(ts) { return new Date(ts).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function dayStamp(w, add) {
    var dt = new Date(Date.UTC(w.y, w.mo - 1, w.d + (add || 0)));
    return dt.toISOString().slice(0, 10).replace(/-/g, "");
  }
  function calendarLinks(cfg, w, title, where) {
    var cleanUrl = location.href.replace(/[?#].*$/, "");
    var dates = w.hasTime ? stamp(w.ts) + "/" + stamp(w.ts + 4 * 3600000) : dayStamp(w) + "/" + dayStamp(w, 1);
    var google = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(title) + "&dates=" + dates +
      "&details=" + encodeURIComponent(cleanUrl) + "&location=" + encodeURIComponent(where || "");
    function icsText(s) { return String(s || "").replace(/[\\,;]/g, "\\$&").replace(/\n/g, "\\n"); }
    var ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//shubh-invite//EN", "BEGIN:VEVENT",
      "UID:" + w.ts + "@shubh-invite", "DTSTAMP:" + stamp(Date.now()),
      w.hasTime ? "DTSTART:" + stamp(w.ts) : "DTSTART;VALUE=DATE:" + dayStamp(w),
      w.hasTime ? "DTEND:" + stamp(w.ts + 4 * 3600000) : "DTEND;VALUE=DATE:" + dayStamp(w, 1),
      "SUMMARY:" + icsText(title), "LOCATION:" + icsText(where), "DESCRIPTION:" + icsText(cleanUrl),
      "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
    return { google: google, ics: "data:text/calendar;charset=utf-8," + encodeURIComponent(ics) };
  }

  /* ---------- decorations ---------- */
  function decorHTML(list) {
    var out = "";
    if (list.indexOf("arch") > -1) {
      out += '<div class="arch" aria-hidden="true"></div>';
    }
    if (list.indexOf("florals") > -1) {
      function rosette(cx, cy, r) {
        var s = "";
        for (var i = 0; i < 6; i++) s += '<ellipse cx="' + cx + '" cy="' + (cy - r * 0.55).toFixed(1) + '" rx="' + (r * 0.42).toFixed(1) + '" ry="' + (r * 0.62).toFixed(1) + '" transform="rotate(' + i * 60 + " " + cx + " " + cy + ')"/>';
        return '<g class="petal">' + s + '</g><circle class="pcore" cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.34).toFixed(1) + '"/>';
      }
      var fl = '<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid meet">' +
        '<g class="fl-stem"><path d="M6 114C20 84 22 62 18 40"/><path d="M18 72C32 68 42 56 46 42"/><path d="M14 92C28 90 38 82 44 70"/></g>' +
        '<g class="fl-leaf"><path d="M18 72c10-2 18-10 22-22-12 2-20 10-22 22z"/><path d="M14 92c10-2 18-10 22-22-12 2-20 10-22 22z"/></g>' +
        '<g class="fl-bloom">' + rosette(32, 30, 15) + rosette(58, 20, 11) + rosette(20, 56, 11) + '</g></svg>';
      out += '<div class="florals" aria-hidden="true"><span class="fl f-tl">' + fl + '</span><span class="fl f-tr">' + fl + '</span><span class="fl f-bl">' + fl + '</span><span class="fl f-br">' + fl + "</span></div>";
    }
    if (list.indexOf("lotus") > -1) {
      var lotus = '<svg viewBox="0 0 220 120"><path d="M110 108Q48 78 78 24Q101 38 110 78Q119 38 142 24Q172 78 110 108Z"/><path d="M110 108Q8 94 34 48Q74 58 110 108Q146 58 186 48Q212 94 110 108Z"/><path d="M110 108Q80 74 110 42Q140 74 110 108Z"/></svg>';
      out += '<div class="lotus-decor" aria-hidden="true"><span>' + lotus + '</span><span>' + lotus + '</span><span>' + lotus + '</span></div>';
    }
    if (list.indexOf("toran") > -1) {
      var s = "";
      for (var i = 0; i < 15; i++) s += '<span class="strand' + (i % 2 ? " alt" : "") + '" style="height:' + [110, 80, 128, 96, 116][i % 5] + 'px;animation-delay:' + (-i * 0.35).toFixed(2) + 's"></span>';
      var leaves = "";
      for (var k = 0; k < 15; k++) leaves += "<i></i>";
      out += '<div class="toran" aria-hidden="true"><div class="rope"></div><div class="leaves">' + leaves + '</div><div class="strands">' + s + "</div></div>";
    }
    if (list.indexOf("bunting") > -1) {
      var f = "";
      for (var b = 0; b < 16; b++) f += '<span style="animation-delay:' + (-b * 0.25).toFixed(2) + 's"></span>';
      out += '<div class="bunting" aria-hidden="true"><div class="line"></div><div class="flags">' + f + "</div></div>";
    }
    if (list.indexOf("bells") > -1) {
      var bell = '<svg viewBox="0 0 40 90"><rect x="19" y="0" width="2" height="40"/><path d="M20 40C8 40 6 62 4 72h32c-2-10-4-32-16-32z"/><circle cx="20" cy="78" r="5"/></svg>';
      out += '<div class="bell l" aria-hidden="true">' + bell + '</div><div class="bell r" aria-hidden="true">' + bell + "</div>";
    }
    if (list.indexOf("mandala") > -1) {
      var petals = "", eggs = "";
      for (var a = 0; a < 16; a++) petals += '<path d="M0 -90Q10 -72 0 -58Q-10 -72 0 -90Z" transform="rotate(' + a * 22.5 + ')"/>';
      for (var e = 0; e < 12; e++) eggs += '<ellipse cx="0" cy="-70" rx="12" ry="24" transform="rotate(' + e * 30 + ')"/>';
      out += '<div class="mandala" aria-hidden="true">' +
        '<svg class="spin" viewBox="-100 -100 200 200"><circle r="98"/><circle r="92" stroke-dasharray="1 3"/>' + petals + '<circle r="56"/></svg>' +
        '<svg class="spin-rev inner" viewBox="-100 -100 200 200"><circle r="96"/><g class="fill">' + eggs + '</g><circle r="38"/></svg></div>';
    }
    if (list.indexOf("diyas") > -1) {
      var diya = '<div class="halo"></div>' +
        '<svg class="flame" viewBox="0 0 20 34"><path d="M10 0C16 10 18 18 18 24a8 8 0 0 1-16 0C2 18 4 10 10 0z" fill="#FFB020"/><path d="M10 12c3 5 4 9 4 13a4 4 0 0 1-8 0c0-4 1-8 4-13z" fill="#FFF2B0"/></svg>' +
        '<svg class="bowl" viewBox="0 0 90 40"><path d="M2 8h86C84 30 66 38 45 38S6 30 2 8z" fill="#B8642A"/><path d="M2 8h86l-8 6H10z" fill="#D98A3A"/><circle cx="25" cy="24" r="3" fill="#F7C548"/><circle cx="45" cy="27" r="3" fill="#F7C548"/><circle cx="65" cy="24" r="3" fill="#F7C548"/></svg>';
      out += '<div class="diya l" aria-hidden="true">' + diya + '</div><div class="diya r" aria-hidden="true">' + diya + "</div>";
    }
    return out;
  }

  function emblemHTML(name) {
    var inner = name === "om" ? '<span class="om" lang="sa">ॐ</span>' : ICON(name, "emblem-ico");
    var dots = "";
    for (var i = 0; i < 12; i++) dots += '<ellipse cx="0" cy="-41" rx="7" ry="13" transform="rotate(' + i * 30 + ')"/>';
    return '<div class="emblem" aria-hidden="true"><svg viewBox="-66 -66 132 132"><circle r="63"/><circle r="56" stroke-dasharray="1.5 5"/><g class="fill">' + dots + '</g><circle r="27" class="core"/></svg>' + inner + "</div>";
  }

  function motifHTML(name) {
    if (!name) return "";
    var art = "";
    if (name === "krishna") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><path class="feather-stem" d="M178 208Q160 110 210 26Q274 70 239 144Q219 183 178 208Z"/><path class="feather-eye" d="M205 66Q250 85 226 132Q205 158 184 137Q168 111 205 66Z"/><ellipse class="feather-core" cx="207" cy="111" rx="15" ry="25"/><path class="flute" d="M42 184L318 70"/><path class="flute-holes" d="M105 158l5 12m30-25 5 12m30-25 5 12m30-25 5 12m30-25 5 12"/></svg><span class="motif-caption">वृन्दावन · राधे कृष्ण</span>';
    } else if (name === "radha") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><path class="lotus" d="M180 208Q104 154 142 105Q166 128 180 164Q194 128 218 105Q256 154 180 208Z"/><path class="lotus" d="M180 207Q58 181 91 125Q137 143 180 207Q223 143 269 125Q302 181 180 207Z"/><path class="feather-stem" d="M180 170Q165 78 210 20Q270 61 237 119Q218 151 180 170Z"/><ellipse class="feather-eye" cx="211" cy="82" rx="17" ry="29"/></svg><span class="motif-caption">बरसाना · राधा रानी</span>';
    } else if (name === "shiv") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><path class="moon" d="M254 28A48 48 0 1 0 302 88A39 39 0 1 1 254 28Z"/><path class="mountain" d="M20 210L108 102L153 162L215 70L340 210Z"/><path class="trident" d="M180 204V36M180 74Q125 73 137 26Q151 48 180 50Q209 48 223 26Q235 73 180 74M153 204H207"/></svg><span class="motif-caption">कैलाश · शिव पार्वती · हर हर महादेव</span>';
    } else if (name === "ram-sita") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><circle class="sun-disc" cx="180" cy="98" r="72"/><path class="bow" d="M92 28Q210 105 92 204M92 28Q68 116 92 204"/><path class="arrow" d="M92 115L286 115M270 99L286 115L270 131"/></svg><span class="motif-caption">अयोध्या · सिया राम</span>';
    } else if (name === "ganesh") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><circle class="sun-disc" cx="180" cy="108" r="76"/><path class="lotus" d="M180 208Q108 164 142 122Q166 140 180 172Q194 140 218 122Q252 164 180 208Z"/><path class="trident" d="M140 62C156 40 204 40 220 62M180 46V122C180 144 206 146 206 128"/><circle class="moon" cx="180" cy="76" r="10"/></svg><span class="motif-caption">॥ श्री गणेशाय नमः · मंगल मूर्ति ॥</span>';
    } else if (name === "lakshmi" || name === "saraswati") {
      art = '<svg viewBox="0 0 360 240" role="presentation"><path class="lotus" d="M180 205Q95 150 132 98Q161 120 180 162Q199 120 228 98Q265 150 180 205Z"/><path class="lotus" d="M180 202Q56 176 86 119Q135 138 180 202Q225 138 274 119Q304 176 180 202Z"/><circle class="sun-disc" cx="180" cy="91" r="48"/></svg><span class="motif-caption">शुभ मंगल · दिव्य आशीर्वाद</span>';
    }
    return art ? '<div class="divine-motif motif-' + esc(name) + '" aria-hidden="true">' + art + '</div>' : "";
  }

  function sanitizeDoodleSvg(raw) {
    if (typeof window !== "undefined" && window.SHUBH_SANITIZE && typeof window.SHUBH_SANITIZE.sanitizeSvg === "function") {
      return window.SHUBH_SANITIZE.sanitizeSvg(raw);
    }
    var s = String(raw || "").trim();
    if (!s || !/^<svg\b/i.test(s)) return "";
    s = s.replace(/<(script|foreignObject|iframe|object|embed|image|style|a|use|animate|animateTransform|set|feImage)\b[\s\S]*?<\/\1>/gi, "");
    s = s.replace(/<(script|foreignObject|iframe|object|embed|image|style|a|use|animate|animateTransform|set|feImage)\b[^>]*\/?>/gi, "");
    s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    s = s.replace(/\s+(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    if (/javascript:|data:text\/html|expression\s*\(|url\s*\(/i.test(s)) return "";
    if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(s)) return "";
    return s;
  }

  function doodlesHTML(kind, customDoodle) {
    var out = "";
    var presets = {
      "celestial": [
        '<svg viewBox="0 0 80 80"><path d="M48 16a24 24 0 1 0 18 36 20 20 0 1 1-18-36z" fill="currentColor" opacity=".8"/><path d="M18 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor"/></svg>',
        '<svg viewBox="0 0 80 80"><path d="M40 8l5 22 22 5-22 5-5 22-5-22-22-5 22-5z" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>'
      ],
      "floral-vine": [
        '<svg viewBox="0 0 80 80"><path d="M12 68C28 48 44 36 66 14M28 52c10-2 16-8 18-18-10 2-16 8-18 18zM44 36c10-2 16-8 18-18-10 2-16 8-18 18z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
        '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="7" fill="currentColor"/><ellipse cx="40" cy="22" rx="7" ry="12" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="40" cy="58" rx="7" ry="12" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="22" cy="40" rx="12" ry="7" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="58" cy="40" rx="12" ry="7" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
      ],
      "peacock-dance": [
        '<svg viewBox="0 0 80 80"><path d="M40 70Q26 42 44 14Q62 32 50 56Q45 64 40 70Z" fill="none" stroke="currentColor" stroke-width="2.5"/><ellipse cx="44" cy="34" rx="7" ry="11" fill="currentColor" opacity=".65"/></svg>',
        '<svg viewBox="0 0 80 80"><path d="M16 56L64 24" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="47" r="2" fill="#fff"/><circle cx="40" cy="40" r="2" fill="#fff"/><circle cx="50" cy="33" r="2" fill="#fff"/></svg>'
      ],
      "temple-bells": [
        '<svg viewBox="0 0 80 80"><path d="M40 8v12M40 20c-14 0-16 20-20 30h40c-4-10-6-30-20-30z" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="40" cy="56" r="4" fill="currentColor"/></svg>',
        '<svg viewBox="0 0 80 80"><path d="M24 44h32c-2 14-8 20-16 20s-14-6-16-20z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M40 20c5 7 7 13 7 17a7 7 0 0 1-14 0c0-4 2-10 7-17z" fill="currentColor" opacity=".8"/></svg>'
      ],
      "floating-lotus": [
        '<svg viewBox="0 0 80 80"><path d="M40 60Q20 44 30 24Q37 32 40 46Q43 32 50 24Q60 44 40 60Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M40 60Q12 52 18 34Q30 40 40 60Q50 40 62 34Q68 52 40 60Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
        '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="18" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 4"/><circle cx="40" cy="40" r="6" fill="currentColor"/></svg>'
      ]
    };

    if (kind && presets[kind]) {
      var list = presets[kind];
      out += '<div class="moving-doodles doodle-mode-float" aria-hidden="true">' +
        list.map(function (svg, i) {
          return '<span class="doodle-item d-' + (i + 1) + '">' + svg + '</span>';
        }).join("") +
        '<span class="doodle-item d-3">' + list[0] + '</span>' +
        '<span class="doodle-item d-4">' + list[list.length - 1] + '</span>' +
      "</div>";
    }
    if (customDoodle && customDoodle.svg) {
      var safeSvg = sanitizeDoodleSvg(customDoodle.svg);
      if (safeSvg) {
        var motion = /^(float|sway|orbit|twinkle|bloom)$/.test(customDoodle.motion || "") ? customDoodle.motion : "float";
        out += '<div class="moving-doodles doodle-mode-' + motion + '" aria-hidden="true">' +
          '<span class="doodle-item d-1">' + safeSvg + '</span>' +
          '<span class="doodle-item d-2">' + safeSvg + '</span>' +
          '<span class="doodle-item d-3">' + safeSvg + '</span>' +
        "</div>";
      }
    }
    return out;
  }

  function namesHTML(names, joiner) {
    return names.map(function (n) { return '<span class="gold">' + esc(n) + "</span>"; })
      .join('<span class="joiner">' + esc(joiner) + "</span>");
  }

  /* ---------- page sections ---------- */
  function build(c) {
    var h = "";
    var whenLine = [c.dateText || (c.when ? fmtDate(c.when) : ""), c.timeText || (c.when ? fmtTime(c.when) : ""), c.place].filter(has).join(" · ");

    /* HERO */
    h += '<section class="hero" id="top">' + (c.bgfx === "off" ? "" : '<div class="hero-fx" aria-hidden="true"></div>') + motifHTML(c.motif) + doodlesHTML(c.doodles, c.customDoodle) + decorHTML(c.decor) + '<div class="hero-inner">';
    h += c.cover
      ? '<figure class="cover rise r1"><img src="' + esc(c.cover) + '" alt="' + esc(c.names.join(" and ")) + '"></figure>'
      : '<div class="rise r1">' + emblemHTML(c.emblem) + "</div>";
    if (has(c.topLine)) h += '<p class="top-line rise r1">' + txt(c.topLine) + "</p>";
    if (has(c.heroLabel)) h += '<p class="eyebrow rise r2">' + txt(c.heroLabel) + "</p>";
    if (c.names.length) h += '<h1 class="names rise r3">' + namesHTML(c.names, c.joiner) + "</h1>";
    if (has(c.heading)) h += '<p class="heading rise r4">' + txt(c.heading) + "</p>";
    if (has(whenLine)) h += '<p class="when rise r5">' + esc(whenLine) + "</p>";
    h += '</div><a class="scroll-cue" href="#details" aria-label="Scroll down">' + ICON("down") + "</a></section>";

    h += '<div id="details"></div>';

    /* COUNTDOWN */
    if (c.when && c.when.ts > Date.now() && c.countdown !== false) {
      h += '<section class="countdown band"><div class="wrap center"><p class="eyebrow">' + esc(c.countdownTitle || T("countdownTitle")) + '</p><div class="cd-grid">' +
        ["days", "hours", "minutes", "seconds"].map(function (u) {
          return '<div class="cd-box"><span class="cd-num" data-cd="' + u + '">–</span><span class="cd-lbl">' + esc(T(u)) + "</span></div>";
        }).join("") + "</div></div></section>";
    }

    /* INVITATION TEXT */
    var inv = c.invitation || {};
    if (has(c.shloka) || has(inv.hosts) || has(inv.message) || has(inv.after)) {
      h += '<section class="section paper"><div class="wrap narrow center reveal">';
      if (has(c.shloka)) h += '<p class="shloka">' + txt(c.shloka) + "</p>" + divider();
      if (has(inv.hosts)) h += '<p class="lead"><strong>' + txt(inv.hosts) + "</strong></p>";
      if (has(inv.message)) h += '<p class="lead">' + txt(inv.message) + "</p>";
      if (inv.repeatNames !== false && c.names.length) {
        h += c.names.map(function (n) { return '<p class="script-name">' + esc(n) + "</p>"; })
          .join('<p class="with">' + esc(inv.joinWord || T("withWord")) + "</p>");
      }
      if (has(inv.after)) h += '<p class="lead em">' + txt(inv.after) + "</p>";
      h += "</div></section>";
    }

    /* FAMILIES / PARTIES (groom & bride sides, parents, address) */
    if (c.parties && c.parties.length) {
      h += '<section class="section paper alt"><div class="wrap">';
      if (has(c.partiesTitle)) h += '<h2 class="title center reveal">' + esc(c.partiesTitle) + "</h2>";
      h += '<div class="parties">';
      c.parties.forEach(function (p, i) {
        if (!p || !has(p.name)) return;
        h += '<article class="party reveal" style="transition-delay:' + (i % 2) * 0.1 + 's">';
        if (has(p.role)) h += '<p class="party-role">' + esc(p.role) + "</p>";
        h += '<p class="party-name">' + esc(p.name) + "</p>";
        if (has(p.parents)) h += '<p class="party-parents">' + esc(p.lineage || "child of") + " " + txt(p.parents) + "</p>";
        if (has(p.address)) h += '<p class="party-addr">' + txt(p.address) + "</p>";
        if (has(p.phone)) {
          var ptel = String(p.phone).replace(/[^\d+]/g, "");
          h += '<a class="link" href="tel:' + esc(ptel) + '">' + ICON("phone") + esc(p.phone) + "</a>";
        }
        h += "</article>";
      });
      h += "</div></div></section>";
    }

    /* EVENTS */
    if (c.events.length) {
      h += '<section class="section paper alt"><div class="wrap"><h2 class="title center reveal">' + esc(c.eventsTitle || T("celebrations")) + "</h2>";
      if (has(c.eventsSubtitle)) h += '<p class="sub center reveal">' + txt(c.eventsSubtitle) + "</p>";
      h += '<div class="events">';
      c.events.forEach(function (ev, i) {
        var icon = ICON.has(ev.icon) ? ev.icon : ICON.guess(ev.title);
        h += '<article class="event reveal" style="transition-delay:' + (i % 4) * 0.08 + 's"><span class="event-ico c' + (i % 4) + '">' + ICON(icon) + "</span>" +
          "<h3>" + esc(ev.title) + "</h3>" +
          ([ev.date, ev.time].filter(has).length ? '<p class="event-when">' + esc([ev.date, ev.time].filter(has).join(" · ")) + "</p>" : "") +
          (has(ev.venue) ? '<p class="event-venue">' + txt(ev.venue) + "</p>" : "") +
          (has(ev.note) ? '<p class="event-note">' + txt(ev.note) + "</p>" : "") +
          (has(ev.mapLink) ? '<a class="link" href="' + esc(safeUrl(ev.mapLink)) + '" target="_blank" rel="noopener">' + ICON("pin") + "Directions</a>" : "") +
          "</article>";
      });
      h += "</div></div></section>";
    }

    /* GALLERY */
    if (c.gallery.length) {
      h += '<section class="section dark"><div class="wrap"><h2 class="title center reveal">' + esc(c.galleryTitle || T("moments")) + '</h2><div class="gallery">';
      c.gallery.forEach(function (src, i) {
        h += '<button class="g-item reveal" type="button" data-i="' + i + '" aria-label="Open photo ' + (i + 1) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>';
      });
      h += "</div></div></section>";
    }

    /* VENUE + CALENDAR + SHARE */
    var v = c.venue || {};
    var actions = "";
    if (c.when) {
      var cal = calendarLinks(c, c.when, c.pageTitle, [v.name, v.address].filter(has).join(", "));
      actions += '<a class="btn solid" href="' + esc(cal.google) + '" target="_blank" rel="noopener">' + ICON("calendar") + esc(T("gcal")) + "</a>";
      actions += '<a class="btn" href="' + cal.ics + '" download="invitation.ics">' + ICON("calendar") + esc(T("pcal")) + "</a>";
    }
    h += '<section class="section dark venue"><div class="wrap narrow center reveal">';
    if (has(v.name) || has(v.address)) {
      h += '<h2 class="title">' + esc(v.title || T("venue")) + "</h2>";
      if (has(v.name)) h += '<p class="venue-name">' + txt(v.name) + "</p>";
      if (has(v.address)) h += '<p class="venue-addr">' + txt(v.address) + "</p>";
    } else {
      h += '<h2 class="title">' + esc(T("saveDate")) + "</h2>";
      if (has(whenLine)) h += '<p class="venue-name">' + esc(whenLine) + "</p>";
    }
    /* eye-catching "open in Maps" link (opens the exact pasted location,
       or searches the venue name + address). */
    if (c.map !== "none" && (has(v.name) || has(v.address) || has(v.mapLink))) {
      var dir = has(v.mapLink) ? safeUrl(v.mapLink) : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([v.name, v.address].filter(has).join(", "));
      h += '<a class="map-link" href="' + esc(dir) + '" target="_blank" rel="noopener">' +
        '<span class="map-pin">' + ICON("pin") + "</span>" +
        '<span class="map-txt"><span class="map-main">' + esc(T("mapMain")) + "</span>" +
        '<span class="map-sub">' + esc([v.name, v.address].filter(has).join(" · ") || T("mapSub")) + "</span></span>" +
        '<span class="map-go">' + ICON("right") + "</span></a>";
    }
    if (c.when) h += '<p class="save-date">' + esc(T("saveDateNote")) + "</p>";
    h += '<div class="actions">' + actions + "</div></div></section>";

    /* RSVP (only when saved to Neon DB via ?slug= and enabled by host) */
    if (c.rsvp && c._cloudSlug) {
      h += '<section class="section paper" id="rsvp-section"><div class="wrap narrow center reveal">' +
        '<h2 class="title">' + esc(T("rsvpTitle")) + "</h2>" +
        '<p class="sub">' + esc(T("rsvpSub")) + "</p>" +
        '<form class="rsvp-card" id="rsvp-form">' +
          '<div class="rsvp-grid">' +
            '<label class="rsvp-fld"><span>' + esc(T("rsvpName")) + '</span><input id="rsvp-name" type="text" required minlength="2" maxlength="80" autocomplete="name"></label>' +
            '<label class="rsvp-fld"><span>' + esc(T("rsvpPhone")) + '</span><input id="rsvp-phone" type="tel" maxlength="30" autocomplete="tel"></label>' +
            '<label class="rsvp-fld"><span>' + esc(T("rsvpStatus")) + '</span><select id="rsvp-attending">' +
              '<option value="yes">' + esc(T("rsvpYes")) + "</option>" +
              '<option value="maybe">' + esc(T("rsvpMaybe")) + "</option>" +
              '<option value="no">' + esc(T("rsvpNo")) + "</option>" +
            "</select></label>" +
            '<label class="rsvp-fld"><span>' + esc(T("rsvpGuests")) + '</span><input id="rsvp-count" type="number" min="0" max="25" value="2"></label>' +
          "</div>" +
          '<label class="rsvp-fld"><span>' + esc(T("rsvpNote")) + '</span><input id="rsvp-note" type="text" maxlength="240"></label>' +
          '<div class="actions"><button class="btn solid" id="rsvp-submit" type="submit">' + esc(T("rsvpSubmit")) + "</button></div>" +
          '<p class="rsvp-status" id="rsvp-status" role="status" aria-live="polite"></p>' +
        "</form>" +
      "</div></section>";
    }

    /* FOOTER */
    h += '<footer class="footer"><div class="wrap narrow center">';
    if (has(c.footerTop)) h += '<p class="top-line small">' + txt(c.footerTop) + "</p>";
    if (has(c.footer)) h += '<p class="footer-msg">' + txt(c.footer) + "</p>";
    if (has(c.compliments)) h += '<p class="footer-block"><span class="eyebrow">' + esc(T("compliments")) + '</span><br>' + txt(c.compliments) + "</p>";
    if (c.contacts.length) {
      h += '<div class="contacts">' + c.contacts.map(function (p) {
        var tel = String(p.phone || "").replace(/[^\d+]/g, "");
        return '<a class="contact" href="tel:' + esc(tel) + '">' + ICON("phone") + "<span>" + esc(p.name) + (has(p.phone) ? " · " + esc(p.phone) : "") + "</span></a>";
      }).join("") + "</div>";
    }
    h += "</div></footer>";

    /* MUSIC BUTTON + LIGHTBOX + TOAST */
    if (c.music) h += '<button class="music-btn" type="button" id="music-btn" aria-label="Play music" aria-pressed="false">' + ICON("soundOff") + "</button>";
    if (c.gallery.length) {
      h += '<div class="lightbox" id="lb" role="dialog" aria-modal="true" aria-label="Photo viewer" hidden>' +
        '<button class="lb-btn lb-close" type="button" aria-label="Close">' + ICON("close") + "</button>" +
        '<button class="lb-btn lb-prev" type="button" aria-label="Previous photo">' + ICON("left") + "</button>" +
        '<img alt="">' +
        '<button class="lb-btn lb-next" type="button" aria-label="Next photo">' + ICON("right") + "</button></div>";
    }
    h += '<div class="toast" id="toast" role="status" aria-live="polite"></div>';
    h += '<button class="lang-btn" id="lang-btn" type="button">' + esc(LANG === "hi" ? T("toEnglish") : T("toHindi")) + "</button>";
    var qNow = new URLSearchParams(location.search);
    if (qNow.has("example") || qNow.has("template")) {
      h += '<a class="back-btn" href="index.html">' + ICON("left") + esc(T("allDesigns")) + "</a>";
      var custUrl = qNow.has("template")
        ? ("builder.html?template=" + encodeURIComponent(qNow.get("template")))
        : ("builder.html?type=" + encodeURIComponent(c.type || "wedding"));
      h += '<a class="customize-fab" href="' + custUrl + '">' + esc(T("customize")) + " →</a>";
    }
    return h;
  }

  function divider() {
    return '<svg class="divider" viewBox="0 0 200 20" aria-hidden="true"><path d="M0 10H80M120 10H200"/><path class="fill" d="M100 2l8 8-8 8-8-8z"/></svg>';
  }

  /* A decorated doli (palanquin) for the opening screen. */
  function doliHTML() {
    var scallops = "";
    for (var i = 0; i < 9; i++) scallops += '<path d="M' + (68 + i * 16) + ' 74q6 8 12 0" fill="none" stroke="var(--accent-soft)" stroke-width="2"/>';
    var hem = "";
    for (var j = 0; j < 6; j++) { var x = 80 + j * 17; hem += '<path d="M' + x + ' 158q8 9 16 0z" fill="#8E1C2A"/><path d="M' + (x + 8) + ' 162v9" stroke="var(--accent)" stroke-width="2"/>'; }
    var pts = [[66, 66], [84, 51], [104, 42], [130, 38], [156, 42], [176, 51], [194, 66]], garland = "";
    for (var k = 0; k < pts.length; k++) garland += '<circle cx="' + pts[k][0] + '" cy="' + pts[k][1] + '" r="3.2" fill="' + (k % 2 ? "#F5B944" : "#F58A3C") + '"/>';
    return '<div class="doli" aria-hidden="true"><svg viewBox="0 0 260 180">' +
      '<rect x="6" y="14" width="248" height="9" rx="4.5" fill="#7A4A1E"/>' +
      '<circle cx="12" cy="18" r="7" fill="#5E3714"/><circle cx="248" cy="18" r="7" fill="#5E3714"/>' +
      '<path d="M80 23V48M180 23V48" stroke="#5E3714" stroke-width="3"/>' +
      '<path d="M130 42V30" stroke="var(--accent)" stroke-width="3"/><circle cx="130" cy="26" r="6" fill="var(--accent)"/>' +
      '<path d="M130 20c3-6 0-12 0-12-2 4-3 8 0 12z" fill="#7FA657"/>' +
      '<path d="M60 74Q130 24 200 74Z" fill="var(--accent)"/>' +
      '<path d="M72 66Q130 34 188 66" fill="none" stroke="var(--accent-soft)" stroke-width="3"/>' +
      scallops +
      '<rect x="76" y="72" width="108" height="86" rx="3" fill="#B0263A"/>' +
      '<rect x="74" y="70" width="112" height="9" rx="3" fill="var(--accent)"/>' +
      '<path d="M92 82V150M110 82V152M130 82V154M150 82V152M168 82V150" stroke="#8E1C2A" stroke-width="3" opacity=".8"/>' +
      '<rect x="76" y="110" width="108" height="6" fill="var(--accent)" opacity=".9"/>' +
      hem + garland +
      "</svg></div>";
  }

  function royalGateHTML() {
    return '<div class="royal-arch" aria-hidden="true"><svg viewBox="0 0 360 120">' +
      '<path d="M10 118Q180 8 350 118" fill="none" stroke="var(--accent)" stroke-width="3"/>' +
      '<path d="M36 118Q180 28 324 118" fill="none" stroke="var(--accent-soft)" stroke-width="1.5" stroke-dasharray="4 6"/>' +
      '<path d="M180 12l7 16h-14z" fill="var(--accent)"/>' +
      '<circle cx="180" cy="34" r="7" fill="var(--accent)"/><circle cx="110" cy="54" r="4" fill="var(--accent)"/><circle cx="250" cy="54" r="4" fill="var(--accent)"/>' +
    '</svg></div>';
  }

  function bhagwanEntryHTML(motif) {
    var deityNote = motif === "shiv" ? "॥ हर हर महादेव · शिव पार्वती ॥"
      : motif === "krishna" || motif === "radha" ? "॥ श्री राधे कृष्ण ॥"
      : motif === "ram-sita" ? "॥ श्री सीताराम ॥"
      : motif === "lakshmi" ? "॥ श्री महालक्ष्म्यै नमः ॥"
      : motif === "saraswati" ? "॥ श्री सरस्वत्यै नमः ॥"
      : "॥ श्री गणेशाय नमः ॥";
    return '<div class="bhagwan-aura" aria-hidden="true">' +
      '<div class="bhagwan-halo"></div>' +
      '<p class="bhagwan-mantra" lang="sa">' + deityNote + "</p>" +
    "</div>";
  }

  function lotusGateHTML() {
    return '<div class="lotus-gate-art" aria-hidden="true"><svg viewBox="0 0 220 120">' +
      '<path class="lg-p l1" d="M110 105Q48 75 78 24Q101 38 110 76Q119 38 142 24Q172 75 110 105Z"/>' +
      '<path class="lg-p l2" d="M110 105Q14 90 36 46Q74 56 110 105Q146 56 184 46Q206 90 110 105Z"/>' +
    '</svg></div>';
  }

  var GATE_BY_TYPE = { wedding: "doli", engagement: "fade", reception: "royal-gate", anniversary: "fade", birthday: "zoom", housewarming: "unfold", babyshower: "zoom", naming: "curtain", mundan: "curtain", puja: "bhagwan", party: "zoom" };
  function gateHTML(c) {
    var g = c.gate;
    var pattern = "";
    var anim = /^(doors|curtain|unfold|fade|zoom|doli|royal-gate|bhagwan|scroll|lotus-bloom)$/.test(g.anim || "") ? g.anim : (GATE_BY_TYPE[c.type] || "doors");
    var extra = anim === "doli" ? doliHTML()
      : anim === "royal-gate" ? royalGateHTML()
      : anim === "bhagwan" ? bhagwanEntryHTML(c.motif)
      : anim === "lotus-bloom" ? lotusGateHTML()
      : "";
    return '<div class="gate gate-' + anim + '" id="gate" role="dialog" aria-modal="true" aria-label="Invitation cover">' +
      extra +
      '<div class="door l"><span class="knob"></span></div><div class="door r"><span class="knob"></span></div>' +
      '<div class="gate-card">' +
      (has(c.topLine) ? '<p class="top-line small">' + txt(c.topLine) + "</p>" : "") +
      emblemHTML(c.emblem) +
      (c.guest ? '<p class="gate-dear">' + esc(T("dear")) + esc(c.guest) + ",</p>" : "") +
      '<p class="gate-title">' + esc(g.title || c.typeDef.gateTitle) + "</p>" +
      (c.names.length ? '<p class="gate-names">' + namesHTML(c.names, c.joiner) + "</p>" : "") +
      '<button class="btn solid gate-btn" type="button" id="gate-btn">' + esc(g.button || T("openInvitation")) + "</button>" +
      pattern + "</div></div>";
  }

  function trapKeyFocus(container, e) {
    if (!container || e.key !== "Tab") return;
    var nodes = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!nodes.length) return;
    var first = nodes[0], last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- behaviour ---------- */
  var activeCleanup = null;
  function wire(c) {
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    var audio = null, musicBtn = $("#music-btn"), cdTimer = null, gateTimer = null, lbKeyHandler = null, gateKeyHandler = null;
    function setMusic(on) {
      if (!audio) return;
      if (on) { audio.play().then(function () { setBtn(true); }).catch(function () { setBtn(false); }); }
      else { audio.pause(); setBtn(false); }
    }
    function setBtn(on) {
      if (!musicBtn) return;
      musicBtn.setAttribute("aria-pressed", on ? "true" : "false");
      musicBtn.setAttribute("aria-label", on ? "Pause music" : "Play music");
      musicBtn.innerHTML = ICON(on ? "soundOn" : "soundOff");
      musicBtn.classList.toggle("on", on);
    }
    if (c.music) {
      audio = new Audio(c.music); audio.loop = true; audio.preload = "auto"; audio.volume = 0.7;
      musicBtn.addEventListener("click", function () { setMusic(audio.paused); });
    }

    var effectsStarted = false;
    function go() {
      document.body.classList.add("opened");
      if (!effectsStarted) { effectsStarted = true; window.InviteEffects.start($("#fx"), c.effects); }
      observe();
    }

    var gate = $("#gate");
    if (gate) {
      document.body.classList.add("locked");
      var btn = $("#gate-btn");
      btn.focus({ preventScroll: true });
      gateKeyHandler = function (e) {
        if (!gate.classList.contains("open")) trapKeyFocus(gate, e);
      };
      document.addEventListener("keydown", gateKeyHandler);
      btn.addEventListener("click", function () {
        if (gateKeyHandler) { document.removeEventListener("keydown", gateKeyHandler); gateKeyHandler = null; }
        setMusic(true);
        gate.classList.add("open");
        document.body.classList.remove("locked");
        go();
        var appEl = $("#app");
        if (appEl) { appEl.tabIndex = -1; appEl.focus({ preventScroll: true }); }
        gateTimer = setTimeout(function () { gate.classList.add("done"); }, 1600);
      });
    } else {
      go();
    }

    /* countdown */
    var nums = $$("[data-cd]");
    if (nums.length && c.when) {
      var tick = function () {
        var d = Math.max(0, c.when.ts - Date.now());
        var v = { days: Math.floor(d / 864e5), hours: Math.floor(d / 36e5) % 24, minutes: Math.floor(d / 6e4) % 60, seconds: Math.floor(d / 1e3) % 60 };
        nums.forEach(function (n) { var k = n.getAttribute("data-cd"); n.textContent = k === "days" ? v[k] : String(v[k]).padStart(2, "0"); });
      };
      tick(); cdTimer = setInterval(tick, 1000);
    }

    /* small status toast */
    var toast = $("#toast"), tt;
    function say(m) { toast.textContent = m; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove("show"); }, 2600); }

    /* Neon-backed guest RSVP form */
    var rsvpForm = $("#rsvp-form");
    if (rsvpForm && c._cloudSlug) {
      rsvpForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var btn = $("#rsvp-submit", rsvpForm);
        var st = $("#rsvp-status", rsvpForm);
        var guestName = ($("#rsvp-name", rsvpForm).value || "").trim();
        var phone = ($("#rsvp-phone", rsvpForm).value || "").trim();
        var attending = $("#rsvp-attending", rsvpForm).value;
        var guestCount = Number($("#rsvp-count", rsvpForm).value || 1);
        var dietaryNote = ($("#rsvp-note", rsvpForm).value || "").trim();
        if (btn.disabled || guestName.length < 2) return;
        btn.disabled = true; btn.textContent = T("rsvpSending"); st.textContent = ""; st.classList.remove("err");
        try {
          var res = await fetch("/api/rsvp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slug: c._cloudSlug,
              guestName: guestName,
              phone: phone,
              attending: attending,
              guestCount: guestCount,
              dietaryNote: dietaryNote
            })
          });
          var data = await res.json();
          if (!res.ok) throw new Error((data && data.error) || "Could not save RSVP.");
          st.textContent = data.updated ? T("rsvpUpdated") : T("rsvpSaved");
          say(st.textContent);
        } catch (err) {
          st.classList.add("err");
          st.textContent = err && err.message ? err.message : "Could not save RSVP.";
        } finally {
          btn.disabled = false; btn.textContent = T("rsvpSubmit");
        }
      });
    }

    /* language toggle — re-render in-place preserving opened state & scroll position */
    var langBtn = $("#lang-btn");
    if (langBtn) langBtn.addEventListener("click", function () {
      var nextLang = LANG === "hi" ? "en" : "hi";
      var y = window.scrollY || 0;
      if (history.replaceState) {
        var u = new URL(location.href);
        u.searchParams.set("lang", nextLang);
        if (document.body.classList.contains("opened")) u.searchParams.set("opened", "1");
        history.replaceState(null, "", u.toString());
      }
      start({ skipGate: true, langOverride: nextLang, scrollY: y });
    });


    /* gallery lightbox */
    var lb = $("#lb");
    if (lb) {
      var img = $("img", lb), idx = 0, lastFocus = null;
      var show = function (i) { idx = (i + c.gallery.length) % c.gallery.length; img.src = c.gallery[idx]; img.alt = "Photo " + (idx + 1) + " of " + c.gallery.length; };
      var open = function (i) { lastFocus = document.activeElement; show(i); lb.hidden = false; document.body.classList.add("locked"); $(".lb-close", lb).focus(); };
      var close = function () { lb.hidden = true; document.body.classList.remove("locked"); if (lastFocus) lastFocus.focus(); };
      $$(".g-item").forEach(function (b) { b.addEventListener("click", function () { open(+b.getAttribute("data-i")); }); });
      $(".lb-close", lb).addEventListener("click", close);
      $(".lb-prev", lb).addEventListener("click", function () { show(idx - 1); });
      $(".lb-next", lb).addEventListener("click", function () { show(idx + 1); });
      lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
      lbKeyHandler = function (e) {
        if (lb.hidden) return;
        trapKeyFocus(lb, e);
        if (e.key === "Escape") close();
        else if (e.key === "ArrowLeft") show(idx - 1);
        else if (e.key === "ArrowRight") show(idx + 1);
      };
      document.addEventListener("keydown", lbKeyHandler);
      var x0 = null;
      lb.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener("touchend", function (e) {
        if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      });
    }

    activeCleanup = function () {
      if (audio) { audio.pause(); audio = null; }
      if (cdTimer) clearInterval(cdTimer);
      if (gateTimer) clearTimeout(gateTimer);
      if (tt) clearTimeout(tt);
      if (lbKeyHandler) document.removeEventListener("keydown", lbKeyHandler);
      if (gateKeyHandler) document.removeEventListener("keydown", gateKeyHandler);
      if (window.InviteEffects && $("#fx") && $("#fx")._fxStop) $("#fx")._fxStop();
    };
  }

  /* reveal sections as they scroll into view */
  var observed = false;
  function observe() {
    if (observed) return; observed = true;
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- start ---------- */
  var PALETTE_VARS = { bg: "--bg", bgDeep: "--bg-deep", glow: "--glow", accent: "--accent", accentSoft: "--accent-soft", text: "--text", textSoft: "--text-soft", paper: "--paper", paper2: "--paper-2", ink: "--ink", inkAccent: "--ink-accent", inkMuted: "--ink-muted", line: "--line" };
  function applyPalette(p, style) {
    var root = document.documentElement.style;
    Object.keys(PALETTE_VARS).forEach(function (k) {
      if (p[k]) root.setProperty(PALETTE_VARS[k], p[k]);
      else root.removeProperty(PALETTE_VARS[k]);
    });
    document.body.classList.add("style-" + (style === "playful" ? "playful" : "elegant"));
    var meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute("content", p.bg);
  }

  function showProblem(msg) {
    $("#app").innerHTML = '<div class="problem"><h1>Almost there!</h1><p>' + msg + "</p></div>";
  }

  var renderToken = 0;
  async function start(opts) {
    var options = opts || {};
    var myToken = ++renderToken;
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    observed = false;
    document.body.className = "";
    var cfg = window.INVITE;
    if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) {
      showProblem("There's a small mistake in <code>config.js</code> (often a missing comma or quote). Open it, check the line you changed last, and save again.");
      return;
    }
    var typeDef = TYPES[cfg.type] || TYPES.wedding;
    var c = Object.assign({}, cfg);
    c.typeDef = typeDef;
    c.names = arr(cfg.names).filter(has);
    c.joiner = has(cfg.joiner) ? cfg.joiner : typeDef.joiner;
    c.heading = cfg.heading != null ? cfg.heading : typeDef.heading;
    c.emblem = cfg.emblem || typeDef.emblem;
    c.effects = Array.isArray(cfg.effects) ? cfg.effects : typeDef.effects;
    c.decor = Array.isArray(cfg.decor) ? cfg.decor : typeDef.decor;
    c.events = Array.isArray(cfg.events) ? cfg.events.filter(function (e) { return e && has(e.title); }) : [];
    c.contacts = Array.isArray(cfg.contacts) ? cfg.contacts.filter(function (p) { return p && (has(p.name) || has(p.phone)); }) : [];
    c.parties = Array.isArray(cfg.parties) ? cfg.parties.filter(function (p) { return p && has(p.name); }) : [];
    c.when = parseWhen(cfg.date, cfg.timezone);
    c.gate = cfg.gate === false ? null : Object.assign({}, cfg.gate || {});
    c.pageTitle = cfg.pageTitle || [c.heading, c.names.join(" " + c.joiner + " ")].filter(has).join(" · ") || "Invitation";
    var q = new URLSearchParams(location.search);
    if (options.skipGate || q.get("preview") === "open" || q.get("opened") === "1") c.gate = null;
    c.guest = (q.get("to") || "").slice(0, 80);

    var langPick = options.langOverride || q.get("lang") || cfg.lang || cfg.language || "en";
    LANG = langPick === "hi" ? "hi" : "en";
    c.lang = LANG;

    document.title = c.pageTitle;
    document.documentElement.lang = LANG;
    var palette = (typeof cfg.palette === "object" && cfg.palette) ? Object.assign({}, PALETTES[typeDef.palette], cfg.palette)
      : PALETTES[cfg.palette] || PALETTES[typeDef.palette] || PALETTES.maroon;
    applyPalette(palette, cfg.style || typeDef.style);
    if (cfg.motif) document.body.classList.add("motif-page", "motif-page-" + String(cfg.motif).replace(/[^a-z0-9-]/gi, ""));
    if (isLightColor(palette.bg) && !cfg.motif) document.body.classList.add("mode-light");
    document.body.classList.add("density-" + (cfg.density === "comfortable" ? "comfortable" : "compact"));
    var entrance = /^(rise|zoom|fade|slide|flip|drop|blur|pop|pan|tilt)$/.test(cfg.entrance || "") ? cfg.entrance : (typeDef.entrance || "rise");
    document.body.classList.add("enter-" + entrance);
    c.map = cfg.map;

    var photos = cfg.photos || {};
    var found = await Promise.all([findCover(photos.cover), findGallery(photos.gallery), findMusic(cfg.music)]);
    if (myToken !== renderToken) return;
    c.cover = found[0]; c.gallery = found[1].filter(Boolean); c.music = found[2];
    c.galleryTitle = photos.galleryTitle;

    var app = $("#app");
    app.innerHTML = build(c) + (c.gate ? gateHTML(c) : "");
    wire(c);
    if (typeof options.scrollY === "number" && options.scrollY > 0) {
      window.scrollTo(0, options.scrollY);
    }
  }

  /* Decode an invitation packed into the link (#i=… made by the builder).
     base64url( JSON ) — no server needed, the link carries everything. */
  async function decodePacked() {
    var m = /[#&]i=([^&]+)/.exec(location.hash || "");
    if (!m) return null;
    try {
      var parsed = window.SHUBH_LINK_CODEC
        ? await window.SHUBH_LINK_CODEC.decode(m[1])
        : JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/") + "====".slice(0, (4 - m[1].length % 4) % 4)))));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch (e) { return null; }
  }

  /* Load config.js — or a sample with ?example=birthday — then start */
  var problem = null;
  window.addEventListener("error", function (e) {
    if (e && e.filename && /config\.js|examples\//.test(e.filename)) problem = e.message + " (line " + e.lineno + ")";
  });

  async function boot() {
    var packed = await decodePacked();
    if (packed) {
      window.INVITE = packed;
      try { await start(); }
      catch (err) { console.error(err); showProblem("This invitation link looks damaged. Ask the host to share it again."); }
      return;
    }
    if (/[#&]i=/.test(location.hash || "")) {
      showProblem("This invitation link looks damaged. Ask the host to share it again.");
      return;
    }

    var params = new URLSearchParams(location.search);
    var slug = params.get("slug");
    if (slug && /^[a-z0-9-]+$/i.test(slug) && /^https?:$/i.test(location.protocol)) {
      try {
        var dbRes = await fetch("/api/invitations?slug=" + encodeURIComponent(slug));
        var ct = (dbRes.headers && dbRes.headers.get("content-type")) || "";
        if (dbRes.ok) {
          var dbJson = await dbRes.json();
          if (dbJson && dbJson.invitation && dbJson.invitation.config) {
            window.INVITE = Object.assign({}, dbJson.invitation.config, { _cloudSlug: dbJson.invitation.slug || slug });
            await start();
            return;
          }
        } else if (dbRes.status === 404 && /json/i.test(ct)) {
          showProblem("This short invitation link was not found or has been removed. Ask the host to share it again.");
          return;
        }
      } catch (e) {}
    }

    var templateId = params.get("template");
    if (templateId && Array.isArray(window.SHUBH_TEMPLATES)) {
      var selectedTemplate = window.SHUBH_TEMPLATES.find(function (t) { return t.id === templateId; });
      if (selectedTemplate) {
        var isCouple = ["wedding", "divine-wedding", "engagement", "anniversary"].indexOf(selectedTemplate.category) > -1;
        window.INVITE = Object.assign({}, selectedTemplate.config, {
          topLine: "॥ श्री गणेशाय नमः ॥",
          names: isCouple ? ["Aarav", "Ananya"] : ["Sharma Family"],
          heading: selectedTemplate.name,
          date: "2027-02-21T19:00",
          place: "Jaipur",
          shloka: selectedTemplate.description || "With joyful hearts, we invite you to celebrate this auspicious occasion together.",
          invitation: {
            hosts: "With the blessings of our families",
            message: "We warmly invite you and your family to grace the celebration and bless us with your presence."
          },
          events: isCouple ? [
            { title: "Mehendi", date: "Sat, 20 Feb", time: "1:00 PM", venue: "Garden Courtyard", note: "Attire: Festive green" },
            { title: "Sangeet", date: "Sat, 20 Feb", time: "7:30 PM", venue: "Grand Ballroom", note: "Music & dance evening" },
            { title: "Shubh Vivah", date: "Sun, 21 Feb", time: "7:00 PM", venue: "Royal Lawns, Jaipur", note: "Dinner to follow" }
          ] : [
            { title: selectedTemplate.name, date: "Sun, 21 Feb", time: "7:00 PM", venue: "Celebration Hall, Jaipur", note: "Followed by dinner & prasad" }
          ],
          venue: { name: "The Royal Palace", address: "Bhawani Singh Road, Jaipur" },
          photos: { cover: "none", gallery: "none" },
          music: "none",
          gate: { title: "You are warmly invited" }
        });
        try { await start(); } catch (err) { console.error(err); showProblem("This template could not be opened."); }
        return;
      }
    }
    var ex = params.get("example");
    var isExample = !!(ex && /^[a-z0-9-]+$/.test(ex));
    var src = isExample ? "examples/" + ex + ".js" : "config.js";
    try {
      await loadScript(src);
    } catch (e) {
      showProblem("Couldn't find <code>" + esc(src) + "</code>. Make sure it's next to <code>index.html</code>.");
      return;
    }
    if (problem && !window.INVITE) {
      showProblem("There's a small mistake in <code>" + esc(src) + "</code>: " + esc(problem) + ". Usually it's a missing comma or quote.");
      return;
    }
    if (isExample && window.INVITE) {
      if (!window.INVITE.photos) window.INVITE.photos = { cover: "none", gallery: "none" };
      if (!window.INVITE.music) window.INVITE.music = "none";
    }
    try {
      await start();
    } catch (err) {
      console.error(err);
      showProblem("Something went wrong while building the page: " + esc(err.message));
    }
  }

  window.addEventListener("hashchange", function () {
    if (/[#&]i=/.test(location.hash || "")) boot();
  });

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== "shubh-preview-update") return;
    if (!e.data.config || typeof e.data.config !== "object" || Array.isArray(e.data.config)) return;
    window.INVITE = e.data.config;
    start({ skipGate: true, scrollY: window.scrollY || 0 });
  });

  boot();
})();
