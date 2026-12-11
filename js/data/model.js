// model.js — turns the raw JSON into what the UI needs:
//   entries  : one per list row (base species, regional forms, Paldean Tauros, Rotoms)
//   combos   : one per (gen, type) pair, listing entry ids
// Pure function: no fetching, no DOM.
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

// Some scraped text was double-encoded (e.g. "rowÃ¢â¬âfirst"). Repair it when possible.
export function fixText(s) {
  if (!s || !/[ÃÂâ]/.test(s)) return s || '';
  let out = s;
  for (let i = 0; i < 3 && /[ÃÂâ][\u0080-\u00ff]/.test(out); i++) {
    if ([...out].some(c => c.charCodeAt(0) > 255)) break;
    try {
      const next = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(out, c => c.charCodeAt(0)));
      out = next;
    } catch { break; }
  }
  // Anything still broken: strip the stray mojibake characters.
  return out.replace(/[Ââ][\u0080-\u00ff]*/g, '—').replace(/Ã[\u0080-\u00ff]*/g, '')
    .replace(/—[€”\u0080-\u009f]+/g, '—');
}

// "Protean (Standard)" -> "Protean"
export const abilityKey = s => s.replace(/\s*\(.*\)\s*$/, '').trim();

function need(obj, key, where) {
  if (obj == null || obj[key] == null) {
    throw new DataShapeError(`Expected field "${key}" in ${where}. The data format may have changed — check fields in config.js.`);
  }
  return obj[key];
}

export function buildModel({ dex, moves, abilities, regulation }, cfg = CONFIG) {
  const F = cfg.fields;
  const warnings = [];
  const speciesMap = need(dex, F.dexRoot, 'the Pokédex file');
  const moveMap = need(moves, F.movesRoot, 'the moves file');
  const abilityMap = abilities ? need(abilities, F.abilitiesRoot, 'the abilities file') : {};

  // --- Legality ---------------------------------------------------------------
  const legalList = (regulation?.[F.regLegal] || []).map(p => p.name);
  const legal = legalList.length ? new Set(legalList) : null;
  const banned = new Set((regulation?.[F.regBanned] || []).map(p => p.name));
  const allSpeciesNames = new Set(Object.values(speciesMap).map(s => s[F.speciesName]));
  for (const n of legalList) if (!allSpeciesNames.has(n)) warnings.push(`Regulation lists "${n}" but it isn't in the Pokédex file.`);

  const entries = [];
  const entryById = new Map();
  const usedIds = new Set();
  const uniqueId = base => { let id = base, n = 2; while (usedIds.has(id)) id = `${base}-${n++}`; usedIds.add(id); return id; };

  const moveCache = new Map();
  const resolveMove = n => {
    if (moveCache.has(n)) return moveCache.get(n);
    const m = moveMap[n];
    if (!m) warnings.push(`Move "${n}" not found in moves file.`);
    const r = m ? { name: n, type: m.type, category: m.category, power: m.basePower, accuracy: m.accuracy, pp: m.pp, description: fixText(m.description) }
                : { name: n, type: null, category: null, power: null, accuracy: null, pp: null, description: '' };
    moveCache.set(n, r);
    return r;
  };
  const resolveAbility = raw => {
    const key = abilityKey(raw);
    const a = abilityMap[key];
    if (abilities && !a) warnings.push(`Ability "${key}" not found in abilities file.`);
    const note = raw !== key ? raw.slice(key.length).trim().replace(/^\(|\)$/g, '') : '';
    return { name: key, note, effect: a ? fixText(a[F.abilityEffect]) : '', isNew: !!(a && a[F.abilityIsNew]) };
  };

  const spriteKeyFor = (name, num) => cfg.spriteIds[name] ?? cfg.guessedSpriteKeys?.[name] ?? num;

  const toForm = (raw, speciesName, num, isBase, kind, speciesMoves) => {
    const name = raw[F.formName];
    const label = formLabel(name, speciesName, isBase, cfg);
    return {
      name, label, slug: slugify(label), kind,               // 'base' | 'switcher' | 'mega' | 'separate'
      types: need(raw, F.types, name),
      abilities: (raw[F.abilities] || []).map(resolveAbility),
      stats: need(raw, F.baseStats, name),
      weightKg: raw[F.weight] ?? null,
      moves: (raw[F.moves] || speciesMoves).map(resolveMove),
      spriteKey: spriteKeyFor(name, num),
    };
  };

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

    const baseForms = [];
    const separate = [];
    const baseLabelNeeded = rawForms.slice(1).some(f => ['switcher', 'flag'].includes(classifyForm(f, baseRaw, speciesName, cfg).kind));
    const baseForm = toForm(baseRaw, speciesName, num, true, 'base', speciesMoves);
    if (!baseLabelNeeded) { baseForm.label = baseRaw[F.formName]; baseForm.slug = slugify(baseForm.label); }
    baseForms.push(baseForm);

    for (const raw of rawForms.slice(1)) {
      const name = raw[F.formName];
      const c = classifyForm(raw, baseRaw, speciesName, cfg);
      if (c.kind === 'mega') {
        if (banned.has(name)) continue;
        baseForms.push(toForm(raw, speciesName, num, false, 'mega', speciesMoves));
      } else if (c.kind === 'separate') {
        if (banned.has(name)) continue;
        separate.push({ raw, gen: c.gen ?? gen, region: c.region || null });
      } else {
        if (c.kind === 'flag') warnings.push(`${name} changes type but has no rule; kept as a switcher form of ${speciesName}.`);
        baseForms.push(toForm(raw, speciesName, num, false, 'switcher', speciesMoves));
      }
    }
    // Order in the switcher: base, other forms, then Megas.
    baseForms.sort((a, b) => (a.kind === 'mega') - (b.kind === 'mega'));

    const group = [{
      id: uniqueId(slugify(speciesName)), name: speciesName, species: speciesName, num, gen,
      types: baseForm.types, kind: 'base', regionalOrigin: null,
      hasMega: baseForms.some(f => f.kind === 'mega'),
      forms: baseForms, related: [], spriteKey: baseForm.spriteKey,
    }];
    for (const s of separate) {
      const f = toForm(s.raw, speciesName, num, false, 'separate', speciesMoves);
      f.label = f.name; f.slug = slugify(f.name);
      group.push({
        id: uniqueId(slugify(f.name)), name: f.name, species: speciesName, num, gen: s.gen,
        types: f.types, kind: 'separate', regionalOrigin: s.region,
        hasMega: false, forms: [f], related: [], spriteKey: f.spriteKey,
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
