# Λογαριασμοί χρηστών (σύνδεση με Google/Facebook, ομάδα Fantasy, ειδοποιήσεις)

Ο χρήστης συνδέεται με Google ή Facebook. Η ομάδα του στο Fantasy (ό,τι κρατά ο Fantasy Manager στον browser) αποθηκεύεται στον
λογαριασμό του. Τον ειδοποιούμε για τραυματίες ή αμφίβολους, για τον αρχηγό, για μία πρόταση αλλαγής την εβδομάδα και πριν κλείσει
ο γύρος. Οι ειδοποιήσεις φτάνουν μέσω Telegram (από το @eubasketball_bot) και ως ειδοποίηση browser.
**Δεν συνδεόμαστε με τον λογαριασμό του χρήστη στο EuroLeague Fantasy**: μόνο προτείνουμε· την αλλαγή την κάνει ο ίδιος στο επίσημο παιχνίδι.

| Κομμάτι | Πού | Κόστος |
|---|---|---|
| Σύνδεση, αποθήκευση, Telegram webhook | `workers/account` (Cloudflare Worker + D1) | δωρεάν πλάνο |
| Υπολογισμός και αποστολή ειδοποιήσεων | `scripts/account-alerts.mjs` (GitHub Actions, κάθε 30') | δωρεάν |
| Κουμπί «Σύνδεση» και συγχρονισμός | `src/account/account.js` | — |
| Λογική ειδοποιήσεων | `src/account/alerts.mjs` (ίδια με τον Fantasy Manager) | — |

Μέχρι να γίνει το βήμα 1, όλα μένουν ανενεργά και το site δουλεύει όπως πριν.

## Ενεργοποίηση (μία φορά)
1. **Cloudflare** (δωρεάν): λογαριασμός → Workers & Pages (ενεργοποίηση του `workers.dev`) → API token με το πρότυπο
   «Edit Cloudflare Workers» + δικαίωμα **D1: Edit**. Στο GitHub → Settings → Secrets → Actions:
   `CLOUDFLARE_API_TOKEN` και `CLOUDFLARE_ACCOUNT_ID`. Μετά: Actions → «Λογαριασμοί (deploy)» → Run workflow.
   Το workflow φτιάχνει τη βάση, κάνει deploy και γράφει τη διεύθυνση στο `site.config.json` → εμφανίζεται το κουμπί «Σύνδεση».
2. **Google**: Google Cloud Console → νέο project → OAuth consent screen (External, όνομα BasketballStats, privacy
   `https://basketballstats.eu/politiki-aporritou/`) → Credentials → OAuth client ID → Web application → Authorized JavaScript origins:
   `https://basketballstats.eu`. Το Client ID (δεν είναι μυστικό) μπαίνει στο `site.config.json` → `account.googleClientId`.
3. **Facebook** (προαιρετικό): στην εφαρμογή «BasketballStats Poster» → προσθήκη Facebook Login for Business/Login,
   App domains `basketballstats.eu`, Privacy URL και Data deletion URL `https://basketballstats.eu/politiki-aporritou/#delete-data`,
   εφαρμογή σε Live. Το App Secret → secret `META_APP_SECRET` στο GitHub, και ξανά Run του «Λογαριασμοί (deploy)».

Το `TELEGRAM_BOT_TOKEN` υπάρχει ήδη και περνά αυτόματα στον worker. Το bot παίρνει webhook (για το `/start`)·
οι αναρτήσεις στο κανάλι συνεχίζουν κανονικά.

## Ασφάλεια και απόρρητο
- Το ID token της Google ελέγχεται με τα δημόσια κλειδιά της (υπογραφή, αποδέκτης, λήξη). Του Facebook με `debug_token` για τη δική μας εφαρμογή.
- Συνεδρία: τυχαίο token στον browser· στη βάση μόνο το SHA-256 του, λήξη 180 ημέρες.
- CORS μόνο για το basketballstats.eu. Όριο 64 KB στην αποθηκευμένη κατάσταση. Οι ρυθμίσεις δέχονται μόνο γνωστά πεδία.
- Web Push χωρίς περιεχόμενο (VAPID): το service worker φέρνει το κείμενο από τον worker. Τα κλειδιά VAPID δημιουργούνται και μένουν στη D1.
- «Διαγραφή λογαριασμού» σβήνει αμέσως όλα τα δεδομένα. Στο Telegram, `/stop` σταματά τα μηνύματα.

## BasketballStats PRO (Stripe)

Συνδρομή στα picks του High Fidelity: βλ. `docs/premium-billing-plan.md`. Routes:

- `POST /billing/checkout` (συνεδρία + `{ waiver: true, lang }`) → Stripe Checkout σε λειτουργία subscription για τη σταθερή τιμή `STRIPE_PRICE_ID`.
- `POST /billing/portal` → Stripe Customer Portal για τον πελάτη του συνδεδεμένου χρήστη.
- `POST /billing/webhook` → έλεγχος `Stripe-Signature` (HMAC-SHA256, ανοχή 5'), idempotent ενημέρωση της D1 και αφαίρεση από το κανάλι PRO όταν η συνδρομή πάψει να είναι active.
- `GET /pro/feed` (δημόσιο, προαιρετική συνεδρία) · `POST /pro/picks`, `DELETE /pro/picks/:id` (admin) · `POST /pro/telegram` (συνδρομητής).
- `POST /pro/channel` (admin): επιλογή του καναλιού PRO από όσα το bot είναι admin (το `my_chat_member` του webhook του Telegram τα καταγράφει).
- `GET /pro/release/due`, `POST /pro/release/done` (Bearer OIDC token του GitHub Actions, μόνο από το `pro-release.yml` του `main`).

Secrets μόνο στο Cloudflare: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Το `STRIPE_PRICE_ID` είναι απλή ρύθμιση στο `wrangler.toml`.

### Προστασία δεδομένων Premium (υπό υλοποίηση)

Το Prop Analyzer και οι συγκρίσεις ζητούν τα datasets μέσω `GET /premium/data/{key}`. Ο Worker απαιτεί υπάρχουσα συνεδρία και ενεργό entitlement στο D1 πριν διαβάσει το ιδιωτικό R2 binding `PREMIUM_DATA`. Επιτρεπόμενα keys:

- `props/data.json`
- `compare/players/metrics.json`
- `compare/players/similar/{playerId}.json`
- `compare/teams/metrics.json`

Το build τα γράφει στο αγνοημένο `.premium-data/`, έξω από το δημόσιο `dist`. Δεν έχει δημιουργηθεί ακόμη R2 bucket, δεν έχουν ανέβει αντικείμενα και δεν υπάρχει ενεργός συγχρονισμός. Χωρίς αυτά, ο Worker αποτυγχάνει κλειστά και τα Premium εργαλεία δεν φορτώνουν δεδομένα.

Το αρχικό αίτημα για προσθήκη sync στο nightly Pages/deployment workflow απορρίφθηκε από την αυτόματη αναθεώρηση, επειδή θα πρόσθετε credentials και `aws s3 sync --delete`. Με ξεχωριστή έγκριση του ιδιοκτήτη προστέθηκε διαφορετικό workflow, `.github/workflows/premium-data-sync.yml`: έχει μόνο `contents: read`, ξαναχτίζει τα δεδομένα από το `main`, ελέγχει ότι δεν μπήκαν στο `dist` και κάνει μόνο `aws s3 cp` ανά JSON αρχείο — χωρίς download artifacts, διαγραφές, αλλαγές Pages ή Worker deployment.

Πριν το ενεργοποιήσεις, δημιούργησε το bucket `bs-premium-data` με **Public Access απενεργοποιημένο** και ρύθμισε GitHub Actions:
- Repository Variables: `CLOUDFLARE_ACCOUNT_ID`, `PREMIUM_R2_BUCKET=bs-premium-data`.
- Repository Secrets: `PREMIUM_R2_ACCESS_KEY_ID`, `PREMIUM_R2_SECRET_ACCESS_KEY` από R2 token scoped μόνο στο συγκεκριμένο bucket. Σημείωση: το Cloudflare permission `Object Read & Write` περιλαμβάνει read/write/list· δεν υπάρχει ξεχωριστό Object Write-only permission στα επίσημα R2 token docs. Ο κώδικας του workflow κάνει μόνο uploads με `aws s3 cp`, χωρίς read/list/delete calls ή Worker deployment. Μην χρησιμοποιήσεις Paddle secrets ή Worker deploy token. Δες [Cloudflare R2 token permissions](https://developers.cloudflare.com/r2/api/tokens/).

Το workflow τρέχει μετά από επιτυχημένη ενημέρωση του site στο `main` ή χειροκίνητα. Μέχρι να προστεθούν οι μεταβλητές/secrets και να γεμίσει το bucket, το Premium data endpoint παραμένει κλειστό.

## Tests
`node --test test/account.test.mjs test/account-worker.test.mjs test/billing.test.mjs test/premium-gate.test.mjs test/pro-picks.test.mjs` (D1 σε node:sqlite, ψεύτικοι Google/Telegram, χωρίς δίκτυο).
