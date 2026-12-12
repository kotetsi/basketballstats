// Σελίδες PRO (χτίζονται μόνο με site.config.json premium.enabled = true): /pro/ και όροι συνδρομής.
// Ελληνικά και αγγλικά· οι υπόλοιπες γλώσσες παίρνουν το αγγλικό κείμενο.
const T = {
  el: {
    title: 'BasketballStats PRO · Τα picks του High Fidelity πριν το τζάμπολ',
    desc: 'Τα picks του High Fidelity με όλη την ανάλυση, πριν ξεκινήσει ο αγώνας, και ιδιωτικό κανάλι Telegram. 9,90 € τον μήνα, ακύρωση όποτε θέλεις.',
    h1: 'BasketballStats PRO',
    lede: 'Τα picks του High Fidelity, με όλη την ανάλυση, <b>πριν από το τζάμπολ</b>.',
    get: ['Κάθε pick μόλις μπει, στο site και σε ιδιωτικό κανάλι Telegram', 'Η πλήρης ανάλυση: γιατί, με ποια νούμερα, πού είναι το ρίσκο', 'Ακύρωση με ένα κλικ, όποτε θέλεις'],
    open: 'Δεν κρύβουμε τίποτα από το ιστορικό: κάθε pick ανοίγει για όλους στο τζάμπολ και βαθμολογείται δημόσια, κερδισμένο ή χαμένο.',
    record: 'Όλο το ιστορικό',
    price: '9,90 € / μήνα', vat: 'Με ΦΠΑ. Χωρίς δέσμευση.',
    picks: 'Picks', rg: '21+ · Παίζουμε υπεύθυνα. Τα picks είναι στατιστική ανάλυση και όχι εγγύηση κέρδους· κανένα σημείο δεν είναι σίγουρο. Μην ποντάρεις χρήματα που δεν μπορείς να χάσεις.',
    terms: 'Όροι συνδρομής',
  },
  en: {
    title: 'BasketballStats PRO · High Fidelity’s picks before tip-off',
    desc: 'High Fidelity’s picks with the full analysis before the game starts, plus a private Telegram channel. €9.90 a month, cancel anytime.',
    h1: 'BasketballStats PRO',
    lede: 'High Fidelity’s picks, with the full analysis, <b>before tip-off</b>.',
    get: ['Every pick as soon as it is posted, on the site and in a private Telegram channel', 'The full analysis: why, which numbers, where the risk is', 'Cancel in one click, anytime'],
    open: 'Nothing is hidden from the record: every pick opens to everyone at tip-off and is graded publicly, win or loss.',
    record: 'Full record',
    price: '€9.90 / month', vat: 'VAT included. No commitment.',
    picks: 'Picks', rg: '18+ · Gamble responsibly. Picks are statistical analysis, not a guarantee of profit; no bet is certain. Never stake money you cannot afford to lose.',
    terms: 'Subscription terms',
  },
};

export function proPage({ LG, esc, url, api }) {
  const t = T[LG] || T.en;
  const css = `<style>.pro .btn{background:#22c55e;color:#06210f;border:0;border-radius:10px;padding:.7em 1.2em;font-weight:700;font-size:1rem;cursor:pointer;text-decoration:none;display:inline-block}
.pro .proprice{font-size:1.15rem;margin:1em 0}.pro .proprice span{opacity:.75;font-size:.9rem}.pro .proget{list-style:none;padding:0}.pro .proget li{margin:.4em 0}
.pro .propick{border:1px solid rgba(127,127,127,.3);border-radius:12px;padding:.8em 1em;margin:.8em 0}.pro .propick h3{margin:.1em 0 .4em;font-size:1.05rem}
.pro .propick.locked{background:rgba(127,127,127,.08)}.pro .prosel{font-size:1.1rem}.pro .prowaiver{display:block;font-size:.9rem;margin:.8em 0;line-height:1.4}
.pro .pronote{border-left:4px solid #22c55e;padding:.4em .8em}.pro .proadmin{margin-top:1.5em}</style>`;
  const main = css + `<div class="pro">
<h1>${esc(t.h1)}</h1>
<p class="lede">${t.lede}</p>
<ul class="proget">${t.get.map(x => `<li>✅ ${esc(x)}</li>`).join('')}</ul>
<p>${esc(t.open)} <a href="${url('tipsters')}">${esc(t.record)} →</a></p>
<div class="proprice"><b>${esc(t.price)}</b> <span>${esc(t.vat)}</span></div>
<div id="pro-app" data-api="${esc(api)}" data-terms="${url('proterms')}"></div>
<h2>${esc(t.picks)}</h2>
<div id="pro-feed"><p class="sub">…</p></div>
<p class="sub">${esc(t.rg)} <a href="${url('proterms')}">${esc(t.terms)}</a></p>
</div>`;
  return { title: t.title, desc: t.desc, main };
}

export function proTermsPage({ LG, esc, owner, email, siteName }) {
  const el = LG === 'el';
  const title = el ? `Όροι συνδρομής PRO | ${siteName}` : `PRO subscription terms | ${siteName}`;
  const desc = el ? 'Όροι της συνδρομής BasketballStats PRO: τιμή, ανανέωση, ακύρωση, υπαναχώρηση, υπεύθυνο στοίχημα.' : 'Terms of the BasketballStats PRO subscription: price, renewal, cancellation, withdrawal, responsible gambling.';
  const main = el ? `<div class="legal"><h1>Όροι συνδρομής PRO</h1>
<p>Η συνδρομή BasketballStats PRO παρέχεται από την ${esc(owner)} (Ξανθίππου 7, 155 61 Χολαργός, ΔΟΥ ΚΕΦΟΔΕ Αττικής). Επικοινωνία: ${esc(email)}.</p>
<h2>Τι περιλαμβάνει</h2>
<p>Πρόσβαση στα picks του tipster «High Fidelity» και στην ανάλυσή τους πριν από την έναρξη του αγώνα, στο ${esc(siteName)} και σε ιδιωτικό κανάλι Telegram. Κάθε pick γίνεται δημόσιο στην έναρξη του αγώνα και βαθμολογείται δημόσια. Δεν δεσμευόμαστε για συγκεκριμένο αριθμό picks ανά εβδομάδα.</p>
<h2>Τιμή, ανανέωση, ακύρωση</h2>
<p>9,90 € τον μήνα, με ΦΠΑ. Η συνδρομή ανανεώνεται αυτόματα κάθε μήνα και χρεώνεται στην κάρτα σου μέσω της Stripe. Μπορείς να την ακυρώσεις όποτε θέλεις από τη «Διαχείριση συνδρομής»· η πρόσβαση συνεχίζεται μέχρι το τέλος της περιόδου που έχεις ήδη πληρώσει. Αν μια πληρωμή αποτύχει, η πρόσβαση σταματά μέχρι να ενημερώσεις την κάρτα.</p>
<h2>Δικαίωμα υπαναχώρησης</h2>
<p>Ως καταναλωτής έχεις κατά κανόνα δικαίωμα υπαναχώρησης 14 ημερών. Επειδή η συνδρομή είναι ψηφιακό περιεχόμενο που παρέχεται αμέσως, πριν από την πληρωμή σού ζητάμε να συμφωνήσεις ρητά να ξεκινήσει αμέσως η παροχή και να αναγνωρίσεις ότι έτσι χάνεις το δικαίωμα υπαναχώρησης για την πρώτη περίοδο. Για οποιοδήποτε πρόβλημα με χρέωση, γράψε μας στο ${esc(email)}.</p>
<h2>Υπεύθυνο στοίχημα</h2>
<p>Η συνδρομή απευθύνεται μόνο σε ενήλικες (21+ για τον στοιχηματισμό στην Ελλάδα). Τα picks είναι στατιστική ανάλυση και άποψη, όχι συμβουλή ή εγγύηση κέρδους. Δεν δεχόμαστε στοιχήματα και δεν συνεργαζόμαστε με κανέναν για τα picks. Αν το στοίχημα σού δημιουργεί πρόβλημα, ζήτησε βοήθεια (Κέντρο Πρόληψης ΚΕΘΕΑ ΑΛΦΑ, τηλ. 210 9237 300).</p>
<h2>Προσωπικά δεδομένα</h2>
<p>Για τη συνδρομή κρατάμε τον λογαριασμό σου (Google/Facebook) και την κατάσταση της συνδρομής. Τα στοιχεία πληρωμής τα επεξεργάζεται μόνο η Stripe· εμείς δεν βλέπουμε τον αριθμό της κάρτας. Περισσότερα στην πολιτική απορρήτου.</p></div>`
  : `<div class="legal"><h1>PRO subscription terms</h1>
<p>BasketballStats PRO is provided by ${esc(owner)} (Xanthippou 7, 155 61 Cholargos, Greece). Contact: ${esc(email)}.</p>
<h2>What is included</h2>
<p>Access to the picks of the tipster “High Fidelity” and their analysis before the game starts, on ${esc(siteName)} and in a private Telegram channel. Every pick becomes public at tip-off and is graded publicly. We do not commit to a set number of picks per week.</p>
<h2>Price, renewal, cancellation</h2>
<p>€9.90 per month, VAT included. The subscription renews automatically every month and is charged to your card via Stripe. You can cancel anytime from “Manage subscription”; access continues until the end of the period already paid. If a payment fails, access is paused until you update your card.</p>
<h2>Right of withdrawal</h2>
<p>As a consumer you normally have a 14-day right of withdrawal. Because the subscription is digital content supplied immediately, before payment we ask you to expressly agree that supply starts immediately and to acknowledge that you thereby lose the right of withdrawal for the first period. For any billing issue, write to ${esc(email)}.</p>
<h2>Responsible gambling</h2>
<p>The subscription is for adults only (and only where betting is legal for you). Picks are statistical analysis and opinion, not advice or a guarantee of profit. We do not accept bets. If gambling is a problem for you, seek help (e.g. begambleaware.org).</p>
<h2>Personal data</h2>
<p>For the subscription we keep your account (Google/Facebook) and your subscription status. Payment details are processed only by Stripe; we never see your card number. More in the privacy policy.</p></div>`;
  return { title, desc, main };
}
