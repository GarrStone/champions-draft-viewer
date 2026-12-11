// suite.js — model tests shared by run-node.js (terminal) and model.test.html (browser).
import { buildModel, comboId, slugify, fixText } from '../js/data/model.js';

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
  const form = (id, name) => E(id).forms.find(f => f.name === name) || (() => { throw new Error(`no form ${name}`); })();

  // Headline numbers
  t('254 species', () => eq(m.stats.species, 254));
  t('275 entries', () => eq(m.stats.entries, 275));
  t('148 of 162 combos non-empty', () => eq(`${m.stats.combosNonEmpty}/${m.stats.combosTotal}`, '148/162'));
  t('442 rows when everything is open', () => eq(m.stats.rows, 442));
  t('85 Mega forms', () => eq(m.stats.megaForms, 85));
  t('80 species have a Mega', () => eq(m.stats.speciesWithMega, 80));
  t('largest combo is 8 (Kanto Normal)', () => eq(m.combos.get('g1-normal').entryIds.length, 8));
  t('no warnings on real data', () => m.warnings.length === 0 || m.warnings.slice(0, 5).join(' | '));

  // Placement rules
  t('Swampert in Gen 3 Water AND Gen 3 Ground', () =>
    m.combos.get('g3-water').entryIds.includes('swampert') && m.combos.get('g3-ground').entryIds.includes('swampert'));
  t('Raichu-Alola -> Gen 7 Electric/Psychic', () => eq(`${E('raichu-alola').gen} ${E('raichu-alola').types.join('/')}`, '7 Electric/Psychic'));
  t('Hisuian forms -> Gen 8', () => ['arcanine-hisui', 'typhlosion-hisui', 'samurott-hisui', 'zoroark-hisui', 'goodra-hisui', 'avalugg-hisui', 'decidueye-hisui']
    .every(id => E(id).gen === 8) || 'not all Gen 8');
  t('Tauros Gen 1, Paldean breeds Gen 9', () => (E('tauros').gen === 1 &&
    ['tauros-paldea-aqua', 'tauros-paldea-blaze', 'tauros-paldea-combat'].every(id => E(id).gen === 9)) || 'wrong gens');
  t('6 Rotom entries, all Gen 4', () => { const r = m.entries.filter(e => e.species === 'Rotom'); return eq(r.length + ':' + r.every(e => e.gen === 4), '6:true'); });
  t('Megas never placed in combos', () => [...m.combos.values()].every(c => c.entryIds.every(id => !m.entryById.get(id).name.startsWith('Mega '))) || 'a mega leaked');
  t('Kleavor (Hisuian, dex 900) is Gen 8', () => eq(E('kleavor').gen, 8));

  // Switcher forms & labels
  t('Castform: one row, 4 forms', () => eq(labels('castform').join(','), 'Normal,Rainy,Snowy,Sunny'));
  t('Lycanroc labels', () => eq(labels('lycanroc').join(','), 'Midday,Dusk,Midnight'));
  t('Squawkabilly labels', () => eq(labels('squawkabilly').join(','), 'Green,Blue,White,Yellow'));
  t('Toxtricity Low Key label', () => eq(labels('toxtricity').join(','), 'Amped,Low Key'));
  t('Meowstic order: forms then Megas', () => eq(E('meowstic').forms.map(f => f.label).join(','), 'Male,Female,Mega'));
  t('Charizard Mega labels', () => eq(E('charizard').forms.map(f => f.label).join(','), 'Charizard,Mega X,Mega Y'));
  t('Species with no alt forms keep plain name', () => eq(E('pikachu').forms[0].label, 'Pikachu'));

  // Related forms
  t('Rotom-Wash related to 5 other Rotoms', () => eq(E('rotom-wash').related.length, 5));
  t('Raichu <-> Raichu-Alola', () => (E('raichu').related.includes('raichu-alola') && E('raichu-alola').related.includes('raichu')) || 'not linked');

  // Moves & abilities
  t('Form-specific moves used when present', () =>
    (E('raichu-alola').forms[0].moves.some(x => x.name === 'Psychic') && !E('raichu').forms[0].moves.some(x => x.name === 'Psychic')) || 'wrong move list');
  t('Moves resolve to type/power', () => { const fb = E('charizard').forms[0].moves.find(x => x.name === 'Fire Blast'); return eq(`${fb.type} ${fb.power} ${fb.accuracy}`, 'Fire 110 85'); });
  t('Abilities have descriptions', () => { const a = E('charizard').forms[0].abilities[0]; return eq(`${a.name}:${a.effect.length > 10}`, 'Blaze:true'); });
  t('Greninja "Protean (Standard)" -> Protean + note', () => { const a = E('greninja').forms[0].abilities[1]; return eq(`${a.name}|${a.note}|${a.effect.length > 10}`, 'Protean|Standard|true'); });
  t('New Champions ability flagged', () => eq(form('feraligatr', 'Mega Feraligatr').abilities[0].isNew, true));
  t('Mojibake repaired (Triple Axel)', () => { const d = E('froslass').forms[0].moves.find(x => x.name === 'Triple Axel').description; return !/[Ãâ]/.test(d) || d; });
  t('fixText leaves clean text alone', () => eq(fixText('Pokémon — fine'), 'Pokémon — fine'));

  // Sprite keys
  t('Base form sprite key = dex number', () => eq(E('swampert').forms[0].spriteKey, 260));
  t('Raichu-Alola sprite key 10100', () => eq(E('raichu-alola').spriteKey, 10100));
  t('Mega Charizard X sprite key 10034', () => eq(form('charizard', 'Mega Charizard X').spriteKey, 10034));
  t('New Mega (Mega Raichu X) has a sprite key', () => eq(form('raichu', 'Mega Raichu X').spriteKey, 10304));
  t('Maushold base uses Family of Three id', () => eq(E('maushold').forms[0].spriteKey, 10257));
  t('Rotom-Wash sprite key 10009', () => eq(E('rotom-wash').spriteKey, 10009));
  t('Every Mega has a 10000+ sprite key', () => { const bad = m.entries.flatMap(e => e.forms).filter(f => f.kind === 'mega' && !(f.spriteKey >= 10000)).map(f => f.name); return bad.length === 0 || bad.join(', '); });

  // IDs
  t('URL-safe ids', () => eq([slugify("Farfetch'd"), slugify('Mr. Mime'), slugify('Kommo-o')].join(' '), 'farfetchd mr-mime kommo-o'));
  t('All ids unique', () => eq(new Set(m.entries.map(e => e.id)).size, m.entries.length));
  t('Form slugs unique within each entry', () => m.entries.every(e => new Set(e.forms.map(f => f.slug)).size === e.forms.length) || 'duplicate slug');
  t('comboId format', () => eq(comboId(3, 'Water'), 'g3-water'));

  // Legality filter (synthetic regulations)
  t('Legality: only listed species kept', () => eq(buildModel({ ...data, regulation: { legalPokemon: [{ name: 'Rotom' }, { name: 'Pikachu' }] } }).stats.entries, 7));
  t('Legality: banned Mega removed, base kept', () => {
    const r = buildModel({ ...data, regulation: { legalPokemon: [], bannedPokemon: [{ name: 'Mega Charizard Y' }] } });
    return eq(r.entryById.get('charizard').forms.map(f => f.name).join(','), 'Charizard,Mega Charizard X');
  });
  t('Bad shape -> clear error', () => {
    try { buildModel({ ...data, dex: { wrong: {} } }); return 'no error thrown'; }
    catch (e) { return e.name === 'DataShapeError' || e.message; }
  });

  return { model: m, results };
}
