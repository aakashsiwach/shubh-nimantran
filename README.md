# 🪔 Shubh Nimantran

**Beautiful, animated invitation websites for Indian occasions. No coding needed.**

Edit one file, drop your photos into a folder, and your invitation is online with a link you can share on WhatsApp.

👉 **Live demo:** https://aakashsiwach.github.io/shubh-nimantran/ opens a gallery of every design. Tap one to open the full animated invitation.

<p align="center">
  <img src="docs/wedding-gate.jpg" width="230" alt="Opening screen with doors">
  <img src="docs/wedding-hero.jpg" width="230" alt="Wedding invitation without photo">
  <img src="docs/with-photo.jpg" width="230" alt="Wedding invitation with a cover photo">
  <img src="docs/birthday.jpg" width="230" alt="Birthday invitation">
</p>

## 🛠️ Build it in your browser (no code) — `builder.html`

Open **`builder.html`** (linked from the home page as **“Create your invitation”**) to make an invitation **without touching `config.js`**:

1. **Set a local PIN** (phone/email + PIN). Your drafts are saved in *this browser*.
2. **Pick an occasion** — Marriage, Birthday, Party, Pooja, Baby & Kids, Housewarming or Custom.
3. **Add sub-invitations** to the set — e.g. Sagai, Haldi, Mehndi, Sangeet, Shaadi, Reception. Each gets its own design and form.
4. **Fill the form** (headings, the two sides with parents & address, date, venue + map link, programme, phones, timings). Rows reorder with ▲▼, so the **position is yours to manage**. A **live preview** updates as you type.
5. **Share a link:**
   - **Copy this link** — shares the one invitation you're editing.
   - **Who gets what** — make a *set* (only Sagai · Sagai + Shaadi · all) and copy one **grouped link** for those guests. It opens `group.html`, a chooser of just that set.

Everything is packed **into the link itself** (`#i=…` / `#g=…`), so sharing needs **no server** — it still hosts free on GitHub Pages. (This is the free **Phase 1**. Personalised per-guest links and reminders are planned for Phase 2.)

> Photos/music in the builder are added as **URLs** (paste a link to the image/MP3). The `photos/` and `music/` folders are used by the classic `config.js` flow below.

---

## 🎨 Original template collection — websites + videos

The gallery now includes **112 original invitation presets** across eleven collections: Wedding (40), Divine & Spiritual Wedding (6), Devotional Puja (6), Engagement (10), Anniversary (6), Birthday (10), Baby & Kids (8), Housewarming (6), Puja (6), Festivals (6), and Parties (8). These are original combinations of palettes, typography styles, motifs and motion effects—not copied InviteMaker artwork or video assets.

Every catalogue design can be opened as an interactive invitation website. The **Create your invitation** builder also exposes matching catalogue presets for the selected occasion.

### Animated invitation video studio — `video.html`

Open **Create an invitation video** from the gallery to customize names, heading, date, venue and message. The studio renders a 9:16 animated canvas and records a 12-second clip locally in the browser. It exports **MP4 when the browser supports MP4 recording**, otherwise WebM. Use a current Chrome or Edge browser over HTTPS or localhost; no backend or uploaded personal data is required. This is a browser-rendered motion design, not a server-side full-HD video service.

## ✨ What you get

- **112 original visual presets** across 11 occasion collections, plus 11 invitation content types: Wedding, Engagement (Sagai), Reception, Anniversary, Birthday, Griha Pravesh, Godh Bharai, Naamkaran, Mundan, Puja / Katha, and Party
- **Works with or without photos.** Add photos and they appear automatically. Without photos you get a decorated design.
- **Animations:** falling marigold petals, a swaying toran, ringing temple bells, flickering diyas, a rotating mandala, confetti, balloons, hearts and sparkles
- **Opening doors.** Guests tap "Open Invitation" and the doors swing open.
- **Personal greeting.** Send `…/?to=Gupta Family` and the guest sees *"Dear Gupta Family,"*
- **Live countdown** to the big day
- **Event schedule** (Haldi, Mehendi, Sangeet…) with icons
- **Photo gallery** with a full-screen viewer that you can swipe on phones
- **Venue** with a Google Maps "Get directions" button
- **Add to calendar** (Google Calendar or the phone's calendar)
- **Background music** (optional)
- Works on phones and computers, supports Hindi text, and is free to host on GitHub Pages

---

## 🚀 Make your invitation in 5 steps

### 1. Get your own copy
Click the green **Use this template** button, then **Create a new repository**. Give it a name, e.g. `sharma-wedding`.

> No button? Click **Fork** instead, or use **Code → Download ZIP** to work on your computer.

### 2. Fill in your details
Open **`config.js`** and click the ✏️ pencil icon. Change the text inside the "quotes": names, date, events and venue. Then click **Commit changes**.

```js
type: "wedding",                 // wedding, birthday, housewarming, babyshower …
names: ["Ananya", "Arjun"],      // one or two names
date: "2027-02-14T19:30",        // YYYY-MM-DDTHH:MM (24-hour)
place: "Jaipur",
```

> ⚠️ Keep the quotes `" "` and the commas `,` at the end of lines. If the page shows **"Almost there!"**, a comma or quote is missing. The message tells you which line to check.

### 3. Add photos (optional)
Open the **`photos`** folder, then **Add file → Upload files**:

| File name | Where it shows |
|---|---|
| `photos/cover.jpg` | Main photo at the top, in a gold arch frame |
| `photos/gallery/1.jpg`, `2.jpg`, `3.jpg` … | Photo gallery |

- Number the gallery photos **1, 2, 3 … with no gaps**. The page stops looking when a number is missing.
- `.jpg`, `.jpeg`, `.png` and `.webp` all work.
- **No photos?** Skip this step. The page shows a decorated design instead.
- Keep each photo under ~500 KB so the page loads fast. You can shrink photos for free at [squoosh.app](https://squoosh.app).

### 4. Add music (optional)
Upload an MP3 as **`music/song.mp3`**. Phones only play music after a tap, so it starts when the guest taps **Open Invitation**. A 🔊 button lets guests turn it off.

### 5. Put it online (free)
Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, then pick **`main`** and **`/ (root)`** and click **Save**.

After 1–2 minutes your invitation is live at:

```
https://YOUR-USERNAME.github.io/YOUR-REPO-NAME/
```

Every time you change `config.js` or add photos, the site updates by itself within a minute or two.

### What opens at your link?
By default the main link opens a **gallery of all designs**, and your own invitation is at **`…/invite.html`**. To open your invitation straight away at the main link, set this at the top of `config.js`:

```js
home: "invitation",
```

---

## 💌 Sharing tips

- **Personal links:** add `?to=` and the guest's name. Use `%20` for spaces:
  `https://you.github.io/sharma-wedding/invite.html?to=Gupta%20Family` shows *Dear Gupta Family,*
- **Nice WhatsApp preview:** in `invite.html`, edit the `og:title`, `og:description` and `og:image` lines near the top. `og:image` must be a full link, e.g. `https://you.github.io/sharma-wedding/photos/cover.jpg`.
- **Privacy:** on a free GitHub account, Pages sites are public. Anyone with the link can see the page. Don't put home addresses or phone numbers there if you're not comfortable sharing them.

---

## 🎨 Invitation types

Set `type` in `config.js`. Each type sets its colours, animations, decorations and default heading. You can still change any of them.

| `type` | Default heading | Look & animations |
|---|---|---|
| `wedding` | Shubh Vivah | Maroon & gold · petals, toran, bells, diyas, mandala |
| `engagement` | Engagement Ceremony | Rose & gold · petals, hearts |
| `reception` | Wedding Reception | Royal blue & gold · sparkles |
| `anniversary` | Anniversary Celebration | Royal blue · hearts, sparkles |
| `birthday` | Birthday Party | Purple · confetti, balloons, bunting |
| `housewarming` | Griha Pravesh | Emerald & gold · petals, toran, diyas |
| `babyshower` | Godh Bharai | Blush pink · bubbles, hearts, bunting |
| `naming` | Naamkaran Ceremony | Sky blue · sparkles, bubbles |
| `mundan` | Mundan Sanskar | Saffron · petals, toran, diyas |
| `puja` | Puja & Prasad | Saffron · petals, sparkles, diyas, mandala |
| `party` | Celebration | Black & gold · sparkles, confetti |

**Preview any type:** open the gallery (your main link) and tap a design, or go directly to `…/invite.html?example=birthday`. The sample files are in the [`examples`](examples) folder. Copy one into `config.js` to start from it.

### Change colours
Set `palette` to one of: `maroon`, `rose`, `royal`, `emerald`, `saffron`, `blush`, `sky`, `party`, `night`, the energetic `sunset`, `fiesta`, `tropical`, `grape`, or the light cream/pastel `ivory`, `pearl`, and `redcream`.

### Design elements (Canva-style)
The builder's **Design & layout** section (and these config keys) let you add:
```js
emblem: "ganesh",            // ganesh · om · diya · ring · kalash · heart · star
decor:  ["arch", "florals"], // "arch" = temple/mehrab frame · "florals" = rose & leaf corners
palette: "ivory",            // a light cream & gold background (or "pearl" for soft pastel)
```
Ready-made themes **Cream & Gold**, **Royal Arch**, **Pastel Minimal**, **Floral**, **Festive**, **Botanical** and **Royal** combine these into one-tap looks, available for every occasion so a whole set stays consistent.

### Language, map link, calendar & compact layout
```js
lang:    "hi",          // "en" (English) or "hi" (Hindi) — translates the fixed text
map:     "none",        // hide the "View location on Google Maps" link (default: shown)
density: "comfortable", // more spacing (default is compact = less scrolling)
```
Pick **English or हिन्दी** in the builder (Design & layout). All the fixed text — countdown, venue, calendar and buttons — switches language, and default headings/opening titles get Hindi versions. Every invitation also has a **one-tap language toggle** in the corner so guests can switch. Pages are **compact by default** to reduce scrolling.
The venue section shows an eye-catching **map link** with a location pin that opens the venue in Google Maps — it uses the `venue.mapLink` you paste (which points to the exact place) or searches the venue name + address. The **Save the Date** block offers *Add to Google Calendar* and *Add to phone calendar* so guests can set a reminder.

### Change the animations
```js
effects: ["petals", "sparkles"],   // petals confetti balloons hearts sparkles bubbles  ([] = none)
decor:   ["toran", "diyas"],       // toran bunting bells mandala diyas
style:   "playful",                // "elegant" (calligraphy) or "playful" (round & fun)
gate:    false,                    // skip the opening doors
```

Guests whose phones are set to *Reduce motion* automatically see a version without animations.

---

## 🧪 Development and checks

The site itself has no build step or runtime dependencies. Node.js 20+ is only needed to run the repository checks:

```bash
npm test
```

The test suite checks JavaScript syntax, the classic invitation configuration, published repository links, removed WhatsApp RSVP links, API security/CORS/validation, migration idempotency/checksums, and Unicode-safe invitation payload encoding. GitHub Actions runs the same checks on pushes to `main` and pull requests.

## 🔐 Privacy and security

Client-only `#i=` / `#g=` links keep drafts in browser `localStorage` and pack public invitation data in the URL fragment. When hosted on Vercel with Neon DB enabled, cloud `?slug=` updates, deletion, and viewing guest RSVP phone numbers require the host's 32-char **Host Recovery Key** (`X-Edit-Token`, stored as a SHA-256 hash). See [SECURITY.md](SECURITY.md) and [DEPLOY.md](DEPLOY.md) for details.

## 🧪 Try it on your computer

Download the ZIP, unzip it, and **double-click `index.html`** (the gallery) or **`invite.html`** (your invitation). They open in your browser. Nothing to install.

## 📁 What's inside

```
index.html          ← home page: gallery of all designs
builder.html        ← no-code builder: create invitation sets & share links
group.html          ← opens a shared grouped link (a set of invitations)
invite.html         ← your invitation (edit only the preview tags at the top)
config.js           ← ✏️ YOUR DETAILS — edit this
photos/cover.jpg    ← optional main photo
photos/gallery/     ← optional 1.jpg, 2.jpg, 3.jpg …
music/song.mp3      ← optional background music
examples/           ← sample settings for every type
assets/             ← design & code (no need to touch)
```

## ❓ Problems?

| Problem | Fix |
|---|---|
| Page says **"Almost there!"** | A comma or quote is missing in `config.js`. Check the line you changed last. |
| Photos don't show | Check the names: `cover.jpg` and `gallery/1.jpg`. GitHub treats `Cover.JPG` and `cover.jpg` as different names. Number gallery photos with no gaps. |
| Link shows 404 | Wait 2 minutes after turning on Pages, and check that **Settings → Pages** says *Your site is live*. |
| Countdown is missing | The date must be in the future and in the format `"2027-02-14T19:30"`. |

---

Made with ❤️ for Indian celebrations. Free to use under the [MIT License](LICENSE). Fonts from Google Fonts (Open Font License).

**Credits:** the demo couple photo (`assets/couple-photo.jpg`) is from [Pexels](https://www.pexels.com/) under the free Pexels License (no attribution required) — it's only a placeholder; add your own photo via `photos/cover.jpg` or the builder's cover field. An alternate hand-drawn illustration is in `assets/couple.svg`.


### Shorter invitation links

New website and grouped invitation links are compressed in the browser using DEFLATE before being placed in the URL fragment. The invitation remains self-contained, so GitHub Pages does not need a database or link-shortening service. Existing uncompressed links continue to open. The actual length reduction depends on how much text, event detail and media metadata the invitation contains; images themselves are not embedded by the builder.

### Devotional and animated designs

The template catalogue includes original devotional wedding and puja themes such as Radha Krishna, Radha Rani, Shiv Parvati / Shiv Shakti, Sita Ram, Lakshmi and Saraswati. These themes use their own illustrated SVG hero motifs, theme-specific colour treatments, animated lotus ornaments, peacock-feather particles, glowing embers, and entrance transitions. Motion respects the device's reduced-motion accessibility setting.

### ✨ Draft with Gemini (optional AI copy & shloka assistant)

Inside **`builder.html`**, tap **✨ Draft with Gemini** in any invitation's editor header to generate or translate culturally authentic wording (`topLine`, `heading`, `shloka`, `invitation.message`, `footer`, and `compliments`), recommended gates/petals/divine themes, or custom moving SVG doodles in **English**, **हिन्दी (Hindi)**, or **Hinglish** using Google's Gemini Interactions API (`gemini-4-hydrogen`).

- **Bring your own key:** Paste a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). By default it stays only in `sessionStorage` for your current tab (with an option to remember it in `localStorage`), and it is never packed into shared `#i=` or `#g=` invitation links.
- **Zero-retention requests:** Requests set `store: false` and send directly from your browser to `https://generativelanguage.googleapis.com/v1/interactions`, keeping the site 100% static and GitHub Pages compatible.

### 🌐 Production Architecture (Vercel + Neon DB & Static Mirrors) + 9:16 Wedding Scroll Story

- **[wedding-invite.html](wedding-invite.html)** provides a dedicated 10-card `9:16` scroll-story wedding invite (paper scroll reveal, instant rose/lotus petals, Google Calendar integration, swipeable event dress codes, wishes, photo dropzone, and Google Maps).
- **[DEPLOY.md](DEPLOY.md)** documents the production split: **Vercel** hosts the UI + `/api/*` serverless backend (`/api/health`, `/api/invitations`, `/api/wishes`, `/api/rsvp`) + **Neon PostgreSQL** (via versioned migrations in `db/migrations/` and the least-privilege `shubh_runtime` role in [db/roles.sql](db/roles.sql)), while **GitHub Pages** and **Render Static** serve client-only static mirrors using `#i=`/`#g=` links.
