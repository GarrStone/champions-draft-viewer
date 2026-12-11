// board.js — the draft board: a list of player names and which combos each has taken.
// A combo is either open (not in `marks`) or taken by exactly one name.
// Saved on this device only; share.js turns it into a link for syncing.
export const MAX_NAMES = 36;        // share links use one base-36 character per name index
export const MAX_NAME_LEN = 24;
const KEY = 'champdex:board:v1';

export const emptyBoard = () => ({ names: [], marks: {} });

// Returns { name } on success or { error } with a human-readable message.
export function cleanName(raw, existing = []) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'Type a name first.' };
  if (name.length > MAX_NAME_LEN) return { error: `Names can be up to ${MAX_NAME_LEN} characters.` };
  const dup = existing.find(n => n.toLowerCase() === name.toLowerCase());
  if (dup) return { name: dup, existed: true };
  if (existing.length >= MAX_NAMES) return { error: `The board holds up to ${MAX_NAMES} names.` };
  return { name };
}

// Drop anything malformed (unknown combos, marks for missing names).
export function sanitize(b, validComboIds) {
  const names = [];
  for (const n of Array.isArray(b?.names) ? b.names : []) {
    const r = cleanName(n, names);
    if (r.name && !r.existed) names.push(r.name);
  }
  const marks = {};
  for (const [c, n] of Object.entries(b?.marks || {})) {
    if (validComboIds.has(c) && names.includes(n)) marks[c] = n;
  }
  return { names, marks };
}

export function createBoard(validComboIds, storage = safeStorage()) {
  let state = emptyBoard();
  try { state = sanitize(JSON.parse(storage?.getItem(KEY) || 'null'), validComboIds); } catch { /* start empty */ }
  const subs = new Set();
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked */ } };
  const emit = () => { save(); subs.forEach(fn => fn(state)); };

  return {
    get names() { return state.names; },
    get marks() { return state.marks; },
    snapshot: () => JSON.parse(JSON.stringify(state)),
    markOf: comboId => state.marks[comboId] || null,
    combosOf: name => Object.keys(state.marks).filter(c => state.marks[c] === name),
    addName(raw) {
      const r = cleanName(raw, state.names);
      if (r.name && !r.existed) { state = { ...state, names: [...state.names, r.name] }; emit(); }
      return r;
    },
    removeName(name) {
      const marks = Object.fromEntries(Object.entries(state.marks).filter(([, n]) => n !== name));
      state = { names: state.names.filter(n => n !== name), marks };
      emit();
    },
    setMark(comboId, name) {
      if (!validComboIds.has(comboId)) return;
      const marks = { ...state.marks };
      if (name && state.names.includes(name)) marks[comboId] = name; else delete marks[comboId];
      state = { ...state, marks };
      emit();
    },
    replace(next) { state = sanitize(next, validComboIds); emit(); },
    clear() { state = emptyBoard(); emit(); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

function safeStorage() {
  try { const s = globalThis.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; }
  catch { return null; }
}

// Stable colour per name so the same friend looks the same everywhere.
export function nameColor(name) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.codePointAt(0)) % 360;
  return `hsl(${h} 60% 40%)`;
}
