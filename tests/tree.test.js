// node tests/tree.test.js  — checks the Browse grouping for both orders.
import { readFileSync } from 'node:fs';
import { buildModel } from '../js/data/model.js';
import { buildGroups } from '../js/ui/tree.js';
const read = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
const m = buildModel({ dex: read('champions-dex.json'), moves: read('champions-moves.json'), abilities: read('champions-abilities.json'), regulation: read('m-d.json') });
let fail = 0; const check = (n, c) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };
for (const order of ['region', 'type']) {
  const g = buildGroups(m, order);
  const combos = g.flatMap(x => x.combos);
  check(`${order}: ${order === 'region' ? 9 : 18} groups`, g.length === (order === 'region' ? 9 : 18));
  check(`${order}: every combo appears exactly once (162)`, new Set(combos.map(c => c.id)).size === 162 && combos.length === 162);
  check(`${order}: rows match model (${m.stats.rows})`, combos.reduce((n, c) => n + c.entryIds.length, 0) === m.stats.rows);
}
console.log(fail ? `\n${fail} failed` : '\nall passed'); process.exit(fail ? 1 : 0);
