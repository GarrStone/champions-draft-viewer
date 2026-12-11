// filter.js — search text + filter chips, all combined with AND.
//
// Filter shape:
//   { q: 'rot', moves: ['Trick Room'], abilities: ['Drought'], types: ['Fire'],
//     region: 3 | null, status: null | { kind: 'open' } | { kind: 'taken', name: 'Sam' } }
//
// Rules:
//   - Free text: every word must match the Pokémon's name, one of its types,
//     its region name, or "gen<N>".
//   - Move / ability chips: satisfied if ANY form of the entry has it (Megas and
//     alternate forms count). Different chips may be satisfied by different forms.
//   - Type chips: the entry's own typing (the one used for combos).
//   - Region (one at a time) and status (one at a time) apply to whole combos.
// Pure module: no DOM. Tested by tests/filter.test.js.
import { CONFIG } from '../config.js';
import { slugify } from '../data/model.js';

export const emptyFilter = () => ({ q: '', moves: [], abilities: [], types: [], region: null, status: null });

export const isActive = f => !!(f.q.trim() || f.moves.length || f.abilities.length || f.types.length || f.region || f.status);
export const chipCount = f => f.moves.length + f.abilities.length + f.types.length + (f.region ? 1 : 0) + (f.status ? 1 : 0);

const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '');

// ---------------------------------------------------------------------------
// Index: built once per model. Looks up moves/abilities by name or slug and
// caches per-form Sets so matching stays fast.
export function buildIndex(model, cfg = CONFIG) {
  const moves = new Map();     // slug -> canonical name
  const abilities = new Map();
  const formSets = new Map();  // form -> { moves:Set, abilities:Set }
  const moveUsers = new Map(); // name -> count of entries
  const abilityUsers = new Map();
  for (const e of model.entries) {
    const mSeen = new Set(), aSeen = new Set();
    for (const f of e.forms) {
      const ms = new Set(f.moves.map(m => m.name));
      const as = new Set(f.abilities.map(a => a.name));
      formSets.set(f, { moves: ms, abilities: as });
      ms.forEach(n => { moves.set(slugify(n), n); mSeen.add(n); });
      as.forEach(n => { abilities.set(slugify(n), n); aSeen.add(n); });
    }
    mSeen.forEach(n => moveUsers.set(n, (moveUsers.get(n) || 0) + 1));
    aSeen.forEach(n => abilityUsers.set(n, (abilityUsers.get(n) || 0) + 1));
  }
  return {
    moves, abilities, formSets, moveUsers, abilityUsers,
    types: cfg.types, regions: cfg.regions,
    moveBySlug: s => moves.get(s) || null,
    abilityBySlug: s => abilities.get(s) || null,
    typeBySlug: s => cfg.types.find(t => t.toLowerCase() === String(s).toLowerCase()) || null,
    regionBySlug: s => { const i = cfg.regions.findIndex(r => r.toLowerCase() === String(s).toLowerCase()); return i < 0 ? null : i + 1; },
  };
}

// ---------------------------------------------------------------------------
// Matching
function textMatch(entry, q, cfg) {
  const words = norm(q).replace(/\bgen\s+(\d)/g, 'gen$1').split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const name = norm(entry.name);
  const region = cfg.regions[entry.gen - 1].toLowerCase();
  return words.every(w =>
    name.includes(w) ||
    entry.types.some(t => t.toLowerCase().startsWith(w)) ||
    region.startsWith(w) ||
    w === `gen${entry.gen}`);
}

// Returns null if the entry doesn't match, otherwise { via: [form labels] }.
// `via` lists non-base forms needed to satisfy a move/ability chip.
export function matchEntry(entry, f, index, cfg = CONFIG) {
  if (f.region && entry.gen !== f.region) return null;
  if (f.types.length && !f.types.every(t => entry.types.includes(t))) return null;
  if (!textMatch(entry, f.q, cfg)) return null;
  const via = new Set();
  const need = (kind, name) => {
    for (const form of entry.forms) {
      if (index.formSets.get(form)[kind].has(name)) {
        if (form !== entry.forms[0]) via.add(form.label);
        return true;
      }
    }
    return false;
  };
  for (const m of f.moves) if (!need('moves', m)) return null;
  for (const a of f.abilities) if (!need('abilities', a)) return null;
  // If the base form satisfies everything on its own, `via` is empty (checked first in the loop).
  return { via: [...via] };
}

export function matchCombo(combo, f, board) {
  if (f.region && combo.gen !== f.region) return false;
  if (!f.status) return true;
  const who = board?.markOf(combo.id) || null;
  return f.status.kind === 'open' ? !who : who === f.status.name;
}

// Does a specific form satisfy a move/ability chip? (Used by the detail sheet.)
export const formHas = (index, form, kind, name) => index.formSets.get(form)?.[kind].has(name) || false;

// ---------------------------------------------------------------------------
// URL params:  q=rot&move=trick-room&ability=drought&type=fire&region=hoenn&open  |  &taken=Sam
export function toQuery(f) {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  f.moves.forEach(m => p.append('move', slugify(m)));
  f.abilities.forEach(a => p.append('ability', slugify(a)));
  f.types.forEach(t => p.append('type', t.toLowerCase()));
  if (f.region) p.set('region', CONFIG.regions[f.region - 1].toLowerCase());
  if (f.status?.kind === 'open') p.set('open', '');
  if (f.status?.kind === 'taken') p.set('taken', f.status.name);
  return p.toString().replace(/open=(&|$)/, 'open$1');
}

// Unknown values are skipped and reported in `ignored` so the UI can say so.
export function fromQuery(query, index) {
  const p = new URLSearchParams(query || '');
  const f = emptyFilter();
  const ignored = [];
  const add = (list, val, lookup, label) => {
    const v = lookup(val);
    if (v == null) ignored.push(`${label} "${val}"`);
    else if (!list.includes(v)) list.push(v);
  };
  f.q = p.get('q') || '';
  p.getAll('move').forEach(v => add(f.moves, v, index.moveBySlug, 'move'));
  p.getAll('ability').forEach(v => add(f.abilities, v, index.abilityBySlug, 'ability'));
  p.getAll('type').forEach(v => add(f.types, v, index.typeBySlug, 'type'));
  if (p.has('region')) { f.region = index.regionBySlug(p.get('region')); if (!f.region) ignored.push(`region "${p.get('region')}"`); }
  if (p.has('open')) f.status = { kind: 'open' };
  else if (p.get('taken')) f.status = { kind: 'taken', name: p.get('taken') };
  return { filter: f, ignored };
}

export const sameFilter = (a, b) => toQuery(a) === toQuery(b);

// ---------------------------------------------------------------------------
// Suggestions for the search box. Returns [{ kind, label, value, detail }].
// kind: 'pokemon' | 'move' | 'ability' | 'type' | 'region' | 'status'
export function suggest(q, f, index, model, board, cfg = CONFIG) {
  const query = norm(q).trim();
  const out = [];
  const statusOpts = () => [
    { kind: 'status', label: 'Open only', value: { kind: 'open' }, detail: 'Combos nobody has taken' },
    ...(board?.names || []).map(n => ({ kind: 'status', label: `Taken by ${n}`, value: { kind: 'taken', name: n }, detail: '' })),
  ];
  const sameStatus = (a, b) => a && b && a.kind === b.kind && a.name === b.name;
  if (!query) return statusOpts().filter(s => !sameStatus(s.value, f.status));

  // Rank: 0 = starts with, 1 = a word starts with, 2 = contains.
  const rank = name => {
    const n = norm(name);
    if (n.startsWith(query)) return 0;
    if (n.split(/[\s-]+/).some(w => w.startsWith(query))) return 1;
    return n.includes(query) ? 2 : -1;
  };
  const pick = (items, max) => items
    .map(it => ({ it, r: rank(it.label.replace(/^Taken by /, '')) }))
    .filter(x => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.it.label.localeCompare(b.it.label))
    .slice(0, max).map(x => x.it);

  out.push(...pick(model.entries.map(e => ({ kind: 'pokemon', label: e.name, value: e.id, detail: `${cfg.regions[e.gen - 1]} · ${e.types.join('/')}` })), 4));
  out.push(...pick(cfg.types.filter(t => !f.types.includes(t)).map(t => ({ kind: 'type', label: t, value: t, detail: '' })), 2));
  out.push(...pick(cfg.regions.map((r, i) => ({ kind: 'region', label: r, value: i + 1, detail: `Gen ${i + 1}` })).filter(r => r.value !== f.region), 2));
  out.push(...pick([...index.abilities.values()].filter(a => !f.abilities.includes(a))
    .map(a => ({ kind: 'ability', label: a, value: a, detail: `${index.abilityUsers.get(a)} Pokémon` })), 4));
  out.push(...pick([...index.moves.values()].filter(m => !f.moves.includes(m))
    .map(m => ({ kind: 'move', label: m, value: m, detail: `${index.moveUsers.get(m)} Pokémon` })), 5));
  out.push(...pick(statusOpts().filter(s => !sameStatus(s.value, f.status)), 2));
  return out;
}

// Apply a picked suggestion to a filter (returns a new filter). Pokémon picks are handled by the UI.
export function applySuggestion(f, s) {
  const n = { ...f, moves: [...f.moves], abilities: [...f.abilities], types: [...f.types], q: '' };
  if (s.kind === 'move') n.moves.push(s.value);
  else if (s.kind === 'ability') n.abilities.push(s.value);
  else if (s.kind === 'type') n.types.push(s.value);
  else if (s.kind === 'region') n.region = s.value;
  else if (s.kind === 'status') n.status = s.value;
  else n.q = f.q;
  return n;
}

export function removeChip(f, kind, value) {
  const n = { ...f, moves: [...f.moves], abilities: [...f.abilities], types: [...f.types] };
  if (kind === 'move') n.moves = n.moves.filter(x => x !== value);
  if (kind === 'ability') n.abilities = n.abilities.filter(x => x !== value);
  if (kind === 'type') n.types = n.types.filter(x => x !== value);
  if (kind === 'region') n.region = null;
  if (kind === 'status') n.status = null;
  if (kind === 'q') n.q = '';
  return n;
}
