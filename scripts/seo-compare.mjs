// Γράφει το test/fixtures/seo-snapshot-pre-rebrand.json από τον κώδικα του origin/main με το data/ αυτού του φακέλου,
// ώστε το test/rebrand-seo.test.mjs να συγκρίνει μόνο αλλαγές που οφείλονται σε κώδικα.
// Χρήση: node scripts/seo-compare.mjs [ref=origin/main]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seoSnapshot } from './seo-snapshot.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ref = process.argv[2] || 'origin/main';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-main-'));
const sh = (cmd, args, cwd = ROOT) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
try {
  sh('git', ['worktree', 'add', '--detach', '-q', tmp, ref]);
  fs.rmSync(path.join(tmp, 'data'), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'data'), path.join(tmp, 'data'), { recursive: true });
  sh('node', ['build.mjs', '--offline'], tmp);
  const snap = seoSnapshot(path.join(tmp, 'dist'));
  fs.mkdirSync(path.join(ROOT, 'test', 'fixtures'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test', 'fixtures', 'seo-snapshot-pre-rebrand.json'), JSON.stringify(snap));
  console.log(`${Object.keys(snap).length} σελίδες από ${ref}`);
} finally {
  try { sh('git', ['worktree', 'remove', '--force', tmp]); } catch { fs.rmSync(tmp, { recursive: true, force: true }); }
}
