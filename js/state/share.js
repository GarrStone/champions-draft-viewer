// share.js — encode the whole board into a short, URL-safe string and back.
//
// Format (version 1):   1_<names>_<marks>
//   names : each name percent-encoded (with . _ ~ etc. also escaped), joined by "."
//   marks : 3 characters per taken combo:
//           2 base-36 digits = combo index, 1 base-36 digit = name index
//   combo index = (gen - 1) * 18 + position of the type in CONFIG.types.
// If CONFIG.regions or CONFIG.types are ever reordered, bump the version.
import { emptyBoard } from './board.js';

export const SHARE_VERSION = '1';

const encName = n => encodeURIComponent(n).replace(/[!'()*._~-]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function encodeBoard(board, comboOrder) {
  const index = new Map(comboOrder.map((id, i) => [id, i]));
  const names = board.names.map(encName).join('.');
  const marks = Object.entries(board.marks)
    .filter(([c, n]) => index.has(c) && board.names.includes(n))
    .map(([c, n]) => index.get(c).toString(36).padStart(2, '0') + board.names.indexOf(n).toString(36))
    .sort().join('');
  return `${SHARE_VERSION}_${names}_${marks}`;
}

// Returns { board } or { error }.
export function decodeBoard(str, comboOrder) {
  const parts = String(str || '').split('_');
  if (parts.length !== 3) return { error: "This share link is incomplete. Ask for a fresh one." };
  const [ver, rawNames, rawMarks] = parts;
  if (ver !== SHARE_VERSION) return { error: `This link was made by a different version of the app (v${ver}).` };
  let names;
  try { names = rawNames ? rawNames.split('.').map(decodeURIComponent) : []; }
  catch { return { error: "This share link's names are garbled." }; }
  if (rawMarks.length % 3 || /[^0-9a-z]/.test(rawMarks)) return { error: "This share link's marks are garbled." };
  const board = emptyBoard();
  board.names = names;
  for (let i = 0; i < rawMarks.length; i += 3) {
    const ci = parseInt(rawMarks.slice(i, i + 2), 36);
    const ni = parseInt(rawMarks[i + 2], 36);
    if (!comboOrder[ci] || !names[ni]) return { error: 'This share link refers to combos or names that don\'t exist.' };
    board.marks[comboOrder[ci]] = names[ni];
  }
  return { board };
}

export const shareUrl = (encoded, loc = location) => `${loc.origin}${loc.pathname}#/share/${encoded}`;
