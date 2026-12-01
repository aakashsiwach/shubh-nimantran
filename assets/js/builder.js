/*
 * Shubh Invite — Builder (Phase 1, free & serverless).
 *
 * Lets a host create one event "set" (e.g. a Wedding) that contains several
 * sub-invitations (Sagai, Haldi, Mehndi, Shaadi …), fill a form for each,
 * preview it live, and share it as a link. The invitation data is packed
 * INTO the link (#i=…), so no server or database is needed. Everything the
 * host saves lives in this browser (localStorage) until Phase 2 adds accounts.
 */
(function () {
  "use strict";

  /* ============================ storage ============================ */
  var USER_KEY = "shubh.user.v1";
  var DATA_KEY = "shubh.projects.v1";

  function readJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* ============================ helpers ============================ */
  function has(v) { return v != null && String(v).trim() !== ""; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function setPath(obj, path, val) {
    var parts = path.split("."), o = obj;
    for (var i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = val;
  }

  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  /* ---- pack invitation data into a URL-safe string (matches app.js) ---- */
  async function pack(obj) { return window.SHUBH_LINK_CODEC.encode(obj); }
  function pageURL(page, hashKey, packed) {
    var base = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, page);
    return base + "#" + hashKey + "=" + packed;
  }
  function copyLink(url) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(
        function () { toast("Link copied — paste it on WhatsApp"); },
        function () { shareFallback(url); }
      );
    } else { shareFallback(url); }
  }
  function shareFallback(url) {
    window.open("https://wa.me/?text=" + encodeURIComponent(url), "_blank", "noopener");
  }

  /* ============================ catalog ============================ */
  // Event categories the host picks first.
  var GROUPS = {
    marriage:   { label: "Marriage / Wedding", emoji: "💍", subs: ["roka", "sagai", "tilak", "haldi", "mehndi", "sangeet", "shaadi", "reception", "custom"] },
    birthday:   { label: "Birthday",           emoji: "🎂", subs: ["birthday", "custom"] },
    party:      { label: "Party",              emoji: "🎉", subs: ["party", "custom"] },
    pooja:      { label: "Pooja / Katha",      emoji: "🪔", subs: ["puja", "satyanarayan", "custom"] },
    babyshower: { label: "Baby & Kids",        emoji: "🍼", subs: ["babyshower", "naming", "mundan", "custom"] },
    housewarming:{ label: "Housewarming",      emoji: "🏠", subs: ["griha", "custom"] },
    custom:     { label: "Custom",             emoji: "✨", subs: ["custom"] }
  };

  // Each sub-invitation: which form (schema), which renderer type, default
  // heading, and which family of visual templates it can use.
  var SUBS = {
    roka:        { label: "Roka",               schema: "couple", type: "engagement",  heading: "Roka Ceremony",      gate: "You are invited to the Roka of",       family: "couple" },
    sagai:       { label: "Sagai / Engagement", schema: "couple", type: "engagement",  heading: "Sagai",              gate: "You are invited to the engagement of", family: "rose" },
    tilak:       { label: "Tilak",              schema: "couple", type: "wedding",     heading: "Tilak Ceremony",     gate: "You are invited to the Tilak of",      family: "couple" },
    haldi:       { label: "Haldi",              schema: "couple", type: "mundan",      heading: "Haldi Ceremony",     gate: "You are invited to the Haldi of",      family: "haldi" },
    mehndi:      { label: "Mehndi",             schema: "couple", type: "housewarming",heading: "Mehndi Ceremony",    gate: "You are invited to the Mehndi of",     family: "mehndi" },
    sangeet:     { label: "Sangeet",            schema: "couple", type: "party",       heading: "Sangeet Night",      gate: "You are invited to the Sangeet of",    family: "party" },
    shaadi:      { label: "Shaadi / Wedding",   schema: "couple", type: "wedding",     heading: "Shubh Vivah",        gate: "You are invited to the wedding of",    family: "couple" },
    reception:   { label: "Reception",          schema: "couple", type: "reception",   heading: "Wedding Reception",  gate: "You are invited to the reception of",  family: "royal" },
    birthday:    { label: "Birthday",           schema: "single", type: "birthday",    heading: "Birthday Party",     gate: "You're invited to celebrate",          family: "party" },
    party:       { label: "Party",              schema: "single", type: "party",       heading: "Celebration",        gate: "You're invited",                       family: "party" },
    puja:        { label: "Puja",               schema: "single", type: "puja",        heading: "Puja & Prasad",      gate: "You are invited to the Puja of",       family: "puja" },
    satyanarayan:{ label: "Satyanarayan Katha", schema: "single", type: "puja",        heading: "Satyanarayan Katha", gate: "You are invited to the Katha of",      family: "puja" },
    griha:       { label: "Griha Pravesh",      schema: "single", type: "housewarming",heading: "Griha Pravesh",      gate: "You are invited to the Griha Pravesh of", family: "couple" },
    babyshower:  { label: "Godh Bharai",        schema: "single", type: "babyshower",  heading: "Godh Bharai",        gate: "You're invited to the baby shower of", family: "party" },
    naming:      { label: "Naamkaran",          schema: "single", type: "naming",      heading: "Naamkaran Ceremony", gate: "You're invited to the naming ceremony of", family: "party" },
    mundan:      { label: "Mundan",             schema: "single", type: "mundan",      heading: "Mundan Sanskar",     gate: "You are invited to the Mundan of",     family: "puja" },
    custom:      { label: "Custom",             schema: "single", type: "party",       heading: "Celebration",        gate: "",                                     family: "party" }
  };

  // Hindi default heading (h) + opening title (g) for each occasion. Used when
  // the host picks Hindi and hasn't typed their own heading.
  var HI = {
    roka:        { h: "रोका समारोह",        g: "आप रोका समारोह में सादर आमंत्रित हैं" },
    sagai:       { h: "सगाई समारोह",        g: "आप सगाई समारोह में सादर आमंत्रित हैं" },
    tilak:       { h: "तिलक समारोह",        g: "आप तिलक समारोह में सादर आमंत्रित हैं" },
    haldi:       { h: "हल्दी समारोह",       g: "आप हल्दी समारोह में सादर आमंत्रित हैं" },
    mehndi:      { h: "मेहंदी समारोह",      g: "आप मेहंदी समारोह में सादर आमंत्रित हैं" },
    sangeet:     { h: "संगीत संध्या",       g: "आप संगीत संध्या में सादर आमंत्रित हैं" },
    shaadi:      { h: "शुभ विवाह",          g: "आप विवाह समारोह में सादर आमंत्रित हैं" },
    reception:   { h: "विवाह स्वागत समारोह", g: "आप स्वागत समारोह में सादर आमंत्रित हैं" },
    birthday:    { h: "जन्मदिन समारोह",     g: "आप सादर आमंत्रित हैं" },
    party:       { h: "उत्सव",              g: "आप सादर आमंत्रित हैं" },
    puja:        { h: "पूजा एवं प्रसाद",     g: "आप पूजा में सादर आमंत्रित हैं" },
    satyanarayan:{ h: "सत्यनारायण कथा",     g: "आप कथा में सादर आमंत्रित हैं" },
    griha:       { h: "गृह प्रवेश",         g: "आप गृह प्रवेश में सादर आमंत्रित हैं" },
    babyshower:  { h: "गोद भराई",           g: "आप गोद भराई में सादर आमंत्रित हैं" },
    naming:      { h: "नामकरण संस्कार",     g: "आप नामकरण संस्कार में सादर आमंत्रित हैं" },
    mundan:      { h: "मुंडन संस्कार",      g: "आप मुंडन संस्कार में सादर आमंत्रित हैं" }
  };

  // Visual templates (palette + animations) shown after choosing a sub.
  var TEMPLATES = {
    couple: [
      { id: "maroon",  label: "Royal Maroon",  palette: "maroon",  style: "elegant", effects: ["petals"],           decor: ["toran", "bells", "mandala", "diyas"], emblem: "om" },
      { id: "emerald", label: "Emerald Gold",  palette: "emerald", style: "elegant", effects: ["petals"],           decor: ["toran", "bells", "diyas"],            emblem: "kalash" },
      { id: "rose",    label: "Rose Blush",    palette: "rose",    style: "elegant", effects: ["petals", "hearts"], decor: ["toran", "mandala"],                   emblem: "ring" },
      { id: "royal",   label: "Royal Blue",    palette: "royal",   style: "elegant", effects: ["sparkles"],         decor: ["mandala"],                            emblem: "glass" },
      { id: "sunset",  label: "Sunset Gold",   palette: "sunset",  style: "elegant", effects: ["petals", "sparkles"], decor: ["toran", "mandala"],                 emblem: "om" },
      { id: "grape",   label: "Grape Royal",   palette: "grape",   style: "elegant", effects: ["sparkles"],         decor: ["mandala"],                            emblem: "sparkle" },
      { id: "night",   label: "Midnight Gold", palette: "night",   style: "elegant", effects: ["sparkles"],         decor: ["mandala"],                            emblem: "sparkle" }
    ],
    rose: [
      { id: "rose",    label: "Rose Blush",    palette: "rose",    style: "elegant", effects: ["petals", "hearts"], decor: ["toran", "mandala"], emblem: "ring" },
      { id: "blush",   label: "Soft Blush",    palette: "blush",   style: "playful", effects: ["hearts", "bubbles"],decor: ["bunting"],          emblem: "heart" },
      { id: "fiesta",  label: "Fiesta Pink",   palette: "fiesta",  style: "playful", effects: ["hearts", "confetti"], decor: ["bunting"],        emblem: "heart" },
      { id: "maroon",  label: "Royal Maroon",  palette: "maroon",  style: "elegant", effects: ["petals"],           decor: ["toran", "mandala"], emblem: "om" }
    ],
    haldi: [
      { id: "saffron", label: "Haldi Yellow",  palette: "saffron", style: "playful", effects: ["petals", "sparkles"], decor: ["bunting", "toran"], emblem: "sun" },
      { id: "sunset",  label: "Sunset Haldi",  palette: "sunset",  style: "playful", effects: ["petals", "sparkles"], decor: ["bunting", "toran"], emblem: "sun" },
      { id: "emerald", label: "Marigold Gold", palette: "emerald", style: "playful", effects: ["petals"],             decor: ["toran", "bells"],   emblem: "leaf" }
    ],
    mehndi: [
      { id: "emerald", label: "Mehndi Green",  palette: "emerald", style: "playful", effects: ["petals"],           decor: ["bunting", "toran"], emblem: "leaf" },
      { id: "saffron", label: "Festive Gold",  palette: "saffron", style: "playful", effects: ["petals", "sparkles"],decor: ["bunting"],          emblem: "sun" }
    ],
    party: [
      { id: "party",   label: "Purple Confetti", palette: "party",   style: "playful", effects: ["confetti", "balloons"], decor: ["bunting"], emblem: "cake" },
      { id: "sunset",  label: "Sunset Fiesta",   palette: "sunset",  style: "playful", effects: ["confetti", "hearts"],   decor: ["bunting"], emblem: "cake" },
      { id: "tropical",label: "Tropical Pop",    palette: "tropical",style: "playful", effects: ["bubbles", "confetti"],  decor: ["bunting"], emblem: "star" },
      { id: "grape",   label: "Grape Soda",      palette: "grape",   style: "playful", effects: ["confetti", "balloons"], decor: ["bunting"], emblem: "star" },
      { id: "fiesta",  label: "Magenta Night",   palette: "fiesta",  style: "playful", effects: ["sparkles", "confetti"], decor: ["bunting"], emblem: "sparkle" },
      { id: "night",   label: "Night Sparkle",   palette: "night",   style: "elegant", effects: ["sparkles", "confetti"], decor: [],          emblem: "sparkle" },
      { id: "sky",     label: "Sky Blue",        palette: "sky",     style: "playful", effects: ["sparkles", "bubbles"],  decor: ["bunting"], emblem: "star" }
    ],
    puja: [
      { id: "saffron", label: "Saffron Diya",   palette: "saffron", style: "elegant", effects: ["petals", "sparkles"], decor: ["toran", "bells", "diyas", "mandala"], emblem: "diya" },
      { id: "maroon",  label: "Temple Maroon",  palette: "maroon",  style: "elegant", effects: ["petals"],             decor: ["toran", "bells", "mandala", "diyas"], emblem: "om" }
    ],
    royal: [
      { id: "royal",   label: "Royal Reception", palette: "royal", style: "elegant", effects: ["sparkles"], decor: ["mandala"], emblem: "glass" },
      { id: "night",   label: "Midnight Gold",   palette: "night", style: "elegant", effects: ["sparkles"], decor: ["mandala"], emblem: "sparkle" }
    ]
  };
  // Two unified themes offered for EVERY invitation, so a whole set looks
  // consistent whichever events it contains.
  var UNIVERSAL = [
    { id: "redpink",   label: "Red & Pink (Traditional)", palette: "redcream", style: "elegant", effects: ["petals"], decor: ["arch", "florals"], emblem: "ganesh", cover: "assets/couple-photo.jpg" },
    { id: "cream",     label: "Cream & Gold",  palette: "ivory",   style: "elegant", effects: ["petals"],             decor: ["arch", "florals"],                      emblem: "ganesh" },
    { id: "royalarch", label: "Royal Arch",    palette: "maroon",  style: "elegant", effects: ["petals"],             decor: ["arch", "florals", "diyas"],             emblem: "ganesh" },
    { id: "pastel",    label: "Pastel Minimal",palette: "pearl",   style: "elegant", effects: [],                     decor: ["florals"],                              emblem: "ring" },
    { id: "floral",    label: "Floral",        palette: "rose",    style: "elegant", effects: ["petals", "hearts"],   decor: ["florals", "mandala"],                   emblem: "om" },
    { id: "festive",   label: "Festive",       palette: "saffron", style: "elegant", effects: ["petals", "sparkles"], decor: ["toran", "bells", "diyas", "mandala"],   emblem: "diya" },
    { id: "botanical", label: "Botanical",     palette: "emerald", style: "elegant", effects: ["petals"],             decor: ["florals", "mandala"],                   emblem: "leaf" },
    { id: "royal",     label: "Royal",         palette: "royal",   style: "elegant", effects: ["sparkles"],           decor: ["arch", "mandala", "bells"],             emblem: "glass" }
  ];
  function templatesFor(sub) {
    var def = SUBS[sub];
    var type = def.type;
    var matchTypes = [type];
    if (["roka", "tilak", "haldi", "mehndi", "sangeet"].indexOf(sub) > -1) {
      matchTypes.push("wedding", "engagement");
    }
    var originals = (window.SHUBH_TEMPLATES || []).filter(function (t) {
      return matchTypes.indexOf(t.type) > -1;
    }).map(function (t) {
      return { id: "catalog-" + t.id, label: t.name, palette: t.config.palette, style: t.config.style, effects: t.config.effects, decor: t.config.decor, emblem: t.config.emblem, motif: t.config.motif, entrance: t.config.entrance };
    });
    return UNIVERSAL.concat(TEMPLATES[def.family] || TEMPLATES.couple, originals);
  }
  function findTemplate(sub, id) {
    var list = templatesFor(sub);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  /* ============================ form schemas ============================ */
  var EVENT_ROW = [
    { k: "title", label: "What", type: "text", req: true, placeholder: "Haldi" },
    { k: "date", label: "Day", type: "text", placeholder: "Fri, 12 Feb" },
    { k: "time", label: "Time", type: "text", placeholder: "10:00 AM" },
    { k: "venue", label: "Where", type: "text", placeholder: "Sharma Residence" },
    { k: "note", label: "Note", type: "text", placeholder: "Dress code: Yellow" }
  ];
  var CONTACT_ROW = [
    { k: "name", label: "Name", type: "text", placeholder: "Rohit Sharma" },
    { k: "phone", label: "Phone", type: "tel", placeholder: "+91 98765 43210" }
  ];
  var PARTY_ROW = [
    { k: "role", label: "Label", type: "text", placeholder: "Groom" },
    { k: "name", label: "Name", type: "text", req: true, placeholder: "Arjun" },
    { k: "lineage", label: "Relation", type: "select", opts: ["son of", "daughter of", "child of", ""] },
    { k: "parents", label: "Parents", type: "text", placeholder: "Mr. & Mrs. Mehta" },
    { k: "address", label: "City / address", type: "text", placeholder: "New Delhi" },
    { k: "phone", label: "Phone", type: "tel", placeholder: "" }
  ];

  var COMMON_TAIL = [
    { title: "Venue", fields: [
      { k: "venue.name", label: "Venue name", type: "text", placeholder: "The Grand Lawn" },
      { k: "venue.address", label: "Address", type: "textarea", placeholder: "Tonk Road, Jaipur" },
      { k: "venue.mapLink", label: "Google Maps link", type: "url", help: "Paste a Maps share link (optional)" }
    ] },
    { title: "Programme (add the sub-events, drag with ▲▼)", fields: [
      { k: "events", label: "", type: "repeat", row: EVENT_ROW, itemLabel: "Event", add: "Add event" }
    ] },
    { title: "Contacts for guests", fields: [
      { k: "contacts", label: "", type: "repeat", row: CONTACT_ROW, itemLabel: "Contact", add: "Add contact" }
    ] },
    { title: "Photos & music", fields: [
      { k: "photos.cover", label: "Cover photo URL", type: "url", help: "A direct link to an image (optional)" },
      { k: "gallery", label: "Gallery photo URLs", type: "textarea", help: "One link per line" },
      { k: "music", label: "Music URL (mp3)", type: "url" }
    ] },
    { title: "Footer", fields: [
      { k: "footer", label: "Footer message", type: "text", placeholder: "Your blessings are our greatest gift" },
      { k: "compliments", label: "With compliments", type: "text", placeholder: "Sharma & Mehta Families" }
    ] },
    { title: "Design & layout", fields: [
      { k: "lang", label: "Language", type: "select", opts: ["English", "हिन्दी (Hindi)"], help: "Language of the fixed text (countdown, venue, calendar and buttons). Guests can switch with one tap." },
      { k: "bg", label: "Background", type: "select", opts: ["Keep theme", "Light cream & gold", "Rich (dark)"], help: "Light = a cream/ivory Canva-style look." },
      { k: "emblem", label: "Symbol (shown when there's no cover photo)", type: "select", opts: ["Keep theme", "Ganesha", "Om (ॐ)", "Diya", "Ring", "Kalash", "Heart", "Star"] },
      { k: "motif", label: "Divine / Sacred theme", type: "select", opts: ["Keep theme", "None", "Radha Krishna (Vrindavan)", "Shiv Parvati (Kailash)", "Radha Rani (Lotus)", "Sita Ram (Ayodhya)", "Shri Ganesh (Mangal)", "Maa Lakshmi (Deepotsav)", "Maa Saraswati (Vandana)"], help: "Animated devotional backdrop and mantra." },
      { k: "effectsPick", label: "Petals & falling effects", type: "select", opts: ["Keep theme", "Marigold petals", "Rose petals", "Lotus petals", "Mogra / Jasmine petals", "Cherry blossom petals", "Gold leaf (Shagun)", "Peacock feathers", "Sacred embers", "Sparkles", "Confetti", "None"], help: "Choose what drifts across the invitation." },
      { k: "doodles", label: "Moving doodles", type: "select", opts: ["None", "Celestial stars & moon", "Floral vines", "Dancing peacocks", "Temple bells & diyas", "Floating lotus"], help: "Animated decorative line-art floating around the hero." },
      { k: "arch", label: "Arch frame", type: "select", opts: ["No arch", "Temple arch"], help: "A decorative mehrab arch framing the opening." },
      { k: "florals", label: "Floral corners", type: "select", opts: ["No florals", "Floral corners"], help: "Rose & leaf clusters in the corners." },
      { k: "entrance", label: "Entry animation", type: "select", opts: ["Keep theme", "Rise up", "Zoom in", "Fade in", "Slide in", "Flip in", "Drop in", "Soft blur", "Pop", "Pan in", "Tilt in"], help: "How the invitation (and each section on scroll) animates in." },
      { k: "gateAnim", label: "Opening style", type: "select", opts: ["Keep theme", "Royal Palace Gate", "Bhagwan Darshan Entry", "Royal Scroll Unroll", "Lotus Bloom Reveal", "Doli (palanquin)", "Doors", "Curtain lift", "Unfold", "Fade", "Zoom"], help: "How the opening screen reveals the invitation." },
      { k: "bgfx", label: "Background motion", type: "select", opts: ["On", "Off"], help: "Subtle drifting glow behind the opening." },
      { k: "density", label: "Page length", type: "select", opts: ["Compact (less scrolling)", "Standard (more spacing)"], help: "Compact is the default — tighter spacing so guests scroll less." },
      { k: "map", label: "Map link", type: "select", opts: ["Show map link", "Hide map link"], help: "A tappable link that opens the venue in Google Maps (uses the Maps link you paste above, or the address)." },
      { k: "rsvpMode", label: "Guest RSVP (Neon DB)", type: "select", opts: ["Off", "Collect guest RSVPs (Neon DB)"], help: "Adds an online RSVP form when saved as a short cloud link (?slug=...)." }
    ] }
  ];

  var SCHEMAS = {
    couple: [
      { title: "Heading", fields: [
        { k: "topLine", label: "Blessing line (top)", type: "text", placeholder: "॥ श्री गणेशाय नमः ॥" },
        { k: "heroLabel", label: "Line above the names", type: "text", placeholder: "Together with their families" },
        { k: "heading", label: "Main title", type: "text", req: true, placeholder: "Shubh Vivah" }
      ] },
      { title: "The two sides (drag with ▲▼ to set who shows first)", fields: [
        { k: "parties", label: "", type: "repeat", row: PARTY_ROW, itemLabel: "Side", add: "Add side", min: 1 }
      ] },
      { title: "Date & place", fields: [
        { k: "date", label: "Date & time", type: "datetime", req: true },
        { k: "place", label: "City / place", type: "text", placeholder: "Jaipur" },
        { k: "dateText", label: "Write the date your own way (optional)", type: "text" }
      ] },
      { title: "Invitation message", fields: [
        { k: "shloka", label: "Shloka / blessing", type: "textarea", placeholder: "वक्रतुण्ड महाकाय…" },
        { k: "invitation.hosts", label: "Invited by (hosts)", type: "text", placeholder: "Mrs. & Mr. Rajesh Sharma" },
        { k: "invitation.message", label: "Message", type: "textarea", placeholder: "joyfully invite you to grace the wedding of…" },
        { k: "invitation.after", label: "Line after the names", type: "text" }
      ] }
    ].concat(COMMON_TAIL),

    single: [
      { title: "Heading", fields: [
        { k: "topLine", label: "Blessing line (top)", type: "text", placeholder: "॥ श्री गणेशाय नमः ॥" },
        { k: "heroLabel", label: "Line above the name", type: "text", placeholder: "You are invited" },
        { k: "names", label: "Name(s)", type: "text", req: true, placeholder: "Aarav   (or   Aarav, Diya)", help: "Separate two names with a comma" },
        { k: "heading", label: "Main title", type: "text", req: true, placeholder: "Birthday Party" }
      ] },
      { title: "Date & place", fields: [
        { k: "date", label: "Date & time", type: "datetime", req: true },
        { k: "place", label: "City / place", type: "text" },
        { k: "dateText", label: "Write the date your own way (optional)", type: "text" }
      ] },
      { title: "Invitation message", fields: [
        { k: "shloka", label: "Blessing / quote", type: "textarea" },
        { k: "invitation.hosts", label: "Invited by (hosts)", type: "text" },
        { k: "invitation.message", label: "Message", type: "textarea" },
        { k: "invitation.after", label: "Line after the name", type: "text" }
      ] }
    ].concat(COMMON_TAIL)
  };

  /* ============================ build INVITE config ============================ */
  function cleanRows(list, keyName) {
    return (Array.isArray(list) ? list : []).filter(function (r) {
      return r && has(r[keyName]);
    });
  }
  function buildConfig(card) {
    var sub = SUBS[card.sub];
    var tpl = findTemplate(card.sub, card.template);
    var d = card.data || {};
    var cfg = { type: sub.type, timezone: "+05:30" };
    if (tpl) { cfg.palette = tpl.palette; cfg.style = tpl.style; cfg.effects = tpl.effects; cfg.decor = tpl.decor; cfg.emblem = tpl.emblem; if (tpl.motif) cfg.motif = tpl.motif; if (tpl.entrance) cfg.entrance = tpl.entrance; }

    SCHEMAS[sub.schema].forEach(function (sec) {
      sec.fields.forEach(function (f) {
        var val = d[f.k];
        if (f.type === "repeat") {
          if (f.k === "parties") {
            var ps = cleanRows(val, "name");
            if (ps.length) { cfg.parties = ps; cfg.names = ps.map(function (p) { return p.name; }); cfg.joiner = "&"; cfg.partiesTitle = "With the blessings of our families"; }
          } else if (f.k === "events") {
            var evs = cleanRows(val, "title");
            if (evs.length) cfg.events = evs;
          } else if (f.k === "contacts") {
            var cs = (Array.isArray(val) ? val : []).filter(function (r) { return r && (has(r.name) || has(r.phone)); });
            if (cs.length) cfg.contacts = cs;
          }
          return;
        }
        if (!has(val)) return;
        if (f.k === "lang") { cfg.lang = /hind|हिन/i.test(val) ? "hi" : "en"; return; }
        if (f.k === "entrance") { var en = { "Rise up": "rise", "Zoom in": "zoom", "Fade in": "fade", "Slide in": "slide", "Flip in": "flip", "Drop in": "drop", "Soft blur": "blur", "Pop": "pop", "Pan in": "pan", "Tilt in": "tilt" }[val]; if (en) cfg.entrance = en; return; }
        if (f.k === "gateAnim") { var ga = { "Royal Palace Gate": "royal-gate", "Bhagwan Darshan Entry": "bhagwan", "Royal Scroll Unroll": "scroll", "Lotus Bloom Reveal": "lotus-bloom", "Doli (palanquin)": "doli", "Doors": "doors", "Curtain lift": "curtain", "Unfold": "unfold", "Fade": "fade", "Zoom": "zoom" }[val]; if (ga) cfg._gateAnim = ga; return; }
        if (f.k === "motif") {
          if (val === "None") { delete cfg.motif; cfg._explicitMotif = false; }
          else {
            var mo = { "Radha Krishna (Vrindavan)": "krishna", "Shiv Parvati (Kailash)": "shiv", "Radha Rani (Lotus)": "radha", "Sita Ram (Ayodhya)": "ram-sita", "Shri Ganesh (Mangal)": "ganesh", "Maa Lakshmi (Deepotsav)": "lakshmi", "Maa Saraswati (Vandana)": "saraswati" }[val];
            if (mo) { cfg.motif = mo; cfg._explicitMotif = true; }
          }
          return;
        }
        if (f.k === "effectsPick") {
          if (val === "None") { cfg.effects = []; }
          else {
            var ef = { "Marigold petals": "petals", "Rose petals": "rosePetals", "Lotus petals": "lotusPetals", "Mogra / Jasmine petals": "jasminePetals", "Cherry blossom petals": "cherryPetals", "Gold leaf (Shagun)": "goldLeaves", "Peacock feathers": "feathers", "Sacred embers": "embers", "Sparkles": "sparkles", "Confetti": "confetti" }[val];
            if (ef) cfg.effects = [ef];
          }
          return;
        }
        if (f.k === "doodles") {
          var dd = { "Celestial stars & moon": "celestial", "Floral vines": "floral-vine", "Dancing peacocks": "peacock-dance", "Temple bells & diyas": "temple-bells", "Floating lotus": "floating-lotus" }[val];
          if (dd) cfg.doodles = dd;
          return;
        }
        if (f.k === "bgfx") { if (/off/i.test(val)) cfg.bgfx = "off"; return; }
        if (f.k === "density") { cfg.density = /comfort|standard/i.test(val) ? "comfortable" : "compact"; return; }
        if (f.k === "map") { if (/hide/i.test(val)) cfg.map = "none"; return; }
        if (f.k === "rsvpMode") { if (/collect|neon/i.test(val)) cfg.rsvp = true; return; }
        if (f.k === "bg") { if (/light|cream/i.test(val)) cfg.palette = "ivory"; else if (/rich|dark/i.test(val)) cfg._darkBg = true; return; }
        if (f.k === "emblem") { var em = { "Ganesha": "ganesh", "Om (ॐ)": "om", "Diya": "diya", "Ring": "ring", "Kalash": "kalash", "Heart": "heart", "Star": "star" }[val]; if (em) cfg.emblem = em; return; }
        if (f.k === "arch") { if (/temple|arch/i.test(val) && !/no/i.test(val)) cfg._arch = true; return; }
        if (f.k === "florals") { if (/floral/i.test(val) && !/no/i.test(val)) cfg._florals = true; return; }
        if (f.k === "names") { cfg.names = String(val).split(",").map(function (s) { return s.trim(); }).filter(Boolean); return; }
        if (f.k === "gallery") { setPath(cfg, "photos.gallery", String(val).split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean)); return; }
        setPath(cfg, f.k, val);
      });
    });

    // Correct opening ("gate") title for this occasion — otherwise Haldi/Mehndi
    // etc. would inherit the wrong wording from their theme type. In Hindi, use
    // the Hindi heading/title unless the host typed their own heading.
    var gt = sub.gate;
    if (cfg.lang === "hi" && HI[card.sub]) {
      if (!has(d.heading) || d.heading === sub.heading) cfg.heading = HI[card.sub].h;
      gt = HI[card.sub].g;
    }
    if (card.sub === "custom") gt = cfg.lang === "hi" ? "आप सादर आमंत्रित हैं" : ("You're invited to " + (has(cfg.heading) ? cfg.heading : "our celebration"));
    if (has(gt)) cfg.gate = { title: gt };
    if (cfg._gateAnim) { cfg.gate = cfg.gate || {}; cfg.gate.anim = cfg._gateAnim; delete cfg._gateAnim; }

    // Decoration toggles (arch / florals) on top of the template's decor.
    if (cfg._arch || cfg._florals) {
      var decor = (cfg.decor || []).slice();
      if (cfg._arch && decor.indexOf("arch") < 0) decor.push("arch");
      if (cfg._florals && decor.indexOf("florals") < 0) decor.push("florals");
      cfg.decor = decor;
    }
    delete cfg._arch; delete cfg._florals;
    // "Rich (dark)" chosen on a light template → fall back to a dark palette.
    if (cfg._darkBg) { if (cfg.palette === "ivory" || cfg.palette === "pearl" || cfg.palette === "redcream") cfg.palette = "maroon"; delete cfg._darkBg; }
    if (cfg.palette === "ivory" && !cfg._explicitMotif) delete cfg.motif;
    delete cfg._explicitMotif;
    if (d.customDoodle && d.customDoodle.svg) cfg.customDoodle = d.customDoodle;

    // Invitations made here carry their data in the link, not in folders.
    // Tell the renderer not to hunt the photos/ and music/ folders (avoids 404s).
    cfg.photos = cfg.photos || {};
    if (!has(cfg.photos.cover)) cfg.photos.cover = "none";
    if (!Array.isArray(cfg.photos.gallery) || !cfg.photos.gallery.length) cfg.photos.gallery = "none";
    if (!has(cfg.music)) cfg.music = "none";
    return cfg;
  }
  async function cardURL(card) { return pageURL("invite.html", "i", await pack(buildConfig(card))); }
  function cardLabel(card) { return card.name || SUBS[card.sub].label; }

  /* ============================ state ============================ */
  async function hashPin(pin, salt) {
    var msg = String(salt || "") + ":" + String(pin || "");
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      var digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(msg));
      return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    }
    // Lightweight fallback hash only if WebCrypto is unavailable (e.g. insecure file:// context)
    var h = 2166136261;
    for (var i = 0; i < msg.length; i++) { h ^= msg.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "fnv-" + (h >>> 0).toString(16);
  }

  var savedUser = readJSON(USER_KEY, null);
  var state = {
    user: savedUser || { contact: "Local Studio", pin: "", guest: true },
    unlocked: !(savedUser && (savedUser.pinHash || savedUser.pin)),
    projects: readJSON(DATA_KEY, []),
    screen: "dashboard",
    pid: null,
    cid: null,
    previewGate: false,
    neonAvailable: false
  };
  function save() { writeJSON(DATA_KEY, state.projects); }
  function currentProject() { return state.projects.filter(function (p) { return p.id === state.pid; })[0]; }
  function currentCard() { var p = currentProject(); return p && p.cards.filter(function (c) { return c.id === state.cid; })[0]; }

  var root = document.getElementById("root");
  function render() {
    if (!state.user || !state.unlocked) return renderLogin();
    if (state.screen === "editor" && currentProject()) return renderEditor();
    return renderDashboard();
  }

  /* ============================ login ============================ */
  function renderLogin() {
    var existing = state.user && (state.user.pinHash || state.user.pin) ? state.user : null;
    root.innerHTML = "";
    var card = el(
      '<div class="auth">' +
        '<div class="auth-card">' +
          '<p class="brand">॥ शुभ ॥</p>' +
          '<h1>Shubh Nimantran</h1>' +
          '<p class="muted">' + (existing ? "Enter your PIN to unlock your saved invitations." : "Optional: set a local PIN to lock drafts on this device.") + "</p>" +
          '<form id="auth-form" novalidate>' +
            (existing ? "" : '<label>Phone or email (optional)<input name="contact" type="text" autocomplete="username" placeholder="you@example.com or 98765…"></label>') +
            '<label>PIN (4–8 digits)<input name="pin" type="password" inputmode="numeric" autocomplete="' + (existing ? "current-password" : "new-password") + '" required placeholder="••••"></label>' +
            '<p class="form-err" id="auth-err"></p>' +
            '<button class="btn solid wide" type="submit">' + (existing ? "Unlock" : "Save PIN & continue") + "</button>" +
          "</form>" +
          (existing ? '<button class="linkbtn" id="reset">Remove PIN lock / switch account</button>' : '<button class="linkbtn" id="skip-pin">Back to studio without PIN</button>') +
          '<p class="fineprint">Your drafts stay in this browser. The PIN is hashed locally as an optional privacy lock — not server authentication.</p>' +
        "</div>" +
      "</div>"
    );
    root.appendChild(card);

    $("#auth-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.target, err = $("#auth-err");
      var pin = f.pin.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { err.textContent = "PIN must be 4–8 digits."; return; }
      if (existing) {
        var ok = false;
        if (existing.pinHash) {
          ok = (await hashPin(pin, existing.salt || "")) === existing.pinHash;
        } else if (existing.pin) {
          ok = pin === existing.pin;
          if (ok) {
            var newSalt = uid();
            existing.salt = newSalt;
            existing.pinHash = await hashPin(pin, newSalt);
            delete existing.pin;
            writeJSON(USER_KEY, existing);
          }
        }
        if (!ok) { err.textContent = "Wrong PIN. Try again."; return; }
        state.unlocked = true; state.screen = state.pid ? "editor" : "dashboard"; render();
      } else {
        var contact = (f.contact && f.contact.value.trim()) || "Local Studio";
        var salt = uid();
        state.user = { contact: contact, salt: salt, pinHash: await hashPin(pin, salt), createdAt: Date.now() };
        writeJSON(USER_KEY, state.user);
        state.unlocked = true; state.screen = "dashboard"; render();
      }
    });
    if (existing) $("#reset").addEventListener("click", function () {
      if (confirm("Remove the local PIN lock? Your saved invitations stay in this browser.")) {
        localStorage.removeItem(USER_KEY);
        state.user = { contact: "Local Studio", pin: "", guest: true };
        state.unlocked = true;
        state.screen = "dashboard";
        render();
      }
    });
    var skipBtn = $("#skip-pin");
    if (skipBtn) skipBtn.addEventListener("click", function () { state.unlocked = true; state.screen = "dashboard"; render(); });
  }

  /* ============================ dashboard ============================ */
  function renderDashboard() {
    root.innerHTML = "";
    var hasPin = !!(state.user && (state.user.pinHash || state.user.pin));
    var head = el(
      '<header class="bar">' +
        '<div class="bar-in">' +
          '<a class="brand-sm" href="index.html">॥ शुभ ॥ <span>Shubh Nimantran</span></a>' +
          '<div class="bar-actions">' +
            '<a class="linkbtn" href="index.html">Templates</a>' +
            '<a class="linkbtn" href="video.html">Video studio</a>' +
            '<button class="linkbtn" id="lock">' + (hasPin ? "Lock" : "Set PIN lock") + "</button>" +
          "</div>" +
        "</div>" +
      "</header>"
    );
    root.appendChild(head);

    var wrap = el('<main class="page"></main>');
    wrap.appendChild(el('<div class="page-head"><h1>Your invitation studio</h1><button class="btn solid" id="new">+ New invitation set</button></div>'));

    if (!state.projects.length) {
      wrap.appendChild(el('<p class="empty">No invitations yet. Tap <strong>+ New invitation set</strong> to start — pick an occasion, add ceremonies (Sagai, Haldi, Shaadi…), customize gates, petals &amp; Gemini wording, and share a link.</p>'));
    } else {
      var grid = el('<div class="proj-grid"></div>');
      state.projects.forEach(function (p) {
        var g = GROUPS[p.type] || GROUPS.custom;
        var c = el(
          '<article class="proj">' +
            '<div class="proj-top">' + g.emoji + "</div>" +
            '<h3>' + esc(p.title || g.label) + "</h3>" +
            '<p class="muted">' + g.label + " · " + p.cards.length + " invitation" + (p.cards.length === 1 ? "" : "s") + "</p>" +
            '<div class="proj-actions"><button class="btn sm" data-open>Open</button><button class="btn sm ghost" data-del>Delete</button></div>' +
          "</article>"
        );
        $("[data-open]", c).addEventListener("click", function () { state.pid = p.id; state.cid = p.cards[0] ? p.cards[0].id : null; state.screen = "editor"; render(); });
        $("[data-del]", c).addEventListener("click", function () {
          if (confirm("Delete “" + (p.title || g.label) + "”?")) { state.projects = state.projects.filter(function (x) { return x.id !== p.id; }); save(); render(); }
        });
        grid.appendChild(c);
      });
      wrap.appendChild(grid);
    }
    root.appendChild(wrap);

    $("#lock").addEventListener("click", function () {
      if (hasPin) { state.unlocked = false; state.screen = "login"; render(); }
      else renderLogin();
    });
    $("#new").addEventListener("click", openTypeChooser);
  }

  /* ---- choose occasion (new project) ---- */
  function openTypeChooser() {
    modal("Choose an occasion", function (body, close) {
      var grid = el('<div class="pick-grid"></div>');
      Object.keys(GROUPS).forEach(function (key) {
        var g = GROUPS[key];
        var b = el('<button class="pick"><span class="pick-emoji">' + g.emoji + '</span><span class="pick-label">' + g.label + "</span></button>");
        b.addEventListener("click", function () {
          var p = { id: uid(), type: key, title: g.label, cards: [], sets: [], createdAt: Date.now() };
          state.projects.unshift(p); save();
          state.pid = p.id; state.cid = null; state.screen = "editor";
          close(); render();
          // Prompt to add the first invitation straight away.
          openSubChooser();
        });
        grid.appendChild(b);
      });
      body.appendChild(grid);
    });
  }

  /* ---- choose a sub-invitation, then a template ---- */
  function openSubChooser() {
    var p = currentProject(); if (!p) return;
    var g = GROUPS[p.type] || GROUPS.custom;
    modal("Add an invitation", function (body, close) {
      var grid = el('<div class="pick-grid"></div>');
      g.subs.forEach(function (key) {
        var b = el('<button class="pick"><span class="pick-label">' + esc(SUBS[key].label) + "</span></button>");
        b.addEventListener("click", function () { close(); openTemplateChooser(key); });
        grid.appendChild(b);
      });
      body.appendChild(grid);
    });
  }
  function openTemplateChooser(sub, existingCard) {
    modal("Choose a design for " + SUBS[sub].label, function (body, close) {
      var grid = el('<div class="tpl-grid"></div>');
      templatesFor(sub).forEach(function (t) {
        var sw = el(
          '<button class="tpl" data-pal="' + t.palette + '">' +
            '<span class="tpl-swatch swatch-' + t.palette + (t.motif ? ' motif-' + esc(t.motif) : '') + '"></span>' +
            '<span class="tpl-label">' + esc(t.label) + (t.motif ? '<small class="tpl-kind">' + esc(t.motif.replace(/-/g, ' ')) + ' animated</small>' : '') + "</span>" +
          "</button>"
        );
        sw.addEventListener("click", function () {
          var p = currentProject();
          if (existingCard) {
            existingCard.template = t.id;
            if (t.cover && SUBS[sub].schema === "couple" && !has(existingCard.data["photos.cover"])) {
              existingCard.data["photos.cover"] = t.cover;
            }
            save(); close(); renderForm(); refreshPreview();
            return;
          }
          var data = defaultData(sub);
          if (t.cover && SUBS[sub].schema === "couple") data["photos.cover"] = t.cover;
          var card = { id: uid(), sub: sub, name: "", template: t.id, data: data };
          p.cards.push(card); save();
          state.cid = card.id; close(); render();
        });
        grid.appendChild(sw);
      });
      body.appendChild(grid);
    });
  }
  function defaultData(sub) {
    var d = { heading: SUBS[sub].heading, date: "", topLine: "॥ श्री गणेशाय नमः ॥" };
    if (SUBS[sub].schema === "couple") d.parties = [{ role: "Groom", name: "", lineage: "son of" }, { role: "Bride", name: "", lineage: "daughter of" }];
    return d;
  }

  /* ============================ editor ============================ */
  var previewTimer, previewSeq = 0, lastPreviewStructKey = "";
  function previewCardURL(card) {
    return cardURL(card).then(function (url) {
      return state.previewGate ? url : url.replace("#i=", "?preview=open#i=");
    });
  }
  function structuralKey(card, cfg) {
    return JSON.stringify([
      card.id, state.previewGate, cfg.type, cfg.palette, cfg.style, cfg.motif || "",
      cfg.doodles || "", cfg.customDoodle || null, cfg.effects, cfg.decor, cfg.gate, cfg.lang, cfg.density, cfg.bgfx
    ]);
  }
  function refreshPreview(forceReload) {
    var card = currentCard(); var frame = $("#preview");
    var openBtn = $("#openfull"), copyBtn = $("#copyone"), qrBtn = $("#qrbtn");
    if (openBtn) openBtn.disabled = !card;
    if (copyBtn) copyBtn.disabled = !card;
    if (qrBtn) qrBtn.disabled = !card;
    if (!frame) return;
    clearTimeout(previewTimer);
    if (!card) { frame.src = "about:blank"; lastPreviewStructKey = ""; return; }
    var targetId = card.id, seq = ++previewSeq;
    previewTimer = setTimeout(async function () {
      if (seq !== previewSeq || state.cid !== targetId || !frame || !frame.isConnected) return;
      var cfg = buildConfig(card);
      var sKey = structuralKey(card, cfg);
      if (!forceReload && !state.previewGate && sKey === lastPreviewStructKey && frame.contentWindow && frame.src && frame.src !== "about:blank") {
        try {
          frame.contentWindow.postMessage({ type: "shubh-preview-update", config: cfg }, location.origin);
          return;
        } catch (e) {}
      }
      lastPreviewStructKey = sKey;
      var url = await previewCardURL(card);
      if (seq === previewSeq && state.cid === targetId && frame && frame.isConnected) frame.src = url;
    }, 300);
  }

  function renderEditor() {
    var p = currentProject();
    root.innerHTML = "";
    var head = el(
      '<header class="bar">' +
        '<div class="bar-in">' +
          '<button class="linkbtn" id="back">← All sets</button>' +
          '<input class="title-in" id="ptitle" value="' + esc(p.title) + '" aria-label="Set title">' +
          '<div class="bar-actions"><button class="btn sm" id="shareall">Share group link</button></div>' +
        "</div>" +
      "</header>"
    );
    root.appendChild(head);

    var layout = el('<div class="editor"></div>');

    /* --- card rail --- */
    var rail = el('<nav class="rail"><p class="rail-h">Invitations in this set</p><div class="rail-list" id="rail"></div><button class="btn ghost wide" id="addsub">+ Add invitation</button></nav>');
    layout.appendChild(rail);

    /* --- form column --- */
    var formCol = el('<section class="form-col" id="formcol"></section>');
    layout.appendChild(formCol);

    /* --- preview column --- */
    var prevCol = el(
      '<section class="prev-col">' +
        '<div class="prev-frame"><iframe id="preview" title="Live preview" referrerpolicy="no-referrer"></iframe></div>' +
        '<div class="prev-actions">' +
          '<button class="btn sm" id="togglegate" type="button">' + (state.previewGate ? "Preview open card" : "Preview gate") + "</button>" +
          '<button class="btn sm" id="qrbtn" type="button">QR Code</button>' +
          '<button class="btn sm" id="openfull" type="button">Open full</button>' +
          '<button class="btn sm solid" id="copyone" type="button">Copy link</button>' +
        "</div>" +
        (state.neonAvailable ? (function () {
          var ac = currentCard();
          return '<div class="cloud-actions">' +
            '<button class="btn sm wide ghost" id="saveshort" type="button">' + (ac && ac.slug && ac.cloudSaved ? "Update short cloud link (Neon DB)" : "Save short cloud link (Neon DB)") + "</button>" +
            '<button class="btn sm wide ghost" id="viewrsvps" type="button"' + (ac && ac.slug && ac.editToken ? "" : " hidden") + ">View guest RSVPs</button>" +
          "</div>";
        })() : "") +
        '<div id="sets"></div>' +
      "</section>"
    );
    layout.appendChild(prevCol);
    root.appendChild(layout);

    $("#back").addEventListener("click", function () { state.screen = "dashboard"; render(); });
    $("#ptitle").addEventListener("input", function (e) { p.title = e.target.value; save(); });
    $("#addsub").addEventListener("click", openSubChooser);
    $("#shareall").addEventListener("click", function () { shareSet(null); });
    $("#togglegate").addEventListener("click", function () {
      state.previewGate = !state.previewGate;
      $("#togglegate").textContent = state.previewGate ? "Preview open card" : "Preview gate";
      refreshPreview(true);
    });
    $("#qrbtn").addEventListener("click", function () { var c = currentCard(); if (c) openQrModal(c); });
    $("#openfull").addEventListener("click", async function () { var c = currentCard(); if (c) window.open(await cardURL(c), "_blank", "noopener"); });
    $("#copyone").addEventListener("click", async function () { var c = currentCard(); if (c) copyLink(await cardURL(c)); });
    var shortBtn = $("#saveshort");
    if (shortBtn) shortBtn.addEventListener("click", function () { openSaveShortModal(); });
    var rsvpBtn = $("#viewrsvps");
    if (rsvpBtn) rsvpBtn.addEventListener("click", function () { openRsvpSummaryModal(); });

    renderRail();
    renderForm();
    renderSets();
    refreshPreview();
  }

  function renderRail() {
    var p = currentProject(); var list = $("#rail"); if (!list) return;
    list.innerHTML = "";
    if (!p.cards.length) { list.appendChild(el('<p class="muted sm">No invitations yet.</p>')); return; }
    p.cards.forEach(function (card) {
      var item = el(
        '<div class="rail-item' + (card.id === state.cid ? " active" : "") + '">' +
          '<button class="rail-pick">' + esc(cardLabel(card)) + "</button>" +
          '<button class="rail-del" title="Remove" aria-label="Remove">✕</button>' +
        "</div>"
      );
      $(".rail-pick", item).addEventListener("click", function () { state.cid = card.id; syncCloudButtons(); renderRail(); renderForm(); refreshPreview(); });
      $(".rail-del", item).addEventListener("click", function () {
        if (!confirm("Remove “" + cardLabel(card) + "” from this set?")) return;
        p.cards = p.cards.filter(function (c) { return c.id !== card.id; });
        p.sets.forEach(function (s) { s.cardIds = s.cardIds.filter(function (id) { return id !== card.id; }); });
        if (state.cid === card.id) state.cid = p.cards[0] ? p.cards[0].id : null;
        save(); renderRail(); renderForm(); renderSets(); refreshPreview();
      });
      list.appendChild(item);
    });
  }

  function renderForm() {
    var col = $("#formcol"); var card = currentCard();
    col.innerHTML = "";
    if (!card) { col.appendChild(el('<p class="empty">Add an invitation on the left to start editing.</p>')); return; }
    var sub = SUBS[card.sub];

    col.appendChild(el(
      '<div class="form-head">' +
        '<div><span class="tag">' + esc(sub.label) + '</span><input class="cardname-in" id="cardname" placeholder="' + esc(sub.label) + '" value="' + esc(card.name) + '" aria-label="Rename this invitation"></div>' +
        '<div class="form-head-actions">' +
          '<button class="btn sm ai-btn" id="aidraft" type="button">✨ Draft with Gemini</button>' +
          '<button class="linkbtn" id="changetpl" type="button">Change design</button>' +
        "</div>" +
      "</div>"
    ));
    $("#cardname").addEventListener("input", function (e) { card.name = e.target.value; save(); renderRail(); });
    $("#aidraft").addEventListener("click", function () { openGeminiAssistant(card); });
    $("#changetpl").addEventListener("click", function () { openTemplateChooser(card.sub, card); });

    SCHEMAS[sub.schema].forEach(function (sec) {
      var fs = el('<fieldset class="sec"><legend>' + esc(sec.title) + "</legend></fieldset>");
      sec.fields.forEach(function (f) { fs.appendChild(renderField(card, f)); });
      col.appendChild(fs);
    });
  }

  function renderField(card, f) {
    var d = card.data;
    if (f.type === "repeat") return renderRepeat(card, f);

    var id = "f_" + f.k.replace(/\W/g, "_");
    var val = d[f.k] == null ? "" : d[f.k];
    var wrap = el('<label class="fld" for="' + id + '"><span class="fld-l">' + esc(f.label) + (f.req ? ' <em>*</em>' : "") + "</span></label>");
    var input;
    if (f.type === "textarea") {
      input = el('<textarea id="' + id + '" rows="3"></textarea>');
      input.value = val;
    } else if (f.type === "select") {
      input = el('<select id="' + id + '"></select>');
      f.opts.forEach(function (o) {
        var op = el('<option value="' + esc(o) + '">' + (o === "" ? "—" : esc(o)) + "</option>");
        if (o === val) op.selected = true;
        input.appendChild(op);
      });
    } else {
      var t = f.type === "datetime" ? "datetime-local" : (f.type === "tel" ? "tel" : (f.type === "url" ? "url" : "text"));
      input = el('<input id="' + id + '" type="' + t + '">');
      input.value = val;
      if (f.placeholder) input.placeholder = f.placeholder;
    }
    input.addEventListener("input", function () { d[f.k] = input.value; save(); refreshPreview(); });
    wrap.appendChild(input);
    if (f.help) wrap.appendChild(el('<span class="fld-help">' + esc(f.help) + "</span>"));
    return wrap;
  }

  function renderRepeat(card, f) {
    var d = card.data;
    if (!Array.isArray(d[f.k])) d[f.k] = [];
    var box = el('<div class="repeat"></div>');
    var rowsWrap = el('<div class="rows"></div>');
    box.appendChild(rowsWrap);

    function draw() {
      rowsWrap.innerHTML = "";
      d[f.k].forEach(function (row, i) {
        var rowEl = el('<div class="row"></div>');
        var grid = el('<div class="row-grid"></div>');
        f.row.forEach(function (rf) {
          var id = "r_" + f.k + "_" + i + "_" + rf.k;
          var cell = el('<label class="fld sm" for="' + id + '"><span class="fld-l">' + esc(rf.label) + "</span></label>");
          var inp;
          if (rf.type === "select") {
            inp = el('<select id="' + id + '"></select>');
            rf.opts.forEach(function (o) { var op = el('<option value="' + esc(o) + '">' + (o === "" ? "—" : esc(o)) + "</option>"); if (o === (row[rf.k] || "")) op.selected = true; inp.appendChild(op); });
          } else {
            inp = el('<input id="' + id + '" type="' + (rf.type === "tel" ? "tel" : rf.type === "url" ? "url" : "text") + '">');
            inp.value = row[rf.k] == null ? "" : row[rf.k];
            if (rf.placeholder) inp.placeholder = rf.placeholder;
          }
          inp.addEventListener("input", function () { row[rf.k] = inp.value; save(); refreshPreview(); });
          cell.appendChild(inp);
          grid.appendChild(cell);
        });
        rowEl.appendChild(grid);
        var tools = el(
          '<div class="row-tools">' +
            '<button class="icbtn" data-up title="Move up" aria-label="Move up">▲</button>' +
            '<button class="icbtn" data-down title="Move down" aria-label="Move down">▼</button>' +
            '<button class="icbtn del" data-rm title="Remove" aria-label="Remove">✕</button>' +
          "</div>"
        );
        $("[data-up]", tools).addEventListener("click", function () { if (i > 0) { var a = d[f.k]; a.splice(i - 1, 0, a.splice(i, 1)[0]); save(); draw(); refreshPreview(); } });
        $("[data-down]", tools).addEventListener("click", function () { var a = d[f.k]; if (i < a.length - 1) { a.splice(i + 1, 0, a.splice(i, 1)[0]); save(); draw(); refreshPreview(); } });
        $("[data-rm]", tools).addEventListener("click", function () { if (f.min && d[f.k].length <= f.min) { toast("At least " + f.min + " needed."); return; } d[f.k].splice(i, 1); save(); draw(); refreshPreview(); });
        rowEl.appendChild(tools);
        rowsWrap.appendChild(rowEl);
      });
    }
    draw();
    var addBtn = el('<button class="btn ghost sm" type="button">+ ' + esc(f.add || "Add") + "</button>");
    addBtn.addEventListener("click", function () { var o = {}; f.row.forEach(function (rf) { o[rf.k] = ""; }); d[f.k].push(o); save(); draw(); refreshPreview(); });
    box.appendChild(addBtn);
    return box;
  }

  /* ============================ recipient sets ============================ */
  function renderSets() {
    var box = $("#sets"); var p = currentProject(); if (!box) return;
    box.innerHTML = "";
    box.appendChild(el('<p class="sets-h">Who gets what</p>'));
    box.appendChild(el('<p class="muted sm">Make a set of invitations (e.g. only Sagai, or Sagai + Shaadi, or all) and share that one link with those guests.</p>'));

    var list = el('<div class="sets-list"></div>');
    p.sets.forEach(function (s) {
      var item = el(
        '<div class="setrow">' +
          '<div class="setrow-top"><strong>' + esc(s.name) + "</strong><div>" +
            '<button class="linkbtn" data-copy>Copy link</button> · <button class="linkbtn" data-del>Delete</button>' +
          "</div></div>" +
          '<div class="setrow-chips"></div>' +
        "</div>"
      );
      var chips = $(".setrow-chips", item);
      p.cards.forEach(function (card) {
        var on = s.cardIds.indexOf(card.id) > -1;
        var chip = el('<button class="chip2' + (on ? " on" : "") + '">' + esc(cardLabel(card)) + "</button>");
        chip.addEventListener("click", function () {
          var idx = s.cardIds.indexOf(card.id);
          if (idx > -1) s.cardIds.splice(idx, 1); else s.cardIds.push(card.id);
          save(); renderSets();
        });
        chips.appendChild(chip);
      });
      $("[data-copy]", item).addEventListener("click", function () { shareSet(s); });
      $("[data-del]", item).addEventListener("click", function () { p.sets = p.sets.filter(function (x) { return x.id !== s.id; }); save(); renderSets(); });
      list.appendChild(item);
    });
    box.appendChild(list);

    var add = el('<button class="btn ghost sm wide" id="addset">+ New set</button>');
    add.addEventListener("click", function () {
      modal("New guest set", function (body, close) {
        var form = el(
          '<form class="ai-box">' +
            '<label class="fld"><span class="fld-l">Set name</span>' +
              '<input id="set-name-in" type="text" required value="Guest set ' + (p.sets.length + 1) + '" placeholder="e.g. Only Sagai, Close family">' +
            "</label>" +
            '<div class="ai-apply-bar"><button class="btn solid" type="submit">Create set</button></div>' +
          "</form>"
        );
        body.appendChild(form);
        var inp = $("#set-name-in", form);
        inp.focus(); inp.select();
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          p.sets.push({ id: uid(), name: inp.value.trim() || "Guest set", cardIds: p.cards.map(function (c) { return c.id; }) });
          save(); close(); renderSets();
        });
      });
    });
    box.appendChild(add);
  }

  function syncCloudButtons() {
    var ac = currentCard();
    var sb = $("#saveshort");
    if (sb) sb.textContent = (ac && ac.slug && ac.cloudSaved) ? "Update short cloud link (Neon DB)" : "Save short cloud link (Neon DB)";
    var rb = $("#viewrsvps");
    if (rb) rb.hidden = !(ac && ac.slug && ac.editToken);
  }

  function openSaveShortModal() {
    var card = currentCard();
    if (!card) return;
    var cfg = buildConfig(card);
    var defaultSlug = (card.name || cfg.heading || "invite").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + "-" + card.id.slice(-4);
    modal("Save short cloud link", function (body, close) {
      var isExisting = Boolean(card.cloudSaved && card.slug && card.editToken);
      var form = el(
        '<form class="ai-box">' +
          '<p class="muted sm">Save this invitation in Neon DB to share a clean short link instead of a long fragment URL.</p>' +
          '<label class="fld"><span class="fld-l">Short link slug</span>' +
            '<input id="short-slug" type="text" required value="' + esc(card.slug || defaultSlug) + '" pattern="[a-zA-Z0-9\\-]+">' +
          "</label>" +
          '<label class="fld"><span class="fld-l">Host recovery key (required only when updating an existing slug from another browser)</span>' +
            '<input id="short-token-in" type="password" autocomplete="off" placeholder="Optional unless updating from another device" value="' + esc(card.editToken || "") + '">' +
          "</label>" +
          '<p class="form-err" id="short-err"></p>' +
          '<div class="ai-apply-bar" style="gap:8px;flex-wrap:wrap">' +
            '<button class="btn ghost sm" id="short-unpub" type="button"' + (isExisting ? "" : " hidden") + ">Unpublish link</button>" +
            '<button class="btn solid" id="short-go" type="submit">' + (isExisting ? "Update &amp; copy link" : "Save &amp; copy link") + "</button>" +
          "</div>" +
        "</form>"
      );
      body.appendChild(form);
      var unpubBtn = $("#short-unpub", form);
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var slug = $("#short-slug", form).value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
        var typedToken = $("#short-token-in", form).value.trim();
        var err = $("#short-err", form);
        var btn = $("#short-go", form);
        if (btn.disabled) return;
        if (!slug || slug.length < 2) { err.textContent = "Enter a valid slug (at least 2 characters)."; return; }
        err.textContent = ""; btn.disabled = true; btn.textContent = "Saving…";
        try {
          var activeToken = typedToken || card.editToken || "";
          var shouldUpdate = Boolean(activeToken && ((card.cloudSaved && card.slug === slug) || typedToken));
          var method = shouldUpdate ? "PUT" : "POST";
          var headers = { "Content-Type": "application/json" };
          if (activeToken) headers["x-edit-token"] = activeToken;
          var res = await fetch("/api/invitations", {
            method: method,
            headers: headers,
            body: JSON.stringify({ slug: slug, coupleTitle: cfg.heading || cardLabel(card), theme: cfg.palette || card.template, config: cfg })
          });
          var data = await res.json();
          if (!res.ok) throw new Error((data && data.error) || "Could not save short link.");
          card.slug = (data.invitation && data.invitation.slug) || data.slug || slug;
          if (data.editToken) card.editToken = data.editToken;
          else if (activeToken) card.editToken = activeToken;
          card.cloudSaved = true;
          save();
          syncCloudButtons();
          if (unpubBtn && card.editToken) unpubBtn.hidden = false;
          var base = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "invite.html");
          var shortUrl = base + "?slug=" + encodeURIComponent(card.slug);
          copyLink(shortUrl);
          var rec = $("#short-recovery", form);
          if (rec && card.editToken) {
            rec.hidden = false;
            $("#short-token-val", rec).textContent = card.editToken;
          }
          $("#short-token-in", form).value = card.editToken || "";
        } catch (ex) {
          err.textContent = ex.message || "Could not save short link.";
        } finally {
          btn.disabled = false; btn.textContent = (card.cloudSaved && card.slug) ? "Update & copy link" : "Save & copy link";
        }
      });
      if (unpubBtn) {
        unpubBtn.addEventListener("click", async function () {
          var slug = ($("#short-slug", form).value || card.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
          var activeToken = ($("#short-token-in", form).value || card.editToken || "").trim();
          var err = $("#short-err", form);
          if (!slug || !activeToken) { err.textContent = "Slug and Host recovery key are required to unpublish."; return; }
          err.textContent = ""; unpubBtn.disabled = true; unpubBtn.textContent = "Unpublishing…";
          try {
            var res = await fetch("/api/invitations?slug=" + encodeURIComponent(slug), {
              method: "DELETE",
              headers: { "X-Edit-Token": activeToken }
            });
            var data = await res.json();
            if (!res.ok) throw new Error((data && data.error) || "Could not unpublish short link.");
            card.cloudSaved = false;
            delete card.slug;
            delete card.editToken;
            save();
            syncCloudButtons();
            close();
            toast("Short link unpublished");
          } catch (ex) {
            err.textContent = ex.message || "Could not unpublish short link.";
          } finally {
            unpubBtn.disabled = false; unpubBtn.textContent = "Unpublish link";
          }
        });
      }
      var recHtml = el(
        '<div id="short-recovery" class="qr-recovery"' + (card.editToken ? "" : " hidden") + ">" +
          '<p class="muted sm"><strong>Host recovery key:</strong> Keep this key safe to update <code>?slug=</code> or view guest RSVPs from any device.</p>' +
          '<div class="qr-token-row"><code id="short-token-val">' + esc(card.editToken || "") + '</code><button type="button" class="btn sm" id="copy-rec">Copy key</button></div>' +
        "</div>"
      );
      form.appendChild(recHtml);
      $("#copy-rec", recHtml).addEventListener("click", function () {
        if (navigator.clipboard && card.editToken) navigator.clipboard.writeText(card.editToken).then(function () { toast("Recovery key copied"); });
      });
    });
  }

  function openRsvpSummaryModal() {
    var card = currentCard();
    if (!card || !card.slug || !card.editToken) {
      toast("Save a short cloud link first to view RSVPs.");
      return;
    }
    modal("Guest RSVPs · " + card.slug, async function (body) {
      var box = el('<div class="ai-box"><p class="muted sm">Loading RSVPs from Neon DB…</p></div>');
      body.appendChild(box);
      try {
        var res = await fetch("/api/rsvp?slug=" + encodeURIComponent(card.slug), {
          headers: { "X-Edit-Token": card.editToken }
        });
        var data = await res.json();
        if (!res.ok) throw new Error((data && data.error) || "Could not load RSVPs.");
        var sum = data.summary || { totalResponses: 0, attendingGuests: 0, yesCount: 0, maybeCount: 0, noCount: 0 };
        var rows = Array.isArray(data.responses) ? data.responses : [];
        box.innerHTML =
          '<div class="rsvp-summary">' +
            '<div class="rsvp-stat"><strong>' + sum.attendingGuests + '</strong><span>Confirmed guests</span></div>' +
            '<div class="rsvp-stat"><strong>' + sum.yesCount + '</strong><span>Accepts</span></div>' +
            '<div class="rsvp-stat"><strong>' + sum.maybeCount + '</strong><span>Maybe</span></div>' +
            '<div class="rsvp-stat"><strong>' + sum.noCount + '</strong><span>Declines</span></div>' +
          "</div>" +
          (rows.length
            ? '<div class="rsvp-list">' + rows.map(function (r) {
              return '<div class="rsvp-item">' +
                '<div class="rsvp-item-top"><strong>' + esc(r.guest_name) + '</strong><span class="ai-badge' + (r.attending === "no" ? " warn" : "") + '">' + esc(String(r.attending || "").toUpperCase()) + " · " + Number(r.guest_count || 0) + "</span></div>" +
                (r.phone ? '<p class="muted sm">' + esc(r.phone) + "</p>" : "") +
                (r.dietary_note ? '<p class="sm">' + esc(r.dietary_note) + "</p>" : "") +
              "</div>";
            }).join("") + "</div>"
            : '<p class="muted sm">No guest RSVPs submitted yet for this slug.</p>');
      } catch (err) {
        box.innerHTML = '<p class="form-err">' + esc(err && err.message ? err.message : "Could not load RSVPs.") + "</p>";
      }
    });
  }

  async function openQrModal(card) {
    var qrApi = window.SHUBH_QR;
    if (!qrApi) { toast("QR generator is unavailable."); return; }
    var targetUrl = card.slug
      ? (location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "invite.html") + "?slug=" + encodeURIComponent(card.slug))
      : await cardURL(card);

    modal("Invitation QR Code · " + cardLabel(card), function (body) {
      var wrap = el('<div class="qr-modal"></div>');
      try {
        var svgStr = qrApi.toSvg(targetUrl, { fg: "#3D0A10", bg: "#FAF6EF", margin: 3 });
        wrap.innerHTML =
          '<div class="qr-box">' + svgStr + "</div>" +
          '<p class="muted sm">' + (card.slug ? "Scanning opens your short cloud link." : "Scanning opens your self-contained invitation link.") + "</p>" +
          '<div class="ai-actions">' +
            '<button type="button" class="btn solid" id="qr-dl-png">Download PNG</button>' +
            '<button type="button" class="btn" id="qr-dl-svg">Download SVG</button>' +
          "</div>";
        body.appendChild(wrap);

        $("#qr-dl-svg", wrap).addEventListener("click", function () {
          var blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
          var u = URL.createObjectURL(blob);
          var a = document.createElement("a"); a.href = u; a.download = "shubh-nimantran-qr.svg";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
        });

        $("#qr-dl-png", wrap).addEventListener("click", function () {
          var img = new Image();
          var svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
          var svgUrl = URL.createObjectURL(svgBlob);
          img.onload = function () {
            var canvas = document.createElement("canvas");
            canvas.width = 640; canvas.height = 640;
            var ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, 640, 640);
            URL.revokeObjectURL(svgUrl);
            var a = document.createElement("a");
            a.href = canvas.toDataURL("image/png");
            a.download = "shubh-nimantran-qr.png";
            document.body.appendChild(a); a.click(); a.remove();
          };
          img.src = svgUrl;
        });
      } catch (err) {
        wrap.innerHTML =
          '<p class="form-err">' + esc(err && err.message ? err.message : "Could not generate QR code.") + "</p>" +
          '<p class="muted sm">Tip: Fragment links with long event lists or custom doodles exceed QR capacity. ' +
          (state.neonAvailable ? 'Click <strong>Save short cloud link (Neon DB)</strong> first to generate a crisp scannable QR code.' : "Shorten the message or deploy with Neon DB for short links.") + "</p>";
        body.appendChild(wrap);
      }
    });
  }

  // Share a set (or the whole group when set is null) as one grouped link.
  async function shareSet(set) {
    var p = currentProject();
    var cards = set ? p.cards.filter(function (c) { return set.cardIds.indexOf(c.id) > -1; }) : p.cards;
    cards = cards.filter(function (c) { return has(buildConfig(c).heading) || (buildConfig(c).names || []).length; });
    if (!cards.length) { toast("Add some invitation details first."); return; }
    if (cards.length === 1) { copyLink(await cardURL(cards[0])); return; }
    var configs = cards.map(function (c) { return { l: cardLabel(c), c: buildConfig(c) }; });
    var payload = { t: p.title || (GROUPS[p.type] || GROUPS.custom).label, lang: (configs[0] && configs[0].c.lang) || "en", items: configs };
    copyLink(pageURL("group.html", "g", await pack(payload)));
  }

  /* ============================ Gemini assistant ============================ */
  var GEMINI_FIELD_MAP = [
    { key: "topLine", dataKey: "topLine", label: "Blessing line (top)", multi: false },
    { key: "heroLabel", dataKey: "heroLabel", label: "Line above the names", multi: false },
    { key: "heading", dataKey: "heading", label: "Main title", multi: false },
    { key: "shloka", dataKey: "shloka", label: "Shloka / blessing", multi: true },
    { key: "invitationMessage", dataKey: "invitation.message", label: "Invitation message", multi: true },
    { key: "invitationAfter", dataKey: "invitation.after", label: "Line after the names", multi: false },
    { key: "footer", dataKey: "footer", label: "Footer message", multi: false },
    { key: "compliments", dataKey: "compliments", label: "With compliments", multi: false }
  ];

  var GEMINI_GATE_LABELS = {
    "royal-gate": "Royal Palace Gate", "bhagwan": "Bhagwan Darshan Entry", "scroll": "Royal Scroll Unroll",
    "lotus-bloom": "Lotus Bloom Reveal", "doli": "Doli (palanquin)", "doors": "Doors",
    "curtain": "Curtain lift", "unfold": "Unfold", "fade": "Fade", "zoom": "Zoom"
  };
  var GEMINI_EFFECT_LABELS = {
    "petals": "Marigold petals", "rosePetals": "Rose petals", "lotusPetals": "Lotus petals",
    "jasminePetals": "Mogra / Jasmine petals", "cherryPetals": "Cherry blossom petals",
    "goldLeaves": "Gold leaf (Shagun)", "feathers": "Peacock feathers",
    "embers": "Sacred embers", "sparkles": "Sparkles", "confetti": "Confetti"
  };
  var GEMINI_MOTIF_LABELS = {
    "krishna": "Radha Krishna (Vrindavan)", "shiv": "Shiv Parvati (Kailash)", "radha": "Radha Rani (Lotus)",
    "ram-sita": "Sita Ram (Ayodhya)", "ganesh": "Shri Ganesh (Mangal)",
    "lakshmi": "Maa Lakshmi (Deepotsav)", "saraswati": "Maa Saraswati (Vandana)"
  };
  var GEMINI_DOODLE_LABELS = {
    "celestial": "Celestial stars & moon", "floral-vine": "Floral vines",
    "peacock-dance": "Dancing peacocks", "temple-bells": "Temple bells & diyas", "floating-lotus": "Floating lotus"
  };

  function openGeminiAssistant(card) {
    var api = window.SHUBH_GEMINI;
    if (!api) { toast("Gemini assistant is unavailable."); return; }
    var sub = SUBS[card.sub];
    var stored = api.getStoredKey();
    var storedModel = api.getStoredModel();
    var defaultLang = /hind|हिन/i.test((card.data && card.data.lang) || "") ? "हिन्दी (Hindi)" : "English";

    modal("✨ Draft with Gemini · " + sub.label, function (body, close) {
      var modelOpts = api.MODELS.map(function (m) {
        return '<option value="' + esc(m.id) + '"' + (m.id === storedModel ? " selected" : "") + ">" + esc(m.label) + "</option>";
      }).join("");

      var ui = el(
        '<div class="ai-box">' +
          '<p class="muted sm ai-intro">Generate culturally tailored wording, Hindi/Sanskrit shlokas, or translations for <strong>' + esc(sub.label) + '</strong> using your own Gemini API key. Your key stays in this browser and is never added to shared links.</p>' +
          '<details class="ai-key-box"' + (stored.key ? "" : " open") + ">" +
            '<summary>Gemini API key ' + (stored.key ? '<span class="ai-badge">Saved</span>' : '<span class="ai-badge warn">Required</span>') + "</summary>" +
            '<div class="ai-key-inner">' +
              '<label class="fld"><span class="fld-l">API key (<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get one in Google AI Studio</a>)</span>' +
                '<input id="ai-key" type="password" autocomplete="off" placeholder="AIza..." value="' + esc(stored.key) + '">' +
              "</label>" +
              '<div class="ai-key-row">' +
                '<label class="ai-check"><input type="checkbox" id="ai-remember"' + (stored.remembered ? " checked" : "") + "> Remember key in this browser</label>" +
                '<button class="linkbtn sm" id="ai-clear-key" type="button">Clear key</button>' +
              "</div>" +
            "</div>" +
          "</details>" +
          '<div class="ai-grid">' +
            '<label class="fld"><span class="fld-l">Mode</span>' +
              '<select id="ai-mode">' +
                '<option value="draft">Draft fresh wording</option>' +
                '<option value="translate">Translate &amp; polish current text</option>' +
              "</select>" +
            "</label>" +
            '<label class="fld"><span class="fld-l">Output language</span>' +
              '<select id="ai-lang">' +
                '<option value="English"' + (defaultLang === "English" ? " selected" : "") + ">English</option>" +
                '<option value="हिन्दी (Hindi)"' + (defaultLang === "हिन्दी (Hindi)" ? " selected" : "") + ">हिन्दी (Hindi)</option>" +
                '<option value="Hinglish (Hindi + English)">Hinglish (Hindi + English)</option>' +
              "</select>" +
            "</label>" +
            '<label class="fld"><span class="fld-l">Tone</span>' +
              '<select id="ai-tone">' +
                '<option value="Warm & Elegant">Warm &amp; Elegant</option>' +
                '<option value="Traditional & Sacred">Traditional &amp; Sacred</option>' +
                '<option value="Playful & Festive">Playful &amp; Festive</option>' +
                '<option value="Short & Crisp (WhatsApp-ready)">Short &amp; Crisp (WhatsApp-ready)</option>' +
              "</select>" +
            "</label>" +
            '<label class="fld"><span class="fld-l">Model</span>' +
              '<select id="ai-model">' + modelOpts + "</select>" +
            "</label>" +
          "</div>" +
          '<label class="fld"><span class="fld-l">Extra details or preferences (optional)</span>' +
            '<textarea id="ai-notes" rows="2" placeholder="e.g. Mention grandparents\' blessings, traditional Rajasthani touch, or vegetarian dinner..."></textarea>' +
          "</label>" +
          '<div class="ai-actions">' +
            '<button class="btn solid" id="ai-generate" type="button">✨ Generate draft &amp; animations</button>' +
            '<span class="muted sm" id="ai-status" role="status" aria-live="polite"></span>' +
          "</div>" +
          '<p class="form-err" id="ai-err" role="alert"></p>' +
          '<div id="ai-result" class="ai-result" hidden></div>' +
          '<details class="ai-doodle-box"' + (card.data && card.data.customDoodle ? " open" : "") + ">" +
            '<summary>✨ Moving SVG Doodle Studio (Gemini)</summary>' +
            '<div class="ai-doodle-inner">' +
              '<p class="muted sm">Describe a custom moving doodle (e.g. "peacock feather and bansuri", "smiling diya and lotus", "royal kalash") and Gemini will draw a lightweight animated SVG overlay.</p>' +
              '<div class="ai-grid">' +
                '<label class="fld"><span class="fld-l">Doodle idea</span><input id="ai-doodle-idea" type="text" placeholder="e.g. Peacock feather &amp; lotus"></label>' +
                '<label class="fld"><span class="fld-l">Motion</span><select id="ai-doodle-motion"><option value="float">Gentle float</option><option value="sway">Pendulum sway</option><option value="orbit">Soft orbit</option><option value="twinkle">Starlight twinkle</option><option value="bloom">Lotus bloom</option></select></label>' +
              "</div>" +
              '<div class="ai-actions">' +
                '<button class="btn sm solid" id="ai-doodle-btn" type="button">✨ Generate moving doodle</button>' +
                (card.data && card.data.customDoodle ? '<button class="btn sm ghost" id="ai-doodle-clear" type="button">Remove custom doodle</button>' : "") +
                '<span class="muted sm" id="ai-doodle-status" role="status" aria-live="polite"></span>' +
              "</div>" +
              '<div id="ai-doodle-preview" class="ai-doodle-preview"' + (card.data && card.data.customDoodle ? "" : " hidden") + "></div>" +
            "</div>" +
          "</details>" +
        "</div>"
      );
      body.appendChild(ui);

      var keyIn = $("#ai-key", ui);
      var rememberIn = $("#ai-remember", ui);
      var modelSel = $("#ai-model", ui);
      var genBtn = $("#ai-generate", ui);
      var statusEl = $("#ai-status", ui);
      var errEl = $("#ai-err", ui);
      var resBox = $("#ai-result", ui);
      var badge = $(".ai-badge", ui);

      $("#ai-clear-key", ui).addEventListener("click", function () {
        api.clearStoredKey();
        keyIn.value = "";
        rememberIn.checked = false;
        if (badge) { badge.textContent = "Required"; badge.classList.add("warn"); }
        toast("Gemini API key cleared");
      });

      function syncKeyStorage() {
        var k = keyIn.value.trim();
        api.setStoredKey(k, rememberIn.checked);
        if (badge) {
          badge.textContent = k ? "Saved" : "Required";
          badge.classList.toggle("warn", !k);
        }
      }
      keyIn.addEventListener("change", syncKeyStorage);
      rememberIn.addEventListener("change", syncKeyStorage);
      modelSel.addEventListener("change", function () { api.setStoredModel(modelSel.value); });

      function renderResult(draft, selectedLang) {
        resBox.hidden = false;
        resBox.innerHTML = '<p class="ai-res-h">Review &amp; choose fields to apply</p>';
        var list = el('<div class="ai-fields"></div>');

        GEMINI_FIELD_MAP.forEach(function (spec) {
          var val = draft[spec.key] || "";
          var row = el(
            '<div class="ai-field">' +
              '<label class="ai-field-top"><input type="checkbox" data-apply="' + spec.key + '"' + (val ? " checked" : "") + "><span>" + esc(spec.label) + "</span></label>" +
            "</div>"
          );
          var editor = spec.multi
            ? el('<textarea rows="2" data-val="' + spec.key + '"></textarea>')
            : el('<input type="text" data-val="' + spec.key + '">');
          editor.value = val;
          row.appendChild(editor);
          list.appendChild(row);
        });

        resBox.appendChild(list);

        var animSuggestions = [];
        if (draft.recommendedGate && GEMINI_GATE_LABELS[draft.recommendedGate]) {
          animSuggestions.push({ k: "gateAnim", label: "Opening gate", val: GEMINI_GATE_LABELS[draft.recommendedGate] });
        }
        if (draft.recommendedEffects && GEMINI_EFFECT_LABELS[draft.recommendedEffects]) {
          animSuggestions.push({ k: "effectsPick", label: "Petals / falling effect", val: GEMINI_EFFECT_LABELS[draft.recommendedEffects] });
        }
        if (draft.recommendedMotif && GEMINI_MOTIF_LABELS[draft.recommendedMotif]) {
          animSuggestions.push({ k: "motif", label: "Divine theme", val: GEMINI_MOTIF_LABELS[draft.recommendedMotif] });
        }
        if (draft.recommendedDoodles && GEMINI_DOODLE_LABELS[draft.recommendedDoodles]) {
          animSuggestions.push({ k: "doodles", label: "Moving doodles", val: GEMINI_DOODLE_LABELS[draft.recommendedDoodles] });
        }
        if (animSuggestions.length) {
          var animWrap = el('<div class="ai-field"><label class="ai-field-top"><input type="checkbox" id="ai-apply-anims" checked><span>Apply recommended animations &amp; theme</span></label><p class="muted sm" style="margin:0">' +
            animSuggestions.map(function (s) { return esc(s.label + ": " + s.val); }).join(" · ") + "</p></div>");
          resBox.appendChild(animWrap);
        }

        var applyBar = el(
          '<div class="ai-apply-bar">' +
            '<button class="btn solid" id="ai-apply" type="button">Apply selected fields</button>' +
          "</div>"
        );
        resBox.appendChild(applyBar);

        $("#ai-apply", applyBar).addEventListener("click", function () {
          var applied = 0;
          GEMINI_FIELD_MAP.forEach(function (spec) {
            var chk = $('[data-apply="' + spec.key + '"]', resBox);
            var inp = $('[data-val="' + spec.key + '"]', resBox);
            if (chk && chk.checked && inp) {
              card.data[spec.dataKey] = inp.value.trim();
              applied++;
            }
          });
          var applyAnims = $("#ai-apply-anims", resBox);
          if (applyAnims && applyAnims.checked) {
            animSuggestions.forEach(function (s) { card.data[s.k] = s.val; applied++; });
          }
          if (selectedLang === "हिन्दी (Hindi)") card.data.lang = "हिन्दी (Hindi)";
          else if (selectedLang === "English") card.data.lang = "English";
          if (!applied) { toast("Select at least one field to apply."); return; }
          save(); renderForm(); refreshPreview(); close();
          toast("Gemini wording & animations applied");
        });
      }

      function showDoodlePreview(doodle) {
        var box = $("#ai-doodle-preview", ui);
        if (!box || !doodle || !doodle.svg) return;
        box.hidden = false;
        box.innerHTML =
          '<div class="ai-doodle-stage mode-' + esc(doodle.motion || "float") + '">' + doodle.svg + "</div>" +
          '<div><strong>' + esc(doodle.title || "Custom Doodle") + '</strong><p class="muted sm" style="margin:2px 0 8px">Motion: ' + esc(doodle.motion || "float") + "</p>" +
          '<button class="btn sm solid" id="ai-doodle-use" type="button">Attach to invitation</button></div>';
        $("#ai-doodle-use", box).addEventListener("click", function () {
          card.data.customDoodle = doodle;
          save(); refreshPreview();
          toast("Custom moving doodle attached");
        });
      }
      if (card.data && card.data.customDoodle) showDoodlePreview(card.data.customDoodle);

      var clearDoodleBtn = $("#ai-doodle-clear", ui);
      if (clearDoodleBtn) {
        clearDoodleBtn.addEventListener("click", function () {
          delete card.data.customDoodle;
          save(); refreshPreview();
          var box = $("#ai-doodle-preview", ui);
          if (box) { box.hidden = true; box.innerHTML = ""; }
          toast("Custom doodle removed");
        });
      }

      var doodleBtn = $("#ai-doodle-btn", ui);
      if (doodleBtn) {
        doodleBtn.addEventListener("click", async function () {
          errEl.textContent = "";
          syncKeyStorage();
          var apiKey = keyIn.value.trim();
          if (!apiKey) {
            errEl.textContent = "Enter your Gemini API key above to generate a moving doodle.";
            var det = $(".ai-key-box", ui);
            if (det) det.open = true;
            keyIn.focus();
            return;
          }
          var dStatus = $("#ai-doodle-status", ui);
          doodleBtn.disabled = true;
          doodleBtn.textContent = "Drawing…";
          if (dStatus) dStatus.textContent = "Calling " + modelSel.value + "…";
          try {
            var res = await api.generateMovingDoodle({
              apiKey: apiKey,
              model: modelSel.value,
              occasionLabel: sub.label,
              idea: ($("#ai-doodle-idea", ui).value || "").trim(),
              motion: $("#ai-doodle-motion", ui).value
            });
            if (dStatus) dStatus.textContent = "Ready · " + res.model;
            showDoodlePreview(res.doodle);
          } catch (err) {
            errEl.textContent = err && err.message ? err.message : "Could not generate doodle.";
            if (dStatus) dStatus.textContent = "";
          } finally {
            doodleBtn.disabled = false;
            doodleBtn.textContent = "✨ Generate moving doodle";
          }
        });
      }

      genBtn.addEventListener("click", async function () {
        errEl.textContent = "";
        syncKeyStorage();
        var apiKey = keyIn.value.trim();
        if (!apiKey) {
          errEl.textContent = "Enter your Gemini API key above to generate wording.";
          var det = $(".ai-key-box", ui);
          if (det) det.open = true;
          keyIn.focus();
          return;
        }

        var selectedLang = $("#ai-lang", ui).value;
        genBtn.disabled = true;
        genBtn.textContent = "Generating…";
        statusEl.textContent = "Calling " + modelSel.value + "…";

        try {
          var result = await api.generateInvitationCopy({
            apiKey: apiKey,
            model: modelSel.value,
            mode: $("#ai-mode", ui).value,
            language: selectedLang,
            tone: $("#ai-tone", ui).value,
            notes: $("#ai-notes", ui).value,
            card: card,
            occasionLabel: sub.label
          });
          api.setStoredModel(modelSel.value);
          statusEl.textContent = "Ready · " + result.model;
          genBtn.textContent = "✨ Regenerate";
          renderResult(result.draft, selectedLang);
        } catch (err) {
          errEl.textContent = err && err.message ? err.message : "Could not generate wording.";
          statusEl.textContent = "";
          genBtn.textContent = "✨ Generate draft";
        } finally {
          genBtn.disabled = false;
        }
      });
    });
  }

  /* ============================ modal ============================ */
  function modal(title, fill) {
    var lastFocus = document.activeElement;
    var titleId = "modal_" + uid();
    var back = el('<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '"><div class="modal-head"><h2 id="' + titleId + '">' + esc(title) + '</h2><button class="icbtn" id="mclose" aria-label="Close">✕</button></div><div class="modal-body"></div></div></div>');
    document.body.appendChild(back);
    function onKey(e) {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "Tab") {
        var nodes = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])', back)
          .filter(function (elNode) { return elNode.offsetParent !== null; });
        if (!nodes.length) return;
        var first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function close() {
      document.removeEventListener("keydown", onKey);
      back.remove();
      if (lastFocus && lastFocus.isConnected && typeof lastFocus.focus === "function") lastFocus.focus();
    }
    document.addEventListener("keydown", onKey);
    $("#mclose", back).addEventListener("click", close);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    fill($(".modal-body", back), close);
    $("#mclose", back).focus();
  }

  /* ============================ boot & template handoff ============================ */
  function seedFromQuery() {
    var q = new URLSearchParams(location.search);
    var tplId = q.get("template");
    var typeQ = q.get("type");
    if (!tplId && !typeQ) return;
    var tpl = tplId && Array.isArray(window.SHUBH_TEMPLATES)
      ? window.SHUBH_TEMPLATES.find(function (t) { return t.id === tplId; })
      : null;
    var subKey = "shaadi";
    if (tpl) {
      subKey = ({ wedding: "shaadi", engagement: "sagai", reception: "reception", anniversary: "custom", birthday: "birthday", babyshower: "babyshower", housewarming: "griha", puja: "puja", party: "party" })[tpl.type] || "custom";
    } else if (typeQ && SUBS[typeQ]) {
      subKey = typeQ;
    } else if (typeQ) {
      subKey = ({ wedding: "shaadi", engagement: "sagai", housewarming: "griha" })[typeQ] || "custom";
    }
    var groupKey = ({ shaadi: "marriage", sagai: "marriage", reception: "marriage", birthday: "birthday", babyshower: "babyshower", griha: "housewarming", puja: "pooja", party: "party" })[subKey] || "custom";
    var cardData = defaultData(subKey);
    if (tpl) cardData.heading = tpl.name;
    var card = { id: uid(), sub: subKey, name: tpl ? tpl.name : SUBS[subKey].label, template: tpl ? ("catalog-" + tpl.id) : templatesFor(subKey)[0].id, data: cardData };
    var proj = { id: uid(), type: groupKey, title: (tpl ? tpl.name : GROUPS[groupKey].label), cards: [card], sets: [], createdAt: Date.now() };
    state.projects.unshift(proj);
    save();
    state.pid = proj.id;
    state.cid = card.id;
    state.screen = "editor";
    if (history.replaceState) history.replaceState(null, "", location.pathname);
  }

  /* ============================ go ============================ */
  seedFromQuery();
  render();
  if (typeof fetch === "function" && /^https?:$/i.test(location.protocol) && !/\.github\.io$/i.test(location.hostname)) {
    fetch("/api/health").then(function (r) { return r.ok ? r.json() : null; }).then(function (h) {
      if (h && h.neonConfigured) {
        state.neonAvailable = true;
        if (state.screen === "editor" && currentProject()) renderEditor();
      }
    }).catch(function () {});
  }
})();
