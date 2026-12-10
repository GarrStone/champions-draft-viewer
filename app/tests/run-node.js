// Run with:  node tests/run-node.js   (from the project folder)
import { readFileSync } from 'node:fs';
import { runSuite } from './suite.js';
const read = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
const { model, results } = runSuite({ dex: read('champions-dex.json'), moves: read('champions-moves.json'), regulation: read('m-d.json') });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  -> ' + r.detail : ''}`);
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`, model.stats);
process.exit(failed ? 1 : 0);
