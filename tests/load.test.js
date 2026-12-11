// Run with: node tests/load.test.js — checks URL fallback and error reporting with a fake fetch.
import { loadFile, DataLoadError } from '../js/data/load.js';
import { CONFIG } from '../js/config.js';
const res = (ok, body, status = 200) => ({ ok, status, json: async () => { if (body === 'BAD') throw 0; return body; } });
let pass = 0, fail = 0; const check = (n, c) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };

let calls = [];
let r = await loadFile('x', 'data/a.json', { fetchImpl: async u => { calls.push(u); return calls.length === 1 ? res(false, null, 404) : res(true, { a: 1 }); } });
check('falls back to jsDelivr when raw 404s', r.data.a === 1 && r.url.includes('jsdelivr'));

try { await loadFile('Pokédex', 'data/a.json', { fetchImpl: async () => res(true, 'BAD') }); check('bad JSON throws', false); }
catch (e) { check('bad JSON -> DataLoadError listing both URLs', e instanceof DataLoadError && e.attempts.length === 2 && /JSON/.test(e.attempts[0].reason)); }

const reg = await loadFile('r', CONFIG.files.regulation, { fetchImpl: async u => { calls = [u]; return res(true, {}); } });
check('regulation path uses regulationId', calls[0].endsWith('regulations/m-d.json'));
void reg;
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
