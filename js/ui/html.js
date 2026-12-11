// html.js — tiny helpers shared by the UI modules.
import { CONFIG } from '../config.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Light backgrounds get dark text so chips stay readable.
const DARK_TEXT = new Set(['Electric', 'Ice', 'Normal', 'Rock', 'Flying']);
export const typeChip = t =>
  `<span class="type${DARK_TEXT.has(t) ? ' dark' : ''}" style="--tc:${CONFIG.typeColors[t] || '#888'}">${esc(t)}</span>`;
