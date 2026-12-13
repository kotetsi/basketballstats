# BasketballStats PRO — συνδρομή στα picks του High Fidelity (Stripe)

Αποφάσεις του Νίκου (13/12/2026), που αντικαθιστούν το παλιό σχέδιο «Premium 9,90 € με Paddle για τα εργαλεία»:

- Η συνδρομή κλειδώνει **μόνο τα picks του High Fidelity** (pick + ανάλυση + ιδιωτικό κανάλι Telegram). Τα εργαλεία (Prop Analyzer, συγκρίσεις) μένουν δωρεάν.
- **9,90 €/μήνα**, ένα πακέτο, με ΦΠΑ (να το επιβεβαιώσει ο λογιστής).
- Πάροχος **Stripe**. Το Paddle δεν μπορεί να χρησιμοποιηθεί: οι όροι του απαγορεύουν «betting-related products» και την πώληση πρόσβασης σε κοινότητα.
- Τα picks ανοίγουν για όλους **στο τζάμπολ**. Πριν από αυτό οι μη συνδρομητές βλέπουν μόνο «🔒 νέο pick». Το ιστορικό μένει πλήρως δημόσιο.

## Δωρεάν και PRO picks (απόφαση 13/12)

Στόχος: 14 picks την εβδομάδα, 10 PRO και 4 δωρεάν. Στη φόρμα καταχώρισης υπάρχει κουτάκι «Δωρεάν pick»: το pick είναι ανοιχτό για όλους από την αρχή και πάει ολόκληρο και στο δημόσιο κανάλι. Τα δωρεάν να επιλέγονται εκ περιτροπής (π.χ. 1ο, 5ο, 9ο, 13ο της εβδομάδας), όχι τα καλύτερα ή τα χειρότερα.

Πριν ανοίξουν οι πληρωμές: δοκιμή 4–6 εβδομάδων με 14 picks/εβδομάδα, όλα δωρεάν, με τον παλιό τρόπο (κατευθείαν στο `tipsters/high-fidelity.md`). Η συνδρομή ανοίγει μόνο αν μετά από 60–80 νέα picks το ρεκόρ μείνει θετικό.

## Πώς δουλεύει

| Κομμάτι | Πού |
|---|---|
| Checkout, Customer Portal, webhook (Stripe-Signature) | `workers/account/billing.mjs` |
| Ιδιωτικά picks, ροή `/pro/feed`, invite Telegram, αφαίρεση στη λήξη | `workers/account/pro.mjs` (πίνακας `pro_picks` στη D1) |
| Σελίδα `/pro/` και όροι συνδρομής | `src/account/pro-page.mjs`, `src/account/pro.js` (χτίζονται μόνο με `premium.enabled: true`) |
| Άνοιγμα στο τζάμπολ → δημόσιο `tipsters/high-fidelity.md` + «🔓» στο δημόσιο κανάλι + rebuild | `scripts/pro-release.mjs`, `.github/workflows/pro-release.yml` (κάθε 15') |

Ροή ενός pick: ο admin (email στο `PRO_ADMIN_EMAILS`) το καταχωρεί στη σελίδα `/pro/`, στην ίδια μορφή με το `.md`. Ο worker:

1. Το αποθηκεύει στη D1 και όχι στο repo, που είναι δημόσιο.
2. Το στέλνει ολόκληρο στο ιδιωτικό κανάλι PRO.
3. Στέλνει «🔒 νέο pick» στο δημόσιο κανάλι.

Στο τζάμπολ το `/pro/feed` το δείχνει σε όλους. Μέσα σε περίπου 15 λεπτά το `pro-release` το γράφει στο `.md`, οπότε η βαθμολόγηση, το ιστορικό και οι κάρτες «Το είπαμε» δουλεύουν όπως πριν.

**Δεν άλλαξε:** όποιο pick γραφτεί κατευθείαν στο `.md` (παλιός τρόπος) παραμένει δημόσιο αμέσως. Τα auto-posts picks σε FB, IG και Discord πριν από τον αγώνα σταματούν για τα PRO picks, γιατί αυτά δεν υπάρχουν στο δημόσιο build πριν από το τζάμπολ.

Πρόσβαση: μόνο όσο το Stripe δίνει `active`. Μια ακύρωση στο τέλος περιόδου μένει `active` μέχρι να λήξει. Τα `past_due`/`unpaid` σταματούν την πρόσβαση αμέσως. Η αγορά απαιτεί ρητή συγκατάθεση για άμεση παροχή και παραίτηση από την υπαναχώρηση 14 ημερών (κουτάκι πριν από το checkout, `waiver_required` στον worker).

## Διακόπτες (site.config.json → premium)

- `enabled` (τώρα `false`): συνδρομή PRO. Όταν είναι κλειστή, δεν υπάρχει σελίδα `/pro/` ούτε αναφορά σε συνδρομή στο site.
- `tools` (λείπει = `false`): το παλιό κλείδωμα των εργαλείων. Μένει κλειστό.

## Ενεργοποίηση — με τη σειρά, όλα πρώτα σε test mode

1. **Stripe (Νίκος):** λογαριασμός για τη SPORT FANATICS Ι.Κ.Ε. Products → «BasketballStats PRO», recurring 9,90 € EUR/μήνα → `price_…`. Settings → Customer portal: ενεργό, με ακύρωση στο τέλος περιόδου.
2. **Webhook (Stripe → Developers → Webhooks):** `https://bs-account.ntsiblakos.workers.dev/billing/webhook`, events `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed` → `whsec_…`.
3. **Telegram:** ιδιωτικό κανάλι «BasketballStats PRO», με το @eubasketball_bot admin (δικαιώματα invite και ban). Το id του (`-100…`) μπαίνει στο `PRO_TELEGRAM_CHAT` στο `wrangler.toml`.
4. **Cloudflare → bs-account → Variables and Secrets:** `STRIPE_SECRET_KEY` (`sk_test_…`), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`, `PRO_RELEASE_TOKEN` (τυχαία μεγάλη συμβολοσειρά). Το ίδιο `PRO_RELEASE_TOKEN` μπαίνει και στο GitHub → Secrets → Actions.
5. Merge, deploy του worker (workflow «Λογαριασμοί (deploy)», που εφαρμόζει και τον πίνακα `pro_picks`), `premium.enabled: true`.
6. Δοκιμαστική αγορά με κάρτα δοκιμής `4242 4242 4242 4242`, δοκιμαστικό pick, έλεγχος ανοίγματος στο τζάμπολ και ακύρωσης. Μετά live κλειδιά.

## Ανοιχτά πριν από τα live κλειδιά

- **Παραστατικά/myDATA:** με Stripe η SPORT FANATICS εκδίδει απόδειξη για κάθε χρέωση. Να συμφωνηθεί με τον λογιστή (πάροχος ηλεκτρονικής τιμολόγησης, ΦΠΑ 24%, OSS για πελάτες εκτός Ελλάδας).
- **Φιλοξενία:** οι όροι του GitHub Pages δεν επιτρέπουν site που κάνει κυρίως πωλήσεις. Οι πληρωμές γίνονται στο Stripe και τα δεδομένα PRO στον worker, αλλά να εξεταστεί μεταφορά σε Cloudflare Pages (δωρεάν).
- Ενημέρωση της πολιτικής απορρήτου με την ενότητα συνδρομής και Stripe.
