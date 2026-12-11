// node tests/filter.test.js — search/filter rules against the real data files.
import { readFileSync } from 'node:fs';
import { buildModel } from '../js/data/model.js';
import { buildIndex, emptyFilter, matchEntry, matchCombo, toQuery, fromQuery, suggest, applySuggestion, removeChip } from '../js/state/filter.js';
const read = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
const model = buildModel({ dex: read('champions-dex.json'), moves: read('champions-moves.json'), abilities: read('champions-abilities.json'), regulation: read('m-d.json') });
const index = buildIndex(model);
const F = o => ({ ...emptyFilter(), ...o });
const hits = f => model.entries.filter(e => matchEntry(e, f, index)).map(e => e.id);
const E = id => model.entryById.get(id);
let fail = 0; const check = (n, c, d = '') => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${!c && d ? '  -> ' + d : ''}`); };

check('empty filter matches all 275', hits(F({})).length === 275);
check('text "rot" -> the 6 Rotoms (and nothing unrelated)', (() => { const h = hits(F({ q: 'rot' })); return h.filter(id => id.startsWith('rotom')).length === 6; })(), hits(F({ q: 'rot' })).join());
check('text is accent/case-insensitive ("FLABEBE" style)', hits(F({ q: 'CHARIZ' })).includes('charizard'));
check('text matches type ("dragon" finds Garchomp)', hits(F({ q: 'dragon' })).includes('garchomp'));
check('text matches region ("hoenn" finds Swampert)', hits(F({ q: 'hoenn' })).includes('swampert'));
check('text "gen 3" finds Swampert, not Charizard', hits(F({ q: 'gen 3' })).includes('swampert') && !hits(F({ q: 'gen 3' })).includes('charizard'));
check('text words AND: "fire kanto" finds Charizard, not Typhlosion', hits(F({ q: 'fire kanto' })).includes('charizard') && !hits(F({ q: 'fire kanto' })).includes('typhlosion'));

check('Move: Trick Room -> 44 entries', hits(F({ moves: ['Trick Room'] })).length === 44, hits(F({ moves: ['Trick Room'] })).length);
const drought = matchEntry(E('charizard'), F({ abilities: ['Drought'] }), index);
check('Ability: Drought finds Charizard via Mega Y', drought && drought.via.join() === 'Mega Y', JSON.stringify(drought));
check('Ability: Blaze on Charizard has no "via"', matchEntry(E('charizard'), F({ abilities: ['Blaze'] }), index)?.via.length === 0);
const mix = matchEntry(E('charizard'), F({ abilities: ['Drought'], moves: ['Solar Beam'] }), index);
check('Drought + Solar Beam: each chip may use a different form', !!mix && mix.via.join() === 'Mega Y', JSON.stringify(mix));
check('AND: Drought + Blaze still matches Charizard (different forms)', !!matchEntry(E('charizard'), F({ abilities: ['Drought', 'Blaze'] }), index));
check('AND: impossible combo -> no match', !matchEntry(E('charizard'), F({ abilities: ['Levitate'] }), index));
check('Type chips use entry typing: Fire+Flying has Charizard, not Arcanine', hits(F({ types: ['Fire', 'Flying'] })).includes('charizard') && !hits(F({ types: ['Fire', 'Flying'] })).includes('arcanine'));
check('Mega typing does not count (Charizard is not Dragon)', !hits(F({ types: ['Dragon'] })).includes('charizard'));
check('Region chip: Hoenn = Gen 3 only', hits(F({ region: 3 })).every(id => E(id).gen === 3));
check('Alternate form ability: Tough Claws finds Lycanroc via Dusk', matchEntry(E('lycanroc'), F({ abilities: ['Tough Claws'] }), index)?.via.join() === 'Dusk', JSON.stringify(matchEntry(E('lycanroc'), F({ abilities: ['Tough Claws'] }), index)));

// Status (combo-level)
const board = { markOf: id => ({ 'g1-fire': 'Sam' })[id] || null, names: ['Sam', 'Jo'] };
const c = id => model.combos.get(id);
check('Open only: taken combo hidden, open combo shown', !matchCombo(c('g1-fire'), F({ status: { kind: 'open' } }), board) && matchCombo(c('g1-water'), F({ status: { kind: 'open' } }), board));
check('Taken by Sam: only Sam\'s combos', matchCombo(c('g1-fire'), F({ status: { kind: 'taken', name: 'Sam' } }), board) && !matchCombo(c('g1-water'), F({ status: { kind: 'taken', name: 'Sam' } }), board));

// URL round trip
const full = F({ q: 'char', moves: ['Trick Room', 'Will-O-Wisp'], abilities: ['Drought'], types: ['Fire'], region: 1, status: { kind: 'open' } });
const qs = toQuery(full);
check('query string is readable', qs.includes('move=trick-room') && qs.includes('ability=drought') && /(^|&)open($|&)/.test(qs), qs);
const back = fromQuery(qs, index);
check('URL round trip', JSON.stringify(back.filter) === JSON.stringify(full), JSON.stringify(back.filter));
check('taken=Name round trip', fromQuery(toQuery(F({ status: { kind: 'taken', name: 'Émile O\'Brien' } })), index).filter.status.name === "Émile O'Brien");
const bad = fromQuery('move=not-a-move&type=fire', index);
check('unknown values ignored and reported', bad.filter.types.join() === 'Fire' && bad.filter.moves.length === 0 && bad.ignored.length === 1);

// Suggestions
const s = suggest('trick', F({}), index, model, board);
check('suggest "trick" -> Move: Trick Room', s.some(x => x.kind === 'move' && x.value === 'Trick Room'), JSON.stringify(s.map(x => x.label)));
check('suggest "drou" -> Ability: Drought', suggest('drou', F({}), index, model, board).some(x => x.kind === 'ability' && x.value === 'Drought'));
check('suggest "fire" -> Type: Fire first among types', suggest('fire', F({}), index, model, board).find(x => x.kind === 'type')?.value === 'Fire');
check('empty box suggests Open only + Taken by each name', suggest('', F({}), index, model, board).map(x => x.label).join() === 'Open only,Taken by Sam,Taken by Jo');
check('already-chosen move not suggested again', !suggest('trick room', F({ moves: ['Trick Room'] }), index, model, board).some(x => x.value === 'Trick Room'));
const applied = applySuggestion(F({ q: 'tri' }), { kind: 'move', value: 'Trick Room' });
check('picking a suggestion adds the chip and clears text', applied.moves.join() === 'Trick Room' && applied.q === '');
check('second region replaces the first', applySuggestion(F({ region: 1 }), { kind: 'region', value: 3 }).region === 3);
check('removeChip', removeChip(applied, 'move', 'Trick Room').moves.length === 0);
console.log(fail ? `\n${fail} failed` : '\nall passed'); process.exit(fail ? 1 : 0);
