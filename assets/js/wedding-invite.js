/*
 * Mobile-first interactive wedding invitation page.
 * Artwork and photo slots stay as clearly marked empty frames unless real
 * file paths from the reference PDF cutouts or user uploads are supplied.
 */
(function () {
  "use strict";

  var INVITE_DATA = {
    slug: "vivek-tanya-2027",
    monogram: "V T",
    groom: "Vivek",
    bride: "Tanya",
    dateLabel: "21st Feb 2027, Sunday",
    calendar: {
      title: "Vivek & Tanya's Wedding",
      startUtc: "20270221T133000Z", // 7:00 PM IST on 21 Feb 2027
      endUtc: "20270221T180000Z",   // 11:30 PM IST on 21 Feb 2027
      timeLabel: "7:00 PM – 11:30 PM",
      details: "Join us to celebrate the wedding of Vivek & Tanya."
    },
    venue: {
      name: "Rambagh Palace",
      city: "Bhawani Singh Road, Jaipur, Rajasthan",
      shortLabel: "Rambagh Palace, Jaipur",
      mapsQuery: "Rambagh Palace, Jaipur"
    },
    shloka: "वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ । निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥",
    grandparents: [
      { names: "[Paternal Grandparents Names]", role: "Blessings from Grandfather & Grandmother" },
      { names: "[Maternal Grandparents Names]", role: "Blessings from Nana & Nani" }
    ],
    parents: [
      { names: "[Groom's Parents Names]", role: "Parents of the Groom" },
      { names: "[Bride's Parents Names]", role: "Parents of the Bride" }
    ],
    events: [
      {
        id: "mehndi",
        name: "Mehndi",
        date: "Saturday · 20 Feb 2027",
        time: "1:00 PM onwards",
        venue: "Garden Courtyard, Rambagh Palace",
        themeLabel: "Shades of green",
        colors: ["#3e5c3a", "#6e945e", "#b9cfa4"],
        art: ""
      },
      {
        id: "sangeet",
        name: "Sangeet",
        date: "Saturday · 20 Feb 2027",
        time: "7:30 PM onwards",
        venue: "Grand Ballroom, Rambagh Palace",
        themeLabel: "Jewel tones",
        colors: ["#1f4e5f", "#7a1f45", "#c59b47"],
        art: ""
      },
      {
        id: "haldi",
        name: "Haldi",
        date: "Sunday · 21 Feb 2027",
        time: "11:00 AM onwards",
        venue: "Poolside, Rambagh Palace, Jaipur",
        themeLabel: "Yellow and white",
        colors: ["#e8b923", "#f6dc74", "#fbf5e6"],
        art: ""
      },
      {
        id: "vivah",
        name: "Shubh Vivah",
        date: "Sunday · 21 Feb 2027",
        time: "7:00 PM onwards",
        venue: "Royal Lawns, Rambagh Palace, Jaipur",
        themeLabel: "Royal pastels",
        colors: ["#e8c5c8", "#d7c9e2", "#e4cc8f"],
        art: ""
      }
    ],
    // Leave src empty ("") to keep a clearly marked empty frame until photos are added.
    photos: [
      { label: "Pre-Wedding Photo 1", src: "" },
      { label: "Pre-Wedding Photo 2", src: "" },
      { label: "Pre-Wedding Photo 3", src: "" },
      { label: "Pre-Wedding Photo 4", src: "" }
    ],
    rsvp: [
      { name: "[Family Host 1]", phone: "+91 98765 00001" },
      { name: "[Family Host 2]", phone: "+91 98765 00002" },
      { name: "[Family Host 3]", phone: "+91 98765 00003" }
    ],
    // Couple's WhatsApp number with country code (digits only, e.g. 919876500000).
    whatsappNumber: "919876500000",
    // Optional extracted PDF artwork paths mapped by data-slot name.
    artwork: {}
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function buildGoogleCalendarUrl(data) {
    var d = data || INVITE_DATA;
    var c = d.calendar;
    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(c.title) +
      "&dates=" + encodeURIComponent(c.startUtc + "/" + c.endUtc) +
      "&location=" + encodeURIComponent(d.venue.shortLabel) +
      "&details=" + encodeURIComponent(c.details);
  }

  function buildGoogleMapsUrl(data) {
    var d = data || INVITE_DATA;
    var query = (d.venue && (d.venue.mapsQuery || [d.venue.name, d.venue.city].filter(Boolean).join(", "))) || "";
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
  }

  function buildWhatsAppWishUrl(guestName, message, data) {
    var d = data || INVITE_DATA;
    var phone = String(d.whatsappNumber || "").replace(/\D/g, "");
    var cleanName = String(guestName || "").trim();
    var cleanMsg = String(message || "").trim();
    var text = "Wedding Wishes for " + d.groom + " & " + d.bride + "\n" +
      "\"" + cleanMsg + "\"\n— " + cleanName;
    return "https://wa.me/" + phone + "?text=" + encodeURIComponent(text);
  }

  function buildIcsHref(data) {
    var d = data || INVITE_DATA;
    var c = d.calendar;
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//shubh-nimantran//wedding-invite//EN",
      "BEGIN:VEVENT",
      "UID:vt-wedding-2027@shubh-nimantran",
      "DTSTART:" + c.startUtc,
      "DTEND:" + c.endUtc,
      "SUMMARY:" + c.title,
      "LOCATION:" + d.venue.shortLabel,
      "DESCRIPTION:" + c.details,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(lines);
  }

  /* ---------------- Rose & Lotus Petal Burst (7 seconds) ---------------- */
  var petalAnimId = null;
  function launchPetals(durationMs) {
    var canvas = $("#petal-canvas");
    if (!canvas || !canvas.getContext) return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var colors = [
      { fill: "#c95b6e", kind: "rose" },
      { fill: "#e48c9c", kind: "rose" },
      { fill: "#f4c2ce", kind: "lotus" },
      { fill: "#e9a5b8", kind: "lotus" },
      { fill: "#d9a95b", kind: "lotus" }
    ];

    function rand(a, b) { return a + Math.random() * (b - a); }
    function makePetal(immediateOnScreen) {
      var tone = colors[(Math.random() * colors.length) | 0];
      return {
        x: rand(0, w),
        // Start several petals already inside the upper viewport at t=0 so the burst feels instant.
        y: immediateOnScreen ? rand(10, h * 0.42) : rand(-60, -8),
        size: rand(7, 13),
        vy: rand(1.4, 2.7),
        vx: rand(-0.45, 0.45),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-0.04, 0.04),
        phase: rand(0, Math.PI * 2),
        fill: tone.fill,
        kind: tone.kind,
        alpha: rand(0.72, 0.96)
      };
    }

    var petals = [];
    for (var i = 0; i < 42; i++) {
      petals.push(makePetal(i < 18));
    }

    var startAt = performance.now();
    var spawnUntil = startAt + (durationMs || 7000);
    if (petalAnimId) cancelAnimationFrame(petalAnimId);

    function drawPetal(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      if (p.kind === "lotus") {
        ctx.moveTo(0, -p.size * 1.15);
        ctx.quadraticCurveTo(p.size * 0.72, -p.size * 0.15, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.72, -p.size * 0.15, 0, -p.size * 1.15);
      } else {
        ctx.moveTo(0, -p.size * 0.9);
        ctx.bezierCurveTo(p.size * 0.95, -p.size * 0.65, p.size * 0.85, p.size * 0.65, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.65, -p.size * 0.95, -p.size * 0.65, 0, -p.size * 0.9);
      }
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      ctx.clearRect(0, 0, w, h);
      var canSpawn = now < spawnUntil;
      for (var j = petals.length - 1; j >= 0; j--) {
        var p = petals[j];
        p.phase += 0.035;
        p.x += p.vx + Math.sin(p.phase) * 0.75;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > h + 28) {
          if (canSpawn) petals[j] = makePetal(false);
          else { petals.splice(j, 1); continue; }
        }
        drawPetal(p);
      }
      if (petals.length) {
        petalAnimId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        petalAnimId = null;
      }
    }

    petalAnimId = requestAnimationFrame(frame);
  }

  /* ---------------- Render Static Data & Empty Frames ---------------- */
  function hydrateContent() {
    $("#monogram-text").textContent = INVITE_DATA.monogram;
    $("#groom-name").textContent = INVITE_DATA.groom;
    $("#bride-name").textContent = INVITE_DATA.bride;
    $("#wedding-date-label").textContent = INVITE_DATA.dateLabel;
    $("#scroll-venue-label").textContent = INVITE_DATA.venue.shortLabel;
    $("#families-couple").textContent = INVITE_DATA.groom + " & " + INVITE_DATA.bride;
    var coupleTag = ("FOR " + INVITE_DATA.groom + " & " + INVITE_DATA.bride).toUpperCase();
    var wishesEyebrow = $("#wishes-eyebrow");
    if (wishesEyebrow) wishesEyebrow.textContent = coupleTag;
    var albumEyebrow = $("#album-eyebrow");
    if (albumEyebrow) albumEyebrow.textContent = coupleTag;
    $("#venue-title").textContent = INVITE_DATA.venue.name;
    $("#venue-city").textContent = INVITE_DATA.venue.city;
    $("#maps-btn").href = buildGoogleMapsUrl(INVITE_DATA);

    // Populate optional artwork cutouts only when real paths are provided.
    $$("[data-slot]").forEach(function (el) {
      var key = el.getAttribute("data-slot");
      var src = INVITE_DATA.artwork[key];
      if (src) el.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(key) + '">';
    });

    // 1. Word-by-word shloka spans
    var shlokaEl = $("#shloka-words");
    shlokaEl.innerHTML = INVITE_DATA.shloka.split(/\s+/).map(function (word, idx) {
      return '<span class="shloka-word" style="transition-delay:' + (idx * 110) + 'ms">' + esc(word) + "</span>";
    }).join(" ");

    // 3. Grandparents
    $("#grandparents-list").innerHTML = INVITE_DATA.grandparents.map(function (g) {
      return '<div class="person-group"><p class="person-name">' + esc(g.names) + '</p><p class="person-role">' + esc(g.role) + "</p></div>";
    }).join("");

    // 4. Parents
    $("#parents-block").innerHTML = INVITE_DATA.parents.map(function (p) {
      return '<div class="person-group"><p class="person-name">' + esc(p.names) + '</p><p class="person-role">' + esc(p.role) + "</p></div>";
    }).join("");

    // 5. Celebrations swipe cards
    var eventsRow = $("#events-row");
    eventsRow.innerHTML = INVITE_DATA.events.map(function (ev, idx) {
      var dots = ev.colors.map(function (c) {
        return '<span class="theme-dot" style="background:' + esc(c) + '"></span>';
      }).join("");
      var artHtml = ev.art
        ? '<div class="empty-art empty-art--event"><img src="' + esc(ev.art) + '" alt="' + esc(ev.name) + '"></div>'
        : '<div class="empty-art empty-art--event"><span class="empty-tag">EMPTY ART FRAME · ' + esc(ev.name) + ' Art (from Reference PDF)</span></div>';

      return (
        '<div class="event-slide">' +
          '<button type="button" class="event-card" data-event-idx="' + idx + '">' +
            artHtml +
            '<div class="event-meta">' +
              '<p class="event-date">' + esc(ev.date) + "</p>" +
              '<h3 class="event-title">' + esc(ev.name) + "</h3>" +
              '<p class="event-time">' + esc(ev.time) + "</p>" +
              '<p class="event-venue">' + esc(ev.venue) + "</p>" +
            "</div>" +
            '<span class="theme-pill"><span>Colour theme</span><span class="theme-dots">' + dots + "</span></span>" +
          "</button>" +
          '<p class="dress-code-note"><span class="dress-code-label">Dress code:</span>' + esc(ev.themeLabel) + "</p>" +
        "</div>"
      );
    }).join("");

    // 6. Pre-wedding shoot swipe cards (empty frames when no uploads are configured)
    $("#photos-row").innerHTML = INVITE_DATA.photos.map(function (ph) {
      var inner = ph.src
        ? '<img src="' + esc(ph.src) + '" alt="' + esc(ph.label) + '">'
        : '<span class="empty-tag">EMPTY PHOTO FRAME · ' + esc(ph.label) + '<br><small>Add your uploaded pre-wedding photo here</small></span>';
      return '<div class="photo-card"><div class="empty-art empty-art--photo">' + inner + "</div></div>";
    }).join("");

    // 7. RSVP list
    $("#rsvp-list").innerHTML = INVITE_DATA.rsvp.map(function (r) {
      var tel = r.phone.replace(/[^\d+]/g, "");
      return (
        '<div class="rsvp-row">' +
          '<p class="rsvp-name">' + esc(r.name) + "</p>" +
          '<a class="rsvp-phone" href="tel:' + esc(tel) + '">' + esc(r.phone) + "</a>" +
        "</div>"
      );
    }).join("");
  }

  /* ---------------- Modal Helpers ---------------- */
  var lastModalTrigger = null;
  function openModal(html) {
    var modalBackdrop = $("#modal-backdrop");
    var modalBody = $("#modal-body");
    if (!modalBackdrop || !modalBody) return;
    lastModalTrigger = document.activeElement;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    $("#modal-close").focus();
  }

  function closeModal() {
    var modalBackdrop = $("#modal-backdrop");
    var modalBody = $("#modal-body");
    if (!modalBackdrop || !modalBody) return;
    modalBackdrop.hidden = true;
    modalBody.innerHTML = "";
    if (lastModalTrigger && lastModalTrigger.isConnected && typeof lastModalTrigger.focus === "function") {
      lastModalTrigger.focus();
    }
    lastModalTrigger = null;
  }

  function openEventFullscreen(ev) {
    var dots = ev.colors.map(function (c) {
      return '<span class="theme-dot" style="background:' + esc(c) + '"></span>';
    }).join("");
    var artHtml = ev.art
      ? '<div class="empty-art empty-art--event"><img src="' + esc(ev.art) + '" alt="' + esc(ev.name) + '"></div>'
      : '<div class="empty-art empty-art--event"><span class="empty-tag">EMPTY ART FRAME · ' + esc(ev.name) + ' Art (from Reference PDF)</span></div>';

    openModal(
      '<div class="modal-stack">' +
        '<p class="eyebrow">THE CELEBRATIONS</p>' +
        '<h2 class="section-title" id="modal-title">' + esc(ev.name) + "</h2>" +
        artHtml +
        '<p class="event-date">' + esc(ev.date) + "</p>" +
        '<p class="event-time">' + esc(ev.time) + "</p>" +
        '<p class="event-venue">' + esc(ev.venue) + "</p>" +
        '<span class="theme-pill"><span>Colour theme</span><span class="theme-dots">' + dots + "</span></span>" +
        '<p class="theme-caption">' + esc(ev.themeLabel) + "</p>" +
      "</div>"
    );
  }

  function openCalendarModal() {
    var gUrl = buildGoogleCalendarUrl(INVITE_DATA);
    var icsUrl = buildIcsHref(INVITE_DATA);
    openModal(
      '<div class="modal-stack">' +
        '<p class="eyebrow">SAVE THE DATE</p>' +
        '<h2 class="section-title" id="modal-title">' + esc(INVITE_DATA.calendar.title) + "</h2>" +
        '<p class="event-date">' + esc(INVITE_DATA.dateLabel) + "</p>" +
        '<p class="event-time">' + esc(INVITE_DATA.calendar.timeLabel) + "</p>" +
        '<p class="event-venue">' + esc(INVITE_DATA.venue.shortLabel) + "</p>" +
        '<a class="gold-btn" href="' + esc(gUrl) + '" target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>' +
        '<a class="outline-btn" href="' + esc(icsUrl) + '" download="wedding-invite.ics">Download phone calendar (.ics)</a>' +
      "</div>"
    );
  }

  /* ---------------- Swipe Row Dots & Arrows ---------------- */
  function setupCarousel(rowId, dotsId) {
    var row = $("#" + rowId);
    var dotsEl = $("#" + dotsId);
    if (!row || !dotsEl) return;
    var items = Array.prototype.slice.call(row.children);
    dotsEl.innerHTML = items.map(function (_, i) {
      return '<span class="dot' + (i === 0 ? " active" : "") + '"></span>';
    }).join("");
    var dots = $$(".dot", dotsEl);

    function syncDots() {
      var center = row.scrollLeft + row.clientWidth / 2;
      var best = 0, bestDist = Infinity;
      items.forEach(function (item, idx) {
        var mid = item.offsetLeft + item.offsetWidth / 2;
        var d = Math.abs(mid - center);
        if (d < bestDist) { bestDist = d; best = idx; }
      });
      dots.forEach(function (dot, i) { dot.classList.toggle("active", i === best); });
    }

    row.addEventListener("scroll", syncDots, { passive: true });
  }

  function bindInteractions() {
    var scrollCard = $("#paper-scroll");
    var scrollTrigger = $("#scroll-trigger");
    var scrollOpen = $("#scroll-open-body");

    if (scrollTrigger && scrollCard) {
      scrollTrigger.addEventListener("click", function () {
        scrollCard.setAttribute("data-open", "true");
        scrollTrigger.setAttribute("aria-expanded", "true");
        if (scrollOpen) scrollOpen.setAttribute("aria-hidden", "false");
        launchPetals(7000);
      });
    }

    var dateBtn = $("#date-cal-btn");
    if (dateBtn) dateBtn.addEventListener("click", openCalendarModal);

    $("#events-row").addEventListener("click", function (e) {
      var card = e.target.closest("[data-event-idx]");
      if (!card) return;
      var ev = INVITE_DATA.events[Number(card.getAttribute("data-event-idx"))];
      if (ev) openEventFullscreen(ev);
    });

    $$(".nav-arrow").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var row = $("#" + btn.getAttribute("data-target"));
        if (!row) return;
        var dir = Number(btn.getAttribute("data-dir")) || 1;
        var step = row.clientWidth * 0.82;
        row.scrollBy({ left: dir * step, behavior: "smooth" });
      });
    });

    var modalBackdrop = $("#modal-backdrop");
    $("#modal-close").addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", function (e) {
      if (e.target === modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modalBackdrop.hidden) closeModal();
    });

    setupCarousel("events-row", "events-dots");
    setupCarousel("photos-row", "photos-dots");

    var wishesForm = $("#wishes-form");
    var neonWishesReady = false;
    var urlSlug = (typeof URLSearchParams === "function") ? new URLSearchParams(location.search).get("slug") : "";
    if (urlSlug && /^[a-z0-9-]+$/i.test(urlSlug)) {
      INVITE_DATA.slug = urlSlug.toLowerCase();
    }
    if (typeof fetch === "function" && /^https?:$/i.test(location.protocol) && !/\.github\.io$/i.test(location.hostname)) {
      fetch("/api/health")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (h) {
          if (!h || !h.neonConfigured) return;
          neonWishesReady = true;
          var invPromise = (urlSlug && /^[a-z0-9-]+$/i.test(urlSlug))
            ? fetch("/api/invitations?slug=" + encodeURIComponent(INVITE_DATA.slug))
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (invData) {
                var cfg = invData && invData.invitation && invData.invitation.config;
                if (!cfg) return;
                if (Array.isArray(cfg.names) && cfg.names.length >= 2) {
                  INVITE_DATA.groom = cfg.names[0];
                  INVITE_DATA.bride = cfg.names[1];
                  INVITE_DATA.monogram = (cfg.names[0][0] || "V") + " " + (cfg.names[1][0] || "T");
                  hydrateContent();
                }
              })
              .catch(function () {})
            : Promise.resolve();
          return invPromise.then(function () {
            return fetch("/api/wishes?slug=" + encodeURIComponent(INVITE_DATA.slug || "default"))
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (data) {
                var feedEl = $("#wishes-feed");
                if (!feedEl || !data || !Array.isArray(data.wishes)) return;
                data.wishes.forEach(function (w) {
                  var note = document.createElement("div");
                  note.className = "wish-note";
                  note.innerHTML = '<p class="wish-note-msg">"' + esc(w.message) + '"</p><p class="wish-note-by">' + esc(w.guest_name) + "</p>";
                  feedEl.appendChild(note);
                });
              });
          });
        })
        .catch(function () {});
    }

    if (wishesForm) {
      wishesForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var nameIn = $("#wish-name");
        var msgIn = $("#wish-message");
        var errEl = $("#wish-err");
        var feedEl = $("#wishes-feed");
        var guestName = nameIn.value.trim();
        var msgText = msgIn.value.trim();
        if (!guestName || !msgText) {
          errEl.textContent = "Please enter your name and wishes before sending.";
          return;
        }
        errEl.textContent = "";

        if (feedEl) {
          var note = document.createElement("div");
          note.className = "wish-note";
          note.innerHTML = '<p class="wish-note-msg">"' + esc(msgText) + '"</p><p class="wish-note-by">' + esc(guestName) + "</p>";
          feedEl.prepend(note);
        }

        if (neonWishesReady && typeof fetch === "function") {
          fetch("/api/wishes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug: INVITE_DATA.slug || "default", guestName: guestName, message: msgText })
          }).catch(function () {});
        }

        var waUrl = buildWhatsAppWishUrl(guestName, msgText, INVITE_DATA);
        window.open(waUrl, "_blank", "noopener,noreferrer");
        wishesForm.reset();
      });
    }

    var albumInput = $("#album-file-input");
    var albumDrop = $("#album-dropzone");
    var albumGrid = $("#album-grid");
    var progressWrap = $("#album-progress-wrap");
    var progressFill = $("#album-progress-fill");
    var progressText = $("#album-progress-text");

    function handleAlbumFiles(fileList) {
      var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
        return f && /^image\//i.test(f.type);
      });
      if (!files.length || !albumGrid) return;

      var completed = 0;
      if (progressWrap) progressWrap.hidden = false;
      if (progressFill) progressFill.style.width = "0%";
      if (progressText) progressText.textContent = "Uploading 0 of " + files.length + " photos…";

      files.forEach(function (file) {
        var thumb = document.createElement("div");
        thumb.className = "album-thumb";
        thumb.innerHTML =
          '<img alt="' + esc(file.name) + '">' +
          '<span class="album-tick" aria-label="Uploaded">✓</span>' +
          '<div class="album-item-bar"><div class="album-item-fill"></div></div>';
        albumGrid.prepend(thumb);

        var imgEl = $("img", thumb);
        var itemFill = $(".album-item-fill", thumb);
        var reader = new FileReader();

        reader.onprogress = function (evt) {
          if (evt.lengthComputable && itemFill) {
            itemFill.style.width = Math.min(95, Math.round((evt.loaded / evt.total) * 95)) + "%";
          }
        };

        reader.onload = function () {
          if (imgEl) imgEl.src = reader.result;
          setTimeout(function () {
            if (itemFill) itemFill.style.width = "100%";
            thumb.classList.add("done");
            completed++;
            var pct = Math.round((completed / files.length) * 100);
            if (progressFill) progressFill.style.width = pct + "%";
            if (progressText) {
              progressText.textContent = completed === files.length
                ? "Added " + completed + " photo" + (completed === 1 ? "" : "s") + " ✓"
                : "Uploading " + completed + " of " + files.length + " photos…";
            }
          }, 180);
        };

        reader.readAsDataURL(file);
      });
    }

    if (albumInput) {
      albumInput.addEventListener("change", function () {
        handleAlbumFiles(albumInput.files);
        albumInput.value = "";
      });
    }

    if (albumDrop) {
      ["dragenter", "dragover"].forEach(function (evtName) {
        albumDrop.addEventListener(evtName, function (e) {
          e.preventDefault();
          albumDrop.classList.add("is-dragover");
        });
      });
      ["dragleave", "drop"].forEach(function (evtName) {
        albumDrop.addEventListener(evtName, function (e) {
          e.preventDefault();
          albumDrop.classList.remove("is-dragover");
        });
      });
      albumDrop.addEventListener("drop", function (e) {
        if (e.dataTransfer && e.dataTransfer.files) handleAlbumFiles(e.dataTransfer.files);
      });
    }
  }

  /* ---------------- Scroll-into-view Reveal ---------------- */
  function setupScrollReveal() {
    var cards = $$(".card");
    function revealCard(card) {
      card.classList.add("is-visible");
      if (card.id === "sec-ganesh") {
        $$(".shloka-word", card).forEach(function (w) { w.classList.add("in"); });
      }
    }

    if (typeof IntersectionObserver !== "function") {
      cards.forEach(revealCard);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          revealCard(entry.target);
        }
      });
    }, { threshold: 0.25 });

    cards.forEach(function (card) { io.observe(card); });
    if (cards[0]) revealCard(cards[0]);
  }

  if (typeof document !== "undefined") {
    hydrateContent();
    bindInteractions();
    setupScrollReveal();
  }

  if (typeof window !== "undefined") {
    window.SHUBH_WEDDING_INVITE = {
      INVITE_DATA: INVITE_DATA,
      buildGoogleCalendarUrl: buildGoogleCalendarUrl,
      buildIcsHref: buildIcsHref,
      buildGoogleMapsUrl: buildGoogleMapsUrl,
      buildWhatsAppWishUrl: buildWhatsAppWishUrl
    };
  }
})();
