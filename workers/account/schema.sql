-- Λογαριασμοί basketballstats.eu (Cloudflare D1). Τρέχει σε κάθε deploy: όλα είναι IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, provider TEXT NOT NULL, sub TEXT NOT NULL, name TEXT, email TEXT, created INTEGER NOT NULL, prefs TEXT NOT NULL DEFAULT '{}', UNIQUE (provider, sub));
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, exp INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
-- η κατάσταση του Fantasy Manager (fmt-v1): ομάδες, αρχηγός, credits
CREATE TABLE IF NOT EXISTS state (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS telegram (user_id TEXT PRIMARY KEY, chat_id TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tg_codes (code TEXT PRIMARY KEY, user_id TEXT NOT NULL, exp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_subs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
-- δημόσιες ειδοποιήσεις (χωρίς λογαριασμό): τι θέλει κάθε συνδρομή push. topics = {"p":1 picks, "t":"OLY" ομάδα, "i":1 τραυματίες ομάδας, "s":1 τελικό σκορ ομάδας}
CREATE TABLE IF NOT EXISTS pub_prefs (sub_id INTEGER PRIMARY KEY, lang TEXT NOT NULL, topics TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, sub_id INTEGER NOT NULL, text TEXT NOT NULL, url TEXT, created INTEGER NOT NULL);
-- τι έχει ήδη σταλεί (κλειδί ειδοποίησης ανά χρήστη): τίποτα δεν στέλνεται δύο φορές
CREATE TABLE IF NOT EXISTS sent (user_id TEXT NOT NULL, key TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (user_id, key));
CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- Paddle billing: only provider-confirmed subscription state grants Premium access.
CREATE TABLE IF NOT EXISTS premium_subscriptions (
  user_id TEXT PRIMARY KEY,
  customer_id TEXT UNIQUE,
  subscription_id TEXT UNIQUE,
  price_id TEXT NOT NULL,
  status TEXT NOT NULL,
  current_period_end TEXT,
  last_event_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS premium_billing_events (
  event_id TEXT PRIMARY KEY,
  processed_at INTEGER NOT NULL,
  claim TEXT NOT NULL
);

-- BasketballStats PRO: picks που μένουν ιδιωτικά μέχρι το τζάμπολ. Στο τζάμπολ ανοίγουν για όλους (/pro/feed)
-- και το workflow pro-release τα γράφει στο δημόσιο tipsters/<tipster>.md (released = πότε γράφτηκαν).
CREATE TABLE IF NOT EXISTS pro_picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipster TEXT NOT NULL,
  round INTEGER NOT NULL,
  game TEXT NOT NULL,
  selection TEXT NOT NULL,
  odds REAL,
  block TEXT NOT NULL,
  start INTEGER NOT NULL,
  created INTEGER NOT NULL,
  released INTEGER,
  free INTEGER NOT NULL DEFAULT 0,          -- 1 = δωρεάν pick: ανοιχτό για όλους από την αρχή (π.χ. 4 από τα 14 της εβδομάδας)
  UNIQUE (tipster, round, game, selection)
);
CREATE INDEX IF NOT EXISTS pro_picks_start ON pro_picks (start);
