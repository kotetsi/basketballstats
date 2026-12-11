# Rebranding Hi-Fi (μέρος 1: κιτ, site, social) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Να αλλάξει η εμφάνιση και ο ήχος του BasketballStats σε «Hi-Fi» παντού (site σε 5 γλώσσες, κάρτες, Stories, Reels), από μία κοινή πηγή, χωρίς καμία αλλαγή σε URL/τίτλους/SEO.

**Architecture:** Ένα αρχείο `src/brand.mjs` κρατά χρώματα, γραμματοσειρές και διαδρομές. Το `src/app.css` και κάθε script κάρτας/βίντεο τα παίρνουν από εκεί. Οι γραμματοσειρές και ο ήχος είναι αρχεία μέσα στο repo, ώστε να δουλεύουν και στο GitHub Actions. Η δουλειά γίνεται σε branch `rebrand-hifi` και μπαίνει στο main με ένα PR, ώστε site και social να αλλάξουν την ίδια μέρα.

**Tech Stack:** Node ≥18 (ESM), `node:test`, Playwright (render καρτών/βίντεο), ffmpeg/ffprobe, npm `@fontsource/sofia-sans-semi-condensed` και `@fontsource/jetbrains-mono` (μόνο για να πάρουμε τα woff2· όχι runtime dependency).

**Spec:** `docs/superpowers/specs/2026-12-11-rebranding-hifi-design.md` (§1–§12). Το μέρος 2 (φωνή: υπογραφή High Fidelity, «Ποιοι είμαστε», «Το ρεκόρ μας») θα έχει δικό του plan μετά το merge αυτού.

## Global Constraints

- Χρώματα: αλουμίνιο `#D8DBDE`, οθόνη `#111111`, κείμενο πάνω σε αλουμίνιο `#111111`, LED `#2BE36B`. Dark mode: οθόνη `#0B0C0D`, κείμενο `#E9ECEF`, γραφίτης (απόχρωση του builder, κοντά στο `#2A2D31`).
- Το LED πράσινο ποτέ ως φόντο μεγάλης επιφάνειας και ποτέ ως χρώμα κειμένου πάνω σε αλουμίνιο. Μόνο πάνω σε οθόνη ή ως τελεία/λωρίδα.
- Γραμματοσειρές: Sofia Sans Semi Condensed (κείμενο και τίτλοι) και JetBrains Mono (νούμερα), self-hosted, υποσύνολα greek + latin + latin-ext + cyrillic. Κανένα `fonts.googleapis.com` πουθενά.
- Απαγορευμένα (legacy) χρώματα σε `src/`, `scripts/`, `build.mjs` (εκτός `src/team-colors.mjs`): `#13161d #e9773f #f28c28 #142a43 #1d2331 #e4572e #3a2419 #fff0df #1b1f28 #0b0d12 #1d2330 #262c3a #3a4152`.
- Χρώμα ομάδας μόνο ως μικρή λωρίδα/ετικέτα ομάδας, όχι accent ολόκληρης κάρτας.
- Χωρίς emoji σε μενού, footer και εικονίδια της αρχικής.
- Καμία αλλαγή σε URL, `<title>`, meta description, canonical, hreflang, JSON-LD, sitemaps.
- Αντίθεση κειμένου ≥ 4.5:1 (WCAG AA) σε φωτεινό και σκοτεινό.
- Κανένα κόστος: μόνο υλικά OFL/CC0 ή άδειες που επιτρέπουν χρήση σε όλα τα δίκτυα χωρίς αναφορά στο βίντεο.
- Οι κάρτες pick/result μένουν εκτός TikTok, όπως σήμερα.
- Τα workflows `daily-social.yml` και `update.yml` πρέπει να συνεχίσουν να τρέχουν: κάθε script κάρτας/βίντεο πρέπει να δουλεύει χωρίς δίκτυο για γραμματοσειρές.
- Commits με author `kotetsi <kotetsi@users.noreply.github.com>`. Δουλειά σε branch `rebrand-hifi`, merge μόνο μετά από έγκριση του Νίκου στα screenshots.

## Review Focus

1. **Μεγάλα ονόματα στη στενή γραμματοσειρά** (π.χ. «ΣΑΝΤΙΑΓΚΟ ΓΙΟΥΣΤΕΒΑΚΗΣ» ή Μπαλτσερόφσκι σε κάρτα 1080 px): πρέπει να χωράνε χωρίς να κόβονται ή να βγαίνουν από το πλαίσιο. → Task 6, `card fits long names`.
2. **Τρεις καταστάσεις θέματος** (`data-theme="dark"`, `"light"`, τίποτα + `prefers-color-scheme`): το site διαβάζεται σωστά και στις τρεις. → Task 2, `theme blocks`.
3. **Τουρκικοί/σερβικοί χαρακτήρες** (ğ ş İ ı č ć đ ž): εμφανίζονται με τη νέα γραμματοσειρά, όχι με fallback. → Task 1, `font subsets`.
4. **Ομάδες με πράσινα χρώματα** (Παναθηναϊκός, Ζάλγκιρις): το χρώμα ομάδας να μη μοιάζει με το LED «σωστό/σερί». → Task 6, `team colour is a tag only`.
5. **Ήχος που λείπει ή είναι πιο σύντομος από το βίντεο:** το βίντεο βγαίνει με ήχο σωστής διάρκειας (loop/fade) και, αν λείπουν τα αρχεία, με fallback, χωρίς να σπάσει το workflow. → Task 8, `soundtrack duration` και `soundtrack fallback`.

---

### Task 0: Βάση SEO (στιγμιότυπο πριν από κάθε αλλαγή)

**Files:**
- Create: `scripts/seo-snapshot.mjs`
- Create: `scripts/seo-compare.mjs`
- Create: `test/fixtures/seo-snapshot-pre-rebrand.json` (παράγεται, όχι χειροκίνητα)
- Create: `test/rebrand-seo.test.mjs` (μπαίνει στο `POST_BUILD` του `scripts/run-tests.mjs`)

**Interfaces:**
- Produces: `seoSnapshot(distDir: string) -> { [relPath: string]: { title: string, description: string, canonical: string, hreflang: string[], jsonld: string } }`

- [ ] **Step 1:** `git checkout -b rebrand-hifi` από το `origin/main`.
- [ ] **Step 2:** Γράψε `seoSnapshot()`: διαβάζει κάθε `dist/**/index.html` και κρατά τα πέντε πεδία (JSON-LD ως ενωμένο κείμενο όλων των `<script type="application/ld+json">`).
- [ ] **Step 3:** `node build.mjs --offline` και μετά `node scripts/seo-snapshot.mjs > test/fixtures/seo-snapshot-pre-rebrand.json`. Αναμενόμενο: ~9.200 σελίδες.
- [ ] **Step 4:** Test `seo unchanged by rebrand`: `assert.deepEqual(seoSnapshot('dist'), fixture)`. Επειδή τα δεδομένα αλλάζουν κάθε μέρα, το fixture ξαναπαράγεται πάντα **από τον κώδικα του `origin/main` με το ίδιο `data/`**. Γι' αυτό υπάρχει και `scripts/seo-compare.mjs`: φτιάχνει `git worktree` του `origin/main`, αντιγράφει το `data/` του branch, κάνει build εκεί και γράφει το fixture. Μετά κάνει build το branch και τρέχει το test. Το test πρέπει να πιάνει κάθε αλλαγή σε οποιοδήποτε από τα 5 πεδία που οφείλεται σε κώδικα.
- [ ] **Step 5:** Τρέξε το test πάνω στο ίδιο build. Αναμενόμενο: PASS.
- [ ] **Step 6:** Commit «Rebrand: στιγμιότυπο SEO πριν από την αλλαγή».

### Task 1: Κιτ brand (χρώματα, γραμματοσειρές)

**Files:**
- Create: `src/brand.mjs`
- Create: `src/fonts/` (woff2 από `@fontsource`: Sofia Sans Semi Condensed 500/700/800, JetBrains Mono 500/800· greek, latin, latin-ext, cyrillic) και `src/fonts/LICENSE-OFL.txt`
- Modify: `build.mjs` (αντιγραφή `src/fonts/*` → `dist/assets/fonts/`, δίπλα στη γραμμή ~1376 που αντιγράφει το `app.css`)
- Test: `test/brand.test.mjs`

**Interfaces:**
- Produces:
  - `BRAND = { light: { face, screen, ink, inkOnScreen, led, muted, line, bad }, dark: { … ίδια κλειδιά }, font: { text: 'Sofia Sans Semi Condensed', mono: 'JetBrains Mono' } }`
  - `fontFaceCss({ embed = false, base = '/assets/fonts/' }) -> string`: `@font-face` κανόνες. Με `embed: true` τα `src` είναι `data:font/woff2;base64,…`, για τις σελίδες του Playwright που φορτώνονται με `setContent`.
  - `contrast(hexA, hexB) -> number`: λόγος αντίθεσης WCAG.

- [ ] **Step 1:** Tests:
  - `brand values`: `BRAND.light.face === '#D8DBDE'`, `BRAND.light.screen === '#111111'`, `BRAND.light.led === '#2BE36B'`, `BRAND.dark.screen === '#0B0C0D'`, `BRAND.dark.ink === '#E9ECEF'`.
  - `contrast`: `contrast('#FFFFFF','#000000') ≈ 21`. Για κάθε θέμα: `contrast(ink, face) ≥ 4.5`, `contrast(inkOnScreen, screen) ≥ 4.5`, `contrast(led, screen) ≥ 4.5`. Επιπλέον `contrast(BRAND.light.led, BRAND.light.face) < 4.5` (τεκμηριώνει γιατί το LED δεν μπαίνει ως κείμενο σε αλουμίνιο).
  - `font subsets`: για κάθε οικογένεια και βάρος υπάρχουν αρχεία `-greek-`, `-latin-`, `-latin-ext-`, `-cyrillic-`. Το `fontFaceCss()` περιέχει `unicode-range` και καμία `http`.
  - `embed fonts`: `fontFaceCss({embed:true})` περιέχει `data:font/woff2;base64,` και όχι `url(/`.
- [ ] **Step 2:** `node --test test/brand.test.mjs`. Αναμενόμενο: FAIL (δεν υπάρχει το `src/brand.mjs`).
- [ ] **Step 3:** `npm i --no-save @fontsource/sofia-sans-semi-condensed @fontsource/jetbrains-mono` και αντιγραφή μόνο των woff2 που χρειάζονται στο `src/fonts/`, με τα `unicode-range` από τα CSS των πακέτων. Υλοποίηση του `src/brand.mjs`. Οι αποχρώσεις που αφήνει ανοιχτές το spec (γραφίτης, `bad`, `muted`, `line`) διαλέγονται ώστε να περνούν τα tests αντίθεσης.
- [ ] **Step 4:** Tests PASS· `node build.mjs --offline` τελειώνει με «Έτοιμο» και υπάρχει `dist/assets/fonts/`.
- [ ] **Step 5:** Commit «Rebrand: κιτ Hi-Fi (χρώματα, γραμματοσειρές)».

### Task 2: Site: tokens, γραμματοσειρές, θέματα

**Files:**
- Modify: `src/app.css:1-17` (`:root`, dark media query, `[data-theme]`), `--display` και `--body`
- Modify: `build.mjs:~1807-1809` και `~5570` (αφαίρεση Google Fonts, προσθήκη `<link rel="preload">` για 2 βασικά woff2)
- Modify: `src/app.css` (εισαγωγή του `fontFaceCss()` στην αρχή, από το build, ή στατικό αντίγραφο που ελέγχεται από test)
- Test: `test/brand-site.test.mjs`

**Interfaces:**
- Consumes: `BRAND`, `fontFaceCss` από το Task 1.
- Produces: CSS μεταβλητές που χρησιμοποιούν τα επόμενα tasks: `--face`, `--screen`, `--ink`, `--ink-screen`, `--led`, `--muted`, `--line`, `--bad`, `--mono`. Τα παλιά ονόματα (`--bg`, `--surface`, `--accent`, `--band`, `--good`, `--low` κ.λπ.) **μένουν ως aliases** προς τα νέα, ώστε να μη σπάσουν οι κανόνες που τα χρησιμοποιούν.

- [ ] **Step 1:** Tests:
  - `tokens from brand`: τα τρία μπλοκ του `app.css` (`:root`, `@media (prefers-color-scheme: dark){:root:not([data-theme="light"])`, `:root[data-theme="dark"]`) έχουν τις τιμές του `BRAND.light`/`BRAND.dark`.
  - `theme blocks`: υπάρχουν και τα τρία μπλοκ, με τις ίδιες τιμές στα δύο σκοτεινά.
  - `no google fonts`: κανένα `fonts.googleapis.com` ή `fonts.gstatic.com` σε `build.mjs`, `src/**`.
  - `fonts in css`: `--body` αρχίζει από `"Sofia Sans Semi Condensed"` και `--mono` από `"JetBrains Mono"`.
- [ ] **Step 2:** Τρέξε. Αναμενόμενο: FAIL.
- [ ] **Step 3:** Υλοποίηση. Τα νούμερα σε πίνακες, σκορ, τιμές και ποσοστά παίρνουν `font-family: var(--mono)` με `font-variant-numeric: tabular-nums`. Ο builder εντοπίζει τις κλάσεις (π.χ. κελιά πινάκων `td.n`, `.jersey`, `.score`).
- [ ] **Step 4:** Tests PASS, build «Έτοιμο», `test/rebrand-seo.test.mjs` PASS.
- [ ] **Step 5:** Commit «Rebrand: tokens και γραμματοσειρές στο site».

### Task 3: Site: εκκαθάριση παλιών χρωμάτων

**Files:**
- Modify: `src/app.css` (≈385 hex), `src/quiz/five.css`, `src/quiz/quiz.css`, `src/gbl/pages.mjs`, `src/fantasy/opt.js`, `src/fantasy/manager.js`, `src/fantasy/transfer.js`, `src/compare/ui.js`, `src/shots/ui.js`, `src/game/wp.mjs`, `build.mjs` (28 hex inline), `scripts/portal-home.mjs`
- Test: `test/brand-legacy.test.mjs`

**Interfaces:**
- Consumes: CSS μεταβλητές του Task 2. Σε JS που χρειάζεται τιμή (canvas, SVG strings), `getComputedStyle(document.documentElement).getPropertyValue('--led')`.

- [ ] **Step 1:** Test `no legacy colours`: καμία από τις απαγορευμένες τιμές (Global Constraints, χωρίς διάκριση πεζών/κεφαλαίων) σε `src/**` (εκτός `src/team-colors.mjs`), `build.mjs`, `scripts/portal-home.mjs`.
- [ ] **Step 2:** Τρέξε. Αναμενόμενο: FAIL με λίστα αρχείων.
- [ ] **Step 3:** Αντικατάσταση. Κάθε χρώμα που αντιστοιχεί σε ρόλο (φόντο, επιφάνεια, accent, γραμμή, καλό/κακό) γίνεται `var(--…)`. Τα «χρώματα θερμομέτρου» (`--hot`…`--cold`) μένουν ως κλίμακα, αλλά προσαρμόζονται ώστε να περνούν αντίθεση πάνω σε `--face` και `--screen`. Μπλοκ που στο mockup είναι «οθόνες» (βαθμολογία, μεγάλο νούμερο, πρόβλεψη αγώνα, κάρτα παίκτη πάνω) παίρνουν `background: var(--screen); color: var(--ink-screen)`.
- [ ] **Step 4:** Tests PASS· build «Έτοιμο»· SEO test PASS.
- [ ] **Step 5:** Commit «Rebrand: όλα τα χρώματα του site από τα tokens».

### Task 4: Site: πρόσοψη (μπάρα, λογότυπο, μενού), emoji

**Files:**
- Modify: `src/shell.html:1-12` (μπάρα/λογότυπο/μενού) και `:266` (footer)
- Modify: `build.mjs` (ετικέτες μενού/footer με emoji: 🩹 🔄 🛒 🎯 🏀 κ.λπ., 13 εμφανίσεις μαζί με το `scripts/portal-home.mjs`), οι αντίστοιχες μεταφράσεις σε `src/en.mjs`, `es.mjs`, `sr.mjs`, `tr.mjs`
- Modify: `src/app.css` (κλάσεις `.band`, `.top`, `.brand`, `.nav`, `.search`)
- Test: `test/brand-shell.test.mjs`

**Interfaces:**
- Produces: κλάσεις `.faceplate` (μπάρα), `.led` (τελεία LED), `.switch` και `.switch.on` (διακόπτης ενότητας), που χρησιμοποιούνται και από το Task 5 στο favicon/λογότυπο.

- [ ] **Step 1:** Tests:
  - `nav links kept`: τα `href` του `<nav class="nav">` και του `<nav class="foot">` στο `src/shell.html` είναι ίδια με του `origin/main` (λίστα hard-coded στο test από το σημερινό αρχείο: fantasy, fantasy assistant, βαθμολογία, προγνωστικά, άρθρα, eurocup, ergaleia· footer: βαθμολογία, thermometro, fantasy, prognostika, tipsters, arthra, politiki-aporritou).
  - `switches`: τα links Fantasy και Προγνωστικά έχουν `class` που περιέχει `switch`.
  - `no emoji in chrome`: κανένας χαρακτήρας στο `\p{Extended_Pictographic}` μέσα σε `<nav>`/`<footer>` του `dist/index.html`, `dist/en/index.html`, `dist/es/index.html`, `dist/sr/index.html`, `dist/tr/index.html` (post-build) και στις κάρτες της αρχικής.
  - `brand text`: το λογότυπο γράφει `BasketballStats` (χωρίς `<i>` με accent χρώμα) και έχει στοιχείο `.led`.
- [ ] **Step 2:** Τρέξε. Αναμενόμενο: FAIL.
- [ ] **Step 3:** Υλοποίηση. Η μπάρα είναι πρόσοψη αλουμινίου (`--face`), με λεπτή εσωτερική γραμμή, χωρίς σκιές και χωρίς στρογγυλεμένες κάρτες (radius ≤ 4px). Το αναζητητικό πεδίο γίνεται μικρή «οθόνη». Ο διακόπτης `.switch.on` (η ενότητα της τρέχουσας σελίδας, από το υπάρχον `data-v`) ανάβει το LED. Το «☰» του «Όλα τα εργαλεία» γίνεται εικονίδιο SVG.
- [ ] **Step 4:** Tests PASS· build· SEO test PASS.
- [ ] **Step 5:** Commit «Rebrand: πρόσοψη, λογότυπο και μενού χωρίς emoji».

### Task 5: Εικονίδια (favicon, εφαρμογή)

**Files:**
- Modify: `src/favicon.svg`
- Create: `scripts/make-icons.mjs` (Playwright: SVG → `src/icon-192.png`, `src/icon-512.png`, `src/maskable-512.png`, `src/apple-touch-icon.png`, `src/favicon-48.png`)
- Test: `test/brand-icons.test.mjs`

**Interfaces:**
- Consumes: `BRAND`.

- [ ] **Step 1:** Test `icons`: το `favicon.svg` περιέχει `#D8DBDE` ή `#111111` και `#2BE36B`, και καμία legacy τιμή. Τα PNG έχουν τις σωστές διαστάσεις (ανάγνωση του IHDR). Το `maskable-512` έχει το σήμα μέσα στο 80% του κέντρου (ο builder το ελέγχει με το SVG viewBox).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Σχέδιο: μαύρη «οθόνη» σε πλαίσιο αλουμινίου, με το «BS» σε JetBrains Mono ή απλό σήμα και μία LED. Ο builder αποφασίζει τη μορφή μέσα σε αυτούς τους κανόνες. Τρέξε `node scripts/make-icons.mjs`.
- [ ] **Step 4:** PASS· build· τα εικονίδια υπάρχουν στο `dist/`.
- [ ] **Step 5:** Commit «Rebrand: favicon και εικονίδια εφαρμογής».

### Task 6: Κάρτες social (εικόνες και Stories)

**Files:**
- Create: `scripts/brand-card.mjs`
- Modify: `scripts/stat-card.mjs` (`statCardHtml`, `statStoryHtml`), `scripts/pick-cards.mjs` (`cardHtml`, `resultCardHtml`), `scripts/data-cards.mjs` (`card`, `vis`), `scripts/article-card.mjs` (`articleCardHtml`)
- Test: `test/brand-cards.test.mjs`

**Interfaces:**
- Consumes: `BRAND`, `fontFaceCss({embed:true})`.
- Produces (στο `scripts/brand-card.mjs`):
  - `cardHead() -> string`: `<style>` με fonts (embedded), μεταβλητές και βασικές κλάσεις `.face`, `.screen`, `.led`, `.mono`, `.vu` (μπάρες σερί/τιμών), `.teamtag`.
  - `teamTag(name: string, colour: string) -> string`: μικρή ετικέτα ομάδας με λωρίδα χρώματος. Είναι η **μόνη** χρήση χρώματος ομάδας.
  - `vuBars(values: number[], { on: (v, i) => boolean }) -> string`: μπάρες τύπου VU, οι «on» σε LED.

- [ ] **Step 1:** Tests για κάθε συνάρτηση κάρτας, με τα fixtures που υπάρχουν ή με ελάχιστα αντικείμενα:
  - `cards use brand`: το HTML περιέχει `JetBrains Mono` και `#2BE36B`, και καμία legacy τιμή.
  - `team colour is a tag only`: με χρώμα ομάδας `#007A3D` (πράσινο), το HTML το περιέχει **μόνο** μέσα στο `teamTag(...)` (μία εμφάνιση) και ποτέ σε `color:` ή `background:` μεγάλου στοιχείου.
  - `no network fonts`: κανένα `http` σε `@font-face`.
  - `card fits long names` (Playwright, 1080×1350 και 1080×1920): με παίκτη «ΣΑΝΤΙΑΓΚΟ ΓΙΟΥΣΤΕΒΑΚΗΣ-ΜΠΑΛΤΣΕΡΟΦΣΚΙ» και ομάδα «Crvena Zvezda Meridianbet Belgrade», κανένα στοιχείο κειμένου δεν έχει `scrollWidth > clientWidth` και κανένα δεν βγαίνει έξω από το `body`.
  - `pick cards keep disclaimer`: το `cardHtml` και το `resultCardHtml` περιέχουν ακόμα το `DISC`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Υλοποίηση, με το mockup (πρόταση 3) ως αναφορά: αλουμίνιο γύρω, μαύρη οθόνη με το μεγάλο νούμερο σε JetBrains Mono και LED, κάτω «κουμπιά». Η εκδοχή για τις Stories είναι απόφαση του builder. Το `vis()` του `data-cards.mjs` καταργείται ή περιορίζεται στο `teamTag`.
- [ ] **Step 4:** PASS. Χειροκίνητος έλεγχος: render ενός δείγματος κάθε κάρτας στο `social/preview-rebrand/` (δεν γίνεται commit), για τα screenshots του Task 9.
- [ ] **Step 5:** Commit «Rebrand: κάρτες social Hi-Fi».

### Task 7: Βίντεο (Reels, Shorts, TikTok)

**Files:**
- Modify: `scripts/shot-reel.mjs` (`shotReelHtml`), `scripts/round-videos.mjs` (`previewHtml`, `top5Html`, `raceHtml`, `teamHtml`), `scripts/data-posts.mjs`, `scripts/data-posts-gbl.mjs`, `scripts/tiktok-stop.mjs`
- Test: `test/brand-videos.test.mjs`

**Interfaces:**
- Consumes: `cardHead`, `teamTag`, `vuBars` από το Task 6.

- [ ] **Step 1:** Tests: για κάθε `*Html` το ίδιο σύνολο με το Task 6 (`cards use brand`, `team colour is a tag only`, `no network fonts`), και `card fits long names` στο 1080×1920 για `top5Html` και `raceHtml` (μεγαλύτερο όνομα παίκτη από το `data/cache.json`). Επιπλέον το `window.setT(t)` υπάρχει ακόμα και δεν πετά σφάλμα για `t ∈ {0, secs/2, secs}`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Υλοποίηση. Το shot chart (γήπεδο) σχεδιάζεται σε «οθόνη», με εύστοχα σε LED και άστοχα σε γκρι. Οι διάρκειες (`SHOT_REEL_SECS`, `TOP5_SECS`, `TEAM_SECS`, `previewSecs`, `raceSecs`) δεν αλλάζουν.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit «Rebrand: βίντεο Hi-Fi».

### Task 8: Ήχος

**Files:**
- Create: `scripts/soundtrack.mjs`
- Create: `social/audio/` (τα αρχεία ήχου) και `social/audio/LICENSES.md` (για κάθε αρχείο: πηγή, URL, άδεια, ημερομηνία λήψης)
- Modify: `scripts/daily-social.mjs` (η `beat(out, secs)` αντικαθίσταται από `soundtrack`), `scripts/tiktok-beat.mjs` και όποιο script το καλεί
- Test: `test/soundtrack.test.mjs`

**Interfaces:**
- Produces: `soundtrack(out: string, secs: number, { variant?: number, seed?: string }) -> Promise<void>`: γράφει AAC 160k διάρκειας `secs`. Ενώνει «σήμα γηπέδου» (≤ 3″), μετά τη βάση με τρίξιμο βινυλίου, με loop αν η βάση είναι μικρότερη, και fade in 0,3″/out 0,6″. Αν λείπουν τα αρχεία του `social/audio/`, πέφτει στο σημερινό `beat()` (μεταφέρεται εδώ ως `fallbackBeat`) και γράφει προειδοποίηση στο log.

- [ ] **Step 1:** Tests (με μικρά συνθετικά αρχεία-fixtures στο `test/fixtures/audio/`, ώστε να μην εξαρτώνται από τα πραγματικά):
  - `soundtrack duration`: για `secs ∈ {9, 12, 26}` και βάση 5″, το `ffprobe` δίνει διάρκεια `secs ± 0.1`.
  - `soundtrack fallback`: με κενό φάκελο ήχου, η συνάρτηση δεν πετά σφάλμα και βγάζει αρχείο σωστής διάρκειας.
  - `variant is stable`: ίδιο `seed` δίνει ίδια παραλλαγή.
  - `licenses`: κάθε αρχείο του `social/audio/` (εκτός `LICENSES.md`) έχει γραμμή στο `LICENSES.md` με άδεια `CC0` ή άδεια που επιτρέπει χρήση σε όλα τα δίκτυα χωρίς αναφορά.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Υλοποίηση του `soundtrack` και αντικατάσταση των κλήσεων.
- [ ] **Step 4: Προμήθεια ήχων (θέλει τον Νίκο).** Το shell δεν φτάνει στο Freesound ή στη YouTube Audio Library. Ο builder βρίσκει 1–3 βάσεις (ζεστό loop), τρίξιμο βινυλίου, κλικ βελόνας και ήχους γηπέδου, με τις άδειές τους. Ζητά από τον Νίκο είτε να τα κατεβάσει και να τα επισυνάψει, είτε έγκριση για λήψη από τον browser, με όνομα αρχείου, πηγή και μέγεθος για κάθε αρχείο. Αν ο Νίκος ηχογραφήσει δικούς του ήχους γηπέδου, μπαίνουν αυτοί. **Το merge δεν περιμένει τον ήχο:** χωρίς αρχεία δουλεύει το fallback.
- [ ] **Step 5:** PASS. Χειροκίνητα: ένα δείγμα `stat.mp4` και `shots.mp4` με τον νέο ήχο στο `social/preview-rebrand/`.
- [ ] **Step 6:** Commit «Rebrand: ήχος από αρχεία με άδεια, με fallback».

### Task 9: Οπτικός έλεγχος, PR, έγκριση

**Files:**
- Create: `scripts/rebrand-screens.mjs` (Playwright, κάνει screenshots στο `social/preview-rebrand/screens/`, χωρίς commit)

- [ ] **Step 1:** `npm run test:full`. Αναμενόμενο: όλα PASS, μαζί με το `test/rebrand-seo.test.mjs`.
- [ ] **Step 2:** Screenshots σε 400, 720 και 1280 px, φωτεινό και σκοτεινό, για: αρχική (el, en, tr), σελίδα παίκτη, σελίδα ομάδας, Fantasy (αρχηγοί, optimizer), προγνωστικά, /tileorasi/, ένα άρθρο, /nba/, /gbl/. Έλεγχος: καμία οριζόντια κύλιση (`scrollWidth ≤ innerWidth`) και καθόλου πορτοκαλί.
- [ ] **Step 3:** Μία σελίδα (artifact) με όλα τα screenshots, τις κάρτες και τα δύο βίντεο για τον Νίκο.
- [ ] **Step 4:** Push του `rebrand-hifi` και άνοιγμα PR προς `main` με τίτλο «Rebranding Hi-Fi: site και social», ακολουθώντας το PR template αν υπάρχει.
- [ ] **Step 5:** Merge **μόνο** μετά από «ναι» του Νίκου. Μετά το merge, έλεγχος ότι η πρώτη εκτέλεση του `daily-social.yml` ανέβασε κάρτα και Reel με τη νέα εμφάνιση.
