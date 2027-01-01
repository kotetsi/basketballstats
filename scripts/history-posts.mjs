// 5 εγκεκριμένα posts με ιστορικά στατιστικά EuroLeague: ένα τη μέρα, με τη σειρά του social/history/posts.json.
//   node scripts/history-posts.mjs due    due=true/false: είναι ώρα (μετά τις 19:00 Ελλάδας) και υπάρχει post για σήμερα;
//   node scripts/history-posts.mjs lock   γράφει τη σημερινή προσπάθεια στο attempts.json ΠΡΙΝ από την ανάρτηση: το πολύ μία προσπάθεια τη μέρα
//   node scripts/history-posts.mjs next   γράφει το επόμενο στο social/history/plan.json (κενό αν βγήκε ήδη ένα σήμερα, τελείωσαν ή πέρασε το until)
//   node scripts/daily-social.mjs post    με SOCIAL_PLAN=social/history/plan.json κάνει την ανάρτηση
//   node scripts/history-posts.mjs mark   το σημειώνει στο social/history/posted.json όταν βγήκε σε ΟΛΑ τα δίκτυά του
// Το δικό του posted.json χρειάζεται γιατί το data/daily-social.json κρατά μόνο τα τελευταία 600 κλειδιά.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FROM_HOUR = 19;   // ώρα Ελλάδας
export function nextItem(list, done, today, attempts = {}) {
  if (today > list.until || Object.values(done).includes(today) || attempts.last === today) return null;
  return list.items.find(i => !done[i.key]) || null;
}
export const athensHour = (d = new Date()) => +d.toLocaleString('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', hourCycle: 'h23' });
export const isDue = (list, done, today, attempts, hour) => hour >= FROM_HOUR && !!nextItem(list, done, today, attempts);
export const complete = (item, postedKeys) => item.nets.every(n => postedKeys.includes(`${item.key}:${n}`));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), D = path.join(ROOT, 'social', 'history');
  const J = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d), W = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 1));
  const today = process.env.HP_TODAY || new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' });
  const done = J(path.join(D, 'posted.json'), {}), PLAN = path.join(D, 'plan.json'), ATT = path.join(D, 'attempts.json'), att = J(ATT, {});
  if (process.argv[2] === 'due') {
    console.log(`due=${isDue(J(path.join(D, 'posts.json')), done, today, att, process.env.HP_HOUR ? +process.env.HP_HOUR : athensHour())}`);
  } else if (process.argv[2] === 'lock') {
    W(ATT, { last: today, key: J(PLAN, { items: [] }).items[0]?.key });
  } else if (process.argv[2] === 'next') {
    const it = nextItem(J(path.join(D, 'posts.json')), done, today, att);
    W(PLAN, { date: today, items: it ? [it] : [] });
    console.log(it ? `Επόμενο: ${it.key}` : 'Τίποτα για σήμερα.');
  } else if (process.argv[2] === 'mark') {
    const posted = J(path.join(ROOT, 'data', 'daily-social.json'), { posted: [] }).posted;
    for (const it of J(PLAN, { items: [] }).items) if (complete(it, posted)) { done[it.key] = today; W(path.join(D, 'posted.json'), done); console.log(`Ολοκληρώθηκε: ${it.key}`); }
  } else { console.error('Χρήση: due | next | lock | mark'); process.exit(1); }
}
