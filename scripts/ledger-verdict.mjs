// Μοντέλο νικητή (ledger) απέναντι στην τελική απόδοση χωρίς γκανιότα. Μόνο ανάγνωση, δεν γράφει τίποτα.
//   node scripts/ledger-verdict.mjs            όλα τα books με τιμή κλεισίματος
//   node scripts/ledger-verdict.mjs superbet.gr   μόνο ένα book
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLedger, ledgerReport, closeVerdict } from '../src/odds/ledger.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), book = process.argv[2] || null;
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const cache = JSON.parse(rd('data/cache.json')), games = cache.games || cache.league?.games;
if (!Array.isArray(games)) throw new Error('data/cache.json: δεν βρέθηκε λίστα αγώνων');
const hist = parseLedger(rd('data/odds/history.jsonl')).filter(h => !book || h.book === book);
const R = ledgerReport(parseLedger(rd('data/ledger/predictions.jsonl')), { hist }, null, games);
console.log(JSON.stringify({ book: book || 'όλα', settled: R.n, ...closeVerdict(R.rows) }, null, 1));
