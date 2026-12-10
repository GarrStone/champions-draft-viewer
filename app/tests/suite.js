// suite.js — model tests shared by run-node.js (terminal) and model.test.html (browser).
import { buildModel, comboId, slugify } from '../js/data/model.js';
import { CONFIG } from '../js/config.js';

export function runSuite(data) {
  const results = [];
  const t = (name, fn) => {
    try { const r = fn(); results.push({ name, ok: r === true || r === undefined, detail: r === true || r === undefined ? '' : String(r) }); }
    catch (e) { results.push({ name, ok: false, detail: e.message }); }
  };
  const eq = (a, b) => a === b || `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`;

  const m = buildModel(data);
  const E = id => m.entryById.get(id) || (() => { throw new Error(`no entry "${id}"`); })();
  const labels = id => E(id).forms.filter(f => f.kind !== 'mega').map(f => f.label);

  // Headline numbers (verified earlier with an independent Python script)
  t('254 species', () => eq(m.stats.species, 254));
  t('275 entries', () => eq(m.stats.entries, 275));
  t('148 of 162 combos non-empty', () => eq(`${m.stats.combosNonEmpty}/${m.stats.combosTotal}`, '148/162'));
  t('442 rows when everything is open', () => eq(m.stats.rows, 442));
  t('85 Mega forms', () => eq(m.stats.megaForms, 85));
  t('80 species have a Mega', () => eq(m.stats.speciesWithMega, 80));
  t('largest combo is 8 (Kanto Normal)', () => eq(m.combos.get('g1-normal').entryIds.length, 8) === true && eq(m.stats.largestCombo, 8));
  t('no warnings on sample data', () => m.warnings.length === 0 || m.warnings.join(' | '));

  // Placement rules
  t('Swampert in Gen 3 Water AND Gen 3 Ground', () =>
    m.combos.get('g3-water').entryIds.includes('swampert') && m.combos.get('g3-ground').entryIds.includes('swampert'));
  t('Raichu-Alola -> Gen 7 Electric + Psychic', () => eq(E('raichu-alola').gen, 7) === true && eq(E('raichu-alola').types.join('/'), 'Electric/Psychic'));
  t('Slowbro-Galar -> Gen 8', () => eq(E('slowbro-galar').gen, 8));
  t('Hisuian forms -> Gen 8', () => ['arcanine-hisui', 'typhlosion-hisui', 'samurott-hisui', 'zoroark-hisui', 'goodra-hisui', 'avalugg-hisui', 'decidueye-hisui']
    .every(id => E(id).gen === 8) || 'not all Gen 8');
  t('Tauros base Gen 1, 3 Paldean breeds Gen 9', () => E('tauros').gen === 1 &&
    ['tauros-paldea-aqua', 'tauros-paldea-blaze', 'tauros-paldea-combat'].every(id => E(id).gen === 9) || 'wrong gens');
  t('6 Rotom entries, all Gen 4', () => { const r = m.entries.filter(e => e.species === 'Rotom'); return eq(r.length + ':' + r.every(e => e.gen === 4), '6:true'); });
  t('Wash Rotom is Electric/Water', () => eq(E('rotom-wash').types.join('/'), 'Electric/Water'));
  t('Megas never placed in combos', () => [...m.combos.values()].every(c => c.entryIds.every(id => !m.entryById.get(id).name.startsWith('Mega '))) || 'a mega leaked');
  t('Mega Charizard X lives on Charizard', () => E('charizard').forms.some(f => f.name === 'Mega Charizard X' && f.types.includes('Dragon')) || 'missing');
  t('Hisuian Pokémon with Gen 8 dex numbers stay Gen 8 (Kleavor)', () => eq(E('kleavor').gen, 8));

  // Switcher forms & labels
  t('Castform: one row, 4 forms', () => eq(labels('castform').join(','), 'Normal,Rainy,Snowy,Sunny'));
  t('Castform only in Gen 3 Normal', () => eq(E('castform').types.join(), 'Normal'));
  t('Lycanroc labels', () => eq(labels('lycanroc').join(','), 'Midday,Dusk,Midnight'));
  t('Squawkabilly labels', () => eq(labels('squawkabilly').join(','), 'Green,Blue,White,Yellow'));
  t('Gourgeist has 4 sizes', () => eq(labels('gourgeist').length, 4));
  t('Toxtricity Low Key label', () => eq(labels('toxtricity').join(','), 'Amped,Low Key'));
  t('Meowstic: Male, Female + Mega', () => eq(E('meowstic').forms.map(f => f.label).join(','), 'Male,Mega Meowstic,Female'));
  t('Species with no alt forms keep plain name', () => eq(E('pikachu').forms[0].label, 'Pikachu'));
  t('Mega-only species keep plain base label', () => eq(E('venusaur').forms[0].label, 'Venusaur'));

  // Related forms
  t('Rotom-Wash related to 5 other Rotoms', () => eq(E('rotom-wash').related.length, 5));
  t('Tauros related to 3 breeds', () => eq(E('tauros').related.length, 3));
  t('Raichu <-> Raichu-Alola', () => E('raichu').related.includes('raichu-alola') && E('raichu-alola').related.includes('raichu') || 'not linked');

  // Moves
  t('Form-specific moves used when present', () =>
    E('raichu-alola').forms[0].moves.some(x => x.name === 'Psychic') && !E('raichu').forms[0].moves.some(x => x.name === 'Psychic') || 'wrong move list');
  t('Moves resolve to type/power', () => { const fb = E('charizard').forms[0].moves.find(x => x.name === 'Fire Blast'); return eq(`${fb.type} ${fb.power} ${fb.accuracy}`, 'Fire 110 85'); });

  // IDs / URLs
  t('URL-safe ids', () => eq([slugify("Farfetch'd"), slugify('Mr. Mime'), slugify('Kommo-o')].join(' '), 'farfetchd mr-mime kommo-o'));
  t('All ids unique', () => eq(new Set(m.entries.map(e => e.id)).size, m.entries.length));
  t('comboId format', () => eq(comboId(3, 'Water'), 'g3-water'));

  // Legality filter (synthetic regulations)
  t('Legality: only listed species kept', () => {
    const r = buildModel({ ...data, regulation: { legalPokemon: [{ name: 'Rotom' }, { name: 'Pikachu' }] } });
    return eq(r.stats.entries, 7);
  });
  t('Legality: banned Mega removed, base kept', () => {
    const r = buildModel({ ...data, regulation: { legalPokemon: [], bannedPokemon: [{ name: 'Mega Charizard Y' }] } });
    const c = r.entryById.get('charizard');
    return eq(c.forms.map(f => f.name).join(','), 'Charizard,Mega Charizard X');
  });
  t('Legality: unknown name in regulation -> warning', () => {
    const r = buildModel({ ...data, regulation: { legalPokemon: [{ name: 'Missingno' }, { name: 'Pikachu' }] } });
    return r.warnings.some(w => w.includes('Missingno')) || 'no warning';
  });
  t('Bad shape -> clear error', () => {
    try { buildModel({ ...data, dex: { wrong: {} } }); return 'no error thrown'; }
    catch (e) { return e.name === 'DataShapeError' || e.message; }
  });

  return { model: m, results };
}
void CONFIG;
