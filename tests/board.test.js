// node tests/board.test.js — board rules and share-link round trips.
import { createBoard, cleanName, MAX_NAMES } from '../js/state/board.js';
import { encodeBoard, decodeBoard } from '../js/state/share.js';
import { CONFIG } from '../js/config.js';
const order = [];
for (let g = 1; g <= 9; g++) for (const t of CONFIG.types) order.push(`g${g}-${t.toLowerCase()}`);
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
let fail = 0; const check = (n, c) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); };

const store = mem();
const b = createBoard(new Set(order), store);
check('starts empty', b.names.length === 0);
b.addName('  Garrett  '); b.addName('Sam'); b.addName('garrett');
check('names trimmed, case-insensitive duplicates ignored', b.names.join() === 'Garrett,Sam');
check('empty name rejected', !!cleanName('   ').error);
check('long name rejected', !!cleanName('x'.repeat(25)).error);
b.setMark('g3-water', 'Garrett'); b.setMark('g3-ground', 'Sam'); b.setMark('g1-fire', 'Nobody');
check('marks set; unknown name ignored', b.markOf('g3-water') === 'Garrett' && b.markOf('g3-ground') === 'Sam' && !b.markOf('g1-fire'));
b.setMark('g3-water', 'Sam');
check('re-marking moves the combo to the new name', b.markOf('g3-water') === 'Sam');
b.setMark('g3-water', null);
check('mark as open', !b.markOf('g3-water'));
check('persists to storage', createBoard(new Set(order), store).markOf('g3-ground') === 'Sam');
b.removeName('Sam');
check('removing a name frees its combos', !b.markOf('g3-ground') && b.names.join() === 'Garrett');

// Share links
const board = { names: ['Garrett', 'Émile O\'Brien', 'a.b_c~d', '名前'], marks: { 'g1-normal': 'Garrett', 'g9-fairy': '名前', 'g4-electric': 'a.b_c~d', 'g5-dark': "Émile O'Brien" } };
const enc = encodeBoard(board, order);
check('encoded link is URL-safe', /^[A-Za-z0-9%._~-]+$/.test(enc));
const dec = decodeBoard(enc, order);
check('round trip keeps names exactly', JSON.stringify(dec.board.names) === JSON.stringify(board.names));
check('round trip keeps marks exactly', JSON.stringify(Object.entries(dec.board.marks).sort()) === JSON.stringify(Object.entries(board.marks).sort()));
check('empty board round trip', JSON.stringify(decodeBoard(encodeBoard({ names: [], marks: {} }, order), order).board) === '{"names":[],"marks":{}}');
const full = { names: Array.from({ length: MAX_NAMES }, (_, i) => `P${i}`), marks: Object.fromEntries(order.map((c, i) => [c, `P${i % MAX_NAMES}`])) };
const fe = encodeBoard(full, order);
check(`full board (${MAX_NAMES} names, 162 marks) round trips; ${fe.length} chars`, JSON.stringify(Object.entries(decodeBoard(fe, order).board.marks).sort()) === JSON.stringify(Object.entries(full.marks).sort()));
check('typical board link is short', encodeBoard({ names: ['Garrett', 'Sam', 'Jo'], marks: Object.fromEntries(order.slice(0, 12).map((c, i) => [c, ['Garrett', 'Sam', 'Jo'][i % 3]])) }, order).length < 60);
check('garbled link -> error', !!decodeBoard('1_abc', order).error && !!decodeBoard('1_a_zz', order).error && !!decodeBoard('1_a_zz0', order).error);
check('wrong version -> error', /version/.test(decodeBoard('9__', order).error));
check('replace() drops marks for missing names', (() => { b.replace({ names: ['A'], marks: { 'g1-fire': 'A', 'g1-water': 'B', 'bogus': 'A' } }); return JSON.stringify(b.marks) === '{"g1-fire":"A"}'; })());
console.log(fail ? `\n${fail} failed` : '\nall passed'); process.exit(fail ? 1 : 0);
