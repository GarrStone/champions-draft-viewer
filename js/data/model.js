// model.js — turns the raw JSON into what the UI needs:
//   entries  : one per list row (base species, regional forms, Paldean Tauros, Rotoms)
//   combos   : one per (gen, type) pair, listing entry ids
// Pure function: no fetching, no DOM. Tested by tests/run-node.js and tests/model.test.html.
import { CONFIG } from '../config.js';
import { classifyForm, formLabel } from './forms.js';

export class DataShapeError extends Error {
  constructor(msg) { super(msg); this.name = 'DataShapeError'; }
}

export const slugify = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const comboId = (gen, type) => `g${gen}-${type.toLowerCase()}`;

export function genFromDex(num, cfg = CONFIG) {
  const i = cfg.genMaxDex.findIndex(max => num <= max);
  return i === -1 ? null : i + 1;
}

function need(obj, key, where) {
  if (obj == null || obj[key] == null) {
    throw new DataShapeError(`Expected field "${key}" in ${where}. The data format may have changed — check fields in config.js.`);
  }
  return obj[key];
}

export function buildModel({ dex, moves, regulation }, cfg = CONFIG) {
  const F = cfg.fields;
  const warnings = [];
  const speciesMap = need(dex, F.dexRoot, 'the Pokédex file');
  const moveMap = need(moves, F.movesRoot, 'the moves file');

  // --- Legality ---------------------------------------------------------------
  const legalList = (regulation?.[F.regLegal] || []).map(p => p.name);
  const legal = legalList.length ? new Set(legalList) : null;     // null = everything legal
  const banned = new Set((regulation?.[F.regBanned] || []).map(p => p.name));
  const allSpeciesNames = new Set(Object.values(speciesMap).map(s => s[F.speciesName]));
  for (const n of legalList) if (!allSpeciesNames.has(n)) warnings.push(`Regulation lists "${n}" but it isn't in the Pokédex file.`);

  const entries = [];
  const entryById = new Map();
  const usedIds = new Set();
  const uniqueId = base => { let id = base, n = 2; while (usedIds.has(id)) id = `${base}-${n++}`; usedIds.add(id); return id; };

  const resolveMoves = names => names.map(n => {
    const m = moveMap[n];
    if (!m) warnings.push(`Move "${n}" not found in moves file.`);
    return m ? { name: n, type: m.type, category: m.category, power: m.basePower, accuracy: m.accuracy, pp: m.pp, description: m.description }
             : { name: n, type: null, category: null, power: null, accuracy: null, pp: null, description: '' };
  });

  const toForm = (raw, speciesName, isBase, kind, speciesMoves) => ({
    name: raw[F.formName],
    label: formLabel(raw[F.formName], speciesName, isBase, cfg),
    kind,                                   // 'base' | 'switcher' | 'mega' | 'separate'
    types: need(raw, F.types, raw[F.formName]),
    abilities: raw[F.abilities] || [],
    stats: need(raw, F.baseStats, raw[F.formName]),
    weightKg: raw[F.weight] ?? null,
    moves: resolveMoves(raw[F.moves] || speciesMoves),
  });

  for (const [key, sp] of Object.entries(speciesMap)) {
    const speciesName = need(sp, F.speciesName, `species "${key}"`);
    if (legal && !legal.has(speciesName)) continue;
    const num = need(sp, F.dexNum, speciesName);
    const gen = genFromDex(num, cfg);
    if (!gen) { warnings.push(`${speciesName} (#${num}) is outside the configured generations; skipped.`); continue; }
    const rawForms = need(sp, F.forms, speciesName);
    if (!rawForms.length) { warnings.push(`${speciesName} has no forms; skipped.`); continue; }
    const speciesMoves = sp[F.moves] || [];
    const baseRaw = rawForms[0];

    const baseForms = [];   // shown in the base entry's switcher (base, switchers, megas)
    const separate = [];    // become their own entries

    // base label only gets the override when there's something to switch between
    const baseLabelNeeded = rawForms.slice(1).some(f => ['switcher', 'flag'].includes(classifyForm(f, baseRaw, speciesName, cfg).kind));
    const baseForm = toForm(baseRaw, speciesName, true, 'base', speciesMoves);
    if (!baseLabelNeeded) baseForm.label = baseRaw[F.formName];
    baseForms.push(baseForm);

    for (const raw of rawForms.slice(1)) {
      const name = raw[F.formName];
      const c = classifyForm(raw, baseRaw, speciesName, cfg);
      if (c.kind === 'mega') {
        if (banned.has(name)) continue;
        baseForms.push(toForm(raw, speciesName, false, 'mega', speciesMoves));
      } else if (c.kind === 'separate') {
        if (banned.has(name)) continue;
        separate.push({ raw, gen: c.gen ?? gen, region: c.region || null });
      } else {
        if (c.kind === 'flag') warnings.push(`${name} changes type but has no rule; kept as a switcher form of ${speciesName}.`);
        baseForms.push(toForm(raw, speciesName, false, 'switcher', speciesMoves));
      }
    }

    const group = [];
    const baseEntry = {
      id: uniqueId(slugify(speciesName)), name: speciesName, species: speciesName, num, gen,
      types: baseForm.types, kind: 'base', regionalOrigin: null,
      hasMega: baseForms.some(f => f.kind === 'mega'),
      forms: baseForms, related: [],
    };
    group.push(baseEntry);
    for (const s of separate) {
      const f = toForm(s.raw, speciesName, false, 'separate', speciesMoves);
      f.label = f.name;
      group.push({
        id: uniqueId(slugify(f.name)), name: f.name, species: speciesName, num, gen: s.gen,
        types: f.types, kind: 'separate', regionalOrigin: s.region,
        hasMega: false, forms: [f], related: [],
      });
    }
    for (const e of group) {
      e.related = group.filter(o => o !== e).map(o => o.id);
      entries.push(e); entryById.set(e.id, e);
    }
  }

  // --- Combos -----------------------------------------------------------------
  const combos = new Map();
  for (let g = 1; g <= cfg.regions.length; g++) {
    for (const t of cfg.types) combos.set(comboId(g, t), { id: comboId(g, t), gen: g, region: cfg.regions[g - 1], type: t, entryIds: [] });
  }
  for (const e of entries) {
    for (const t of e.types) {
      const c = combos.get(comboId(e.gen, t));
      if (!c) { warnings.push(`${e.name}: unknown type "${t}" or gen ${e.gen}.`); continue; }
      c.entryIds.push(e.id);
    }
  }
  for (const c of combos.values()) c.entryIds.sort((a, b) => entryById.get(a).num - entryById.get(b).num || a.localeCompare(b));

  const nonEmpty = [...combos.values()].filter(c => c.entryIds.length);
  return {
    entries, entryById, combos,
    regulationName: regulation?.meta?.[F.regMetaName] || cfg.regulationId.toUpperCase(),
    warnings,
    stats: {
      species: new Set(entries.map(e => e.species)).size,
      entries: entries.length,
      combosTotal: combos.size,
      combosNonEmpty: nonEmpty.length,
      rows: nonEmpty.reduce((n, c) => n + c.entryIds.length, 0),
      megaForms: entries.reduce((n, e) => n + e.forms.filter(f => f.kind === 'mega').length, 0),
      speciesWithMega: entries.filter(e => e.hasMega).length,
      largestCombo: Math.max(0, ...nonEmpty.map(c => c.entryIds.length)),
    },
  };
}
