// Summarise artifacts/results.jsonl: one line per check, per profile.
import fs from 'node:fs';
const file = 'artifacts/results.jsonl';
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const byCheck = new Map();
for (const r of rows) { const k = `${r.test} | ${r.check}`; if (!byCheck.has(k)) byCheck.set(k, {}); byCheck.get(k)[r.project] = r; }
for (const [k, v] of byCheck) {
  const cells = Object.entries(v).map(([p, r]) => `${p}:${r.pass === true ? 'PASS' : r.pass === false ? 'FAIL' : 'info'}`);
  console.log(k + '\n    ' + cells.join('  '));
}
const fails = rows.filter((r) => r.pass === false);
console.log(`\nTOTAL rows=${rows.length} fail=${fails.length}`);
if (process.argv.includes('--detail')) for (const r of fails) console.log(`FAIL [${r.project}] ${r.test} :: ${r.check} :: ${String(r.detail).slice(0, 600)}`);
