// Run from the project folder:  node tests/run-node.js
import { readFileSync } from 'node:fs';
import { runSuite } from './suite.js';
const read = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
const { model, results } = runSuite({ dex: read('champions-dex.json'), moves: read('champions-moves.json'),
  abilities: read('champions-abilities.json'), regulation: read('m-d.json') });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  -> ' + r.detail : ''}`);
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
if (model.warnings.length) console.log('warnings:', model.warnings);
process.exit(failed ? 1 : 0);
