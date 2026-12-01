/*
 * Shubh Invite — Optional Gemini API Copy & Shloka Assistant.
 *
 * Uses the Gemini Interactions API (v1/interactions) with Structured Outputs
 * and a user-provided Gemini API key (BYOK) kept strictly in browser storage
 * and never packed into shareable invitation links.
 */
(function () {
  "use strict";

  var API_URL = "https://generativelanguage.googleapis.com/v1/interactions";
  var KEY_STORAGE = "shubh.gemini.key.v1";
  var MODEL_STORAGE = "shubh.gemini.model.v1";

  var MODELS = [
    { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Balanced, recommended)" },
    { id: "gemini-4-argon", label: "Gemini 4 Argon (Fast reasoning)" },
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra-fast)" }
  ];

  var RESPONSE_SCHEMA = {
    type: "object",
    properties: {
      topLine: {
        type: "string",
        description: "Short auspicious opening line at the very top of the invitation, such as a traditional blessing."
      },
      heroLabel: {
        type: "string",
        description: "Short phrase directly above the honoree/couple names, e.g. 'Together with their families'."
      },
      heading: {
        type: "string",
        description: "Main title of the occasion, e.g. 'Shubh Vivah' or 'शुभ विवाह'."
      },
      shloka: {
        type: "string",
        description: "Culturally authentic blessing, Sanskrit shloka, or celebratory quote in 1-4 concise lines."
      },
      invitationMessage: {
        type: "string",
        description: "Warm invitation body inviting guests to grace the occasion."
      },
      invitationAfter: {
        type: "string",
        description: "Optional brief line displayed after the names (return empty string if unnecessary)."
      },
      footer: {
        type: "string",
        description: "Warm closing line at the bottom of the invitation."
      },
      compliments: {
        type: "string",
        description: "Sign-off name for the hosting family or group, e.g. 'Sharma & Mehta Families'."
      },
      recommendedGate: {
        type: "string",
        enum: ["royal-gate", "bhagwan", "scroll", "lotus-bloom", "doli", "doors", "curtain", "unfold", "fade", "zoom"],
        description: "Best opening gate animation style for this celebration."
      },
      recommendedEffects: {
        type: "string",
        enum: ["petals", "rosePetals", "lotusPetals", "jasminePetals", "cherryPetals", "goldLeaves", "feathers", "embers", "sparkles", "confetti"],
        description: "Best falling petal or particle effect for this occasion."
      },
      recommendedMotif: {
        type: "string",
        enum: ["", "krishna", "shiv", "radha", "ram-sita", "ganesh", "lakshmi", "saraswati"],
        description: "Optional divine theme motif if appropriate, or empty string."
      },
      recommendedDoodles: {
        type: "string",
        enum: ["", "celestial", "floral-vine", "peacock-dance", "temple-bells", "floating-lotus"],
        description: "Optional moving doodle pack for the hero section."
      }
    },
    required: [
      "topLine",
      "heroLabel",
      "heading",
      "shloka",
      "invitationMessage",
      "invitationAfter",
      "footer",
      "compliments",
      "recommendedGate",
      "recommendedEffects",
      "recommendedMotif",
      "recommendedDoodles"
    ]
  };

  var DOODLE_SCHEMA = {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: "Short 2-4 word title for the doodle."
      },
      motion: {
        type: "string",
        enum: ["float", "sway", "orbit", "twinkle", "bloom"],
        description: "Animation style for the moving doodle."
      },
      svg: {
        type: "string",
        description: "Minimalist clean line-art SVG markup with viewBox='0 0 80 80', using currentColor for stroke/fill and only <path>, <circle>, <ellipse>, <rect>, <polygon>, <polyline>, <line>, or <g> elements."
      }
    },
    required: ["title", "motion", "svg"]
  };

  function safeStorage(kind) {
    try {
      return typeof window !== "undefined" && window[kind] ? window[kind] : null;
    } catch (e) {
      return null;
    }
  }

  function getStoredKey() {
    var sess = safeStorage("sessionStorage");
    var loc = safeStorage("localStorage");
    var sVal = sess ? sess.getItem(KEY_STORAGE) : "";
    if (sVal) return { key: sVal, remembered: false };
    var lVal = loc ? loc.getItem(KEY_STORAGE) : "";
    if (lVal) return { key: lVal, remembered: true };
    return { key: "", remembered: false };
  }

  function setStoredKey(key, remember) {
    var clean = String(key || "").trim();
    var sess = safeStorage("sessionStorage");
    var loc = safeStorage("localStorage");
    if (!clean) {
      clearStoredKey();
      return;
    }
    if (remember) {
      if (loc) loc.setItem(KEY_STORAGE, clean);
      if (sess) sess.removeItem(KEY_STORAGE);
    } else {
      if (sess) sess.setItem(KEY_STORAGE, clean);
      if (loc) loc.removeItem(KEY_STORAGE);
    }
  }

  function clearStoredKey() {
    var sess = safeStorage("sessionStorage");
    var loc = safeStorage("localStorage");
    if (sess) sess.removeItem(KEY_STORAGE);
    if (loc) loc.removeItem(KEY_STORAGE);
  }

  function getStoredModel() {
    var loc = safeStorage("localStorage");
    var saved = loc ? loc.getItem(MODEL_STORAGE) : "";
    for (var i = 0; i < MODELS.length; i++) {
      if (MODELS[i].id === saved) return saved;
    }
    return MODELS[0].id;
  }

  function setStoredModel(modelId) {
    var loc = safeStorage("localStorage");
    if (!loc) return;
    for (var i = 0; i < MODELS.length; i++) {
      if (MODELS[i].id === modelId) {
        loc.setItem(MODEL_STORAGE, modelId);
        return;
      }
    }
  }

  function resolveModel(modelId) {
    for (var i = 0; i < MODELS.length; i++) {
      if (MODELS[i].id === modelId) return modelId;
    }
    return MODELS[0].id;
  }

  function extractOutputText(interaction) {
    if (!interaction) return "";
    if (typeof interaction.output_text === "string" && interaction.output_text) {
      return interaction.output_text;
    }
    var steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    var trailing = [];
    for (var i = steps.length - 1; i >= 0; i--) {
      var step = steps[i];
      if (!step) continue;
      if (step.type !== "model_output") {
        if (trailing.length) break;
        continue;
      }
      var content = Array.isArray(step.content) ? step.content : [];
      var parts = [];
      for (var j = 0; j < content.length; j++) {
        var block = content[j];
        if (block && block.type === "text" && typeof block.text === "string") {
          parts.push(block.text);
        }
      }
      if (parts.length) trailing.unshift(parts.join(""));
    }
    return trailing.join("\n").trim();
  }

  function sanitizeSvg(raw) {
    if (typeof window !== "undefined" && window.SHUBH_SANITIZE && typeof window.SHUBH_SANITIZE.sanitizeSvg === "function") {
      return window.SHUBH_SANITIZE.sanitizeSvg(raw);
    }
    var s = String(raw || "").trim();
    if (!s) return "";
    if (s.indexOf("```") === 0) {
      s = s.replace(/^```(?:svg|xml)?\s*/i, "").replace(/\s*```$/, "").trim();
    }
    if (!/^<svg\b/i.test(s)) return "";
    s = s.replace(/<(script|foreignObject|iframe|object|embed|image|style|a|use|animate|animateTransform|set|feImage)\b[\s\S]*?<\/\1>/gi, "");
    s = s.replace(/<(script|foreignObject|iframe|object|embed|image|style|a|use|animate|animateTransform|set|feImage)\b[^>]*\/?>/gi, "");
    s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    s = s.replace(/\s+(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    if (/javascript:|data:text\/html|expression\s*\(|url\s*\(/i.test(s)) return "";
    if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(s)) return "";
    return s;
  }

  function parseStructuredDraft(rawText) {
    var text = String(rawText || "").trim();
    if (!text) throw new Error("Gemini returned an empty response.");
    if (text.indexOf("```") === 0) {
      text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    }
    var parsed = JSON.parse(text);
    return {
      topLine: String(parsed.topLine || "").trim(),
      heroLabel: String(parsed.heroLabel || "").trim(),
      heading: String(parsed.heading || "").trim(),
      shloka: String(parsed.shloka || "").trim(),
      invitationMessage: String(parsed.invitationMessage || "").trim(),
      invitationAfter: String(parsed.invitationAfter || "").trim(),
      footer: String(parsed.footer || "").trim(),
      compliments: String(parsed.compliments || "").trim(),
      recommendedGate: String(parsed.recommendedGate || "").trim(),
      recommendedEffects: String(parsed.recommendedEffects || "").trim(),
      recommendedMotif: String(parsed.recommendedMotif || "").trim(),
      recommendedDoodles: String(parsed.recommendedDoodles || "").trim()
    };
  }

  function parseDoodleResponse(rawText) {
    var text = String(rawText || "").trim();
    if (!text) throw new Error("Gemini returned an empty doodle response.");
    if (text.indexOf("```") === 0) {
      text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    }
    var parsed = JSON.parse(text);
    var safeSvg = sanitizeSvg(parsed.svg);
    if (!safeSvg) throw new Error("Generated SVG doodle failed safety validation.");
    var motion = /^(float|sway|orbit|twinkle|bloom)$/.test(parsed.motion || "") ? parsed.motion : "float";
    return {
      title: String(parsed.title || "Custom Doodle").trim(),
      motion: motion,
      svg: safeSvg
    };
  }

  function summarizeCardContext(card, subLabel) {
    var d = (card && card.data) || {};
    var names = [];
    if (Array.isArray(d.parties) && d.parties.length) {
      d.parties.forEach(function (p) {
        if (p && p.name) {
          names.push((p.role ? p.role + ": " : "") + p.name + (p.parents ? " (" + (p.lineage || "child of") + " " + p.parents + ")" : ""));
        }
      });
    } else if (d.names) {
      names.push(String(d.names));
    }

    return {
      occasion: subLabel || (card && card.sub) || "Celebration",
      namesOrSides: names,
      date: d.dateText || d.date || "",
      place: d.place || "",
      venueName: d["venue.name"] || "",
      hosts: d["invitation.hosts"] || "",
      currentCopy: {
        topLine: d.topLine || "",
        heroLabel: d.heroLabel || "",
        heading: d.heading || "",
        shloka: d.shloka || "",
        invitationMessage: d["invitation.message"] || "",
        invitationAfter: d["invitation.after"] || "",
        footer: d.footer || "",
        compliments: d.compliments || ""
      }
    };
  }

  function buildPrompt(options) {
    var mode = options.mode === "translate" ? "translate" : "draft";
    var lang = options.language || "English";
    var tone = options.tone || "Warm & Elegant";
    var notes = String(options.notes || "").trim();
    var ctx = summarizeCardContext(options.card, options.occasionLabel);

    var lines = [
      mode === "translate"
        ? "Task: Translate and polish the existing invitation wording into the target language and tone while preserving all proper names, dates, and cultural warmth."
        : "Task: Write fresh, heartfelt, culturally authentic Indian invitation wording for the fields in the JSON schema.",
      "Target output language: " + lang,
      "Desired tone: " + tone,
      "Invitation details JSON:",
      JSON.stringify(ctx, null, 2)
    ];
    if (notes) lines.push("Host preferences / extra instructions: " + notes);
    lines.push(
      "Guidelines:",
      "- Keep every field concise and mobile/WhatsApp-friendly.",
      "- Do not invent specific dates, phone numbers, or addresses not present in the details.",
      "- When writing in Hindi (हिन्दी), use natural, respectful Devanagari script (e.g. 'शुभ विवाह', 'सादर निमंत्रण').",
      "- When writing in Hinglish, blend warm English with affectionate Hindi expressions in Latin script.",
      "- If hosts or family names are provided, tailor 'compliments' naturally; otherwise provide a tasteful generic family sign-off.",
      "- Recommend fitting 'recommendedGate', 'recommendedEffects', 'recommendedMotif', and 'recommendedDoodles' for the occasion.",
      "- Return valid JSON matching the requested schema."
    );
    return lines.join("\n");
  }

  async function generateInvitationCopy(options) {
    var opts = options || {};
    var apiKey = String(opts.apiKey || "").trim();
    if (!apiKey) {
      throw new Error("Please enter your Gemini API key first.");
    }
    var fetchFn = opts.fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!fetchFn) {
      throw new Error("Fetch API is unavailable in this environment.");
    }

    var model = resolveModel(opts.model);
    var body = {
      model: model,
      store: false,
      system_instruction:
        "You are an expert Indian celebration invitation writer fluent in English, Hindi (Devanagari), and Hinglish, with deep knowledge of traditional Sanskrit shlokas and modern festive etiquette. Output strictly the requested JSON fields.",
      input: buildPrompt(opts),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: RESPONSE_SCHEMA
      }
    };

    var res = await fetchFn(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body)
    });

    var payload;
    try {
      payload = await res.json();
    } catch (e) {
      payload = null;
    }

    if (!res.ok) {
      var errMsg = (payload && payload.error && payload.error.message) || ("Gemini API request failed (" + res.status + ").");
      throw new Error(errMsg);
    }

    var rawText = extractOutputText(payload);
    return {
      model: payload && payload.model ? payload.model : model,
      draft: parseStructuredDraft(rawText),
      usage: payload && payload.usage ? payload.usage : null
    };
  }

  async function generateMovingDoodle(options) {
    var opts = options || {};
    var apiKey = String(opts.apiKey || "").trim();
    if (!apiKey) {
      throw new Error("Please enter your Gemini API key first.");
    }
    var fetchFn = opts.fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!fetchFn) {
      throw new Error("Fetch API is unavailable in this environment.");
    }

    var model = resolveModel(opts.model);
    var promptText = [
      "Design a lightweight, decorative Indian wedding/celebration SVG line-art doodle.",
      "Occasion: " + (opts.occasionLabel || "Celebration"),
      "Requested motif/subject: " + (opts.idea || "Floral diya & lotus ornament"),
      "Preferred motion: " + (opts.motion || "float"),
      "Strict SVG constraints:",
      "- Root element must be <svg viewBox=\"0 0 80 80\">.",
      "- Use only currentColor for stroke/fill so it blends with any gold/pastel theme.",
      "- Keep under 12 clean geometric primitives (<path>, <circle>, <ellipse>, <rect>, <polygon>, <line>, <g>).",
      "- No <script>, <style>, <image>, <foreignObject>, or event attributes."
    ].join("\n");

    var res = await fetchFn(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        model: model,
        store: false,
        system_instruction: "You create minimalist ornamental SVG doodles for Indian invitation cards.",
        input: promptText,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: DOODLE_SCHEMA
        }
      })
    });

    var payload;
    try { payload = await res.json(); } catch (e) { payload = null; }
    if (!res.ok) {
      var errMsg = (payload && payload.error && payload.error.message) || ("Gemini API request failed (" + res.status + ").");
      throw new Error(errMsg);
    }

    return {
      model: payload && payload.model ? payload.model : model,
      doodle: parseDoodleResponse(extractOutputText(payload))
    };
  }

  window.SHUBH_GEMINI = {
    API_URL: API_URL,
    MODELS: MODELS,
    RESPONSE_SCHEMA: RESPONSE_SCHEMA,
    DOODLE_SCHEMA: DOODLE_SCHEMA,
    getStoredKey: getStoredKey,
    setStoredKey: setStoredKey,
    clearStoredKey: clearStoredKey,
    getStoredModel: getStoredModel,
    setStoredModel: setStoredModel,
    extractOutputText: extractOutputText,
    sanitizeSvg: sanitizeSvg,
    parseStructuredDraft: parseStructuredDraft,
    parseDoodleResponse: parseDoodleResponse,
    buildPrompt: buildPrompt,
    generateInvitationCopy: generateInvitationCopy,
    generateMovingDoodle: generateMovingDoodle
  };
})();
