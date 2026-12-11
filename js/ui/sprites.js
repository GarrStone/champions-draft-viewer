// sprites.js — list sprites. Until CONFIG.sprites.list is set (paths not verified yet),
// shows a placeholder disc with the dex number. Real images use native lazy loading.
import { CONFIG } from '../config.js';
import { esc } from './html.js';

export function listSprite(entry) {
  const tpl = CONFIG.sprites.list;
  if (!tpl) return `<span class="sprite ph" aria-hidden="true">${entry.num}</span>`;
  const src = tpl.replace('{num}', entry.num);
  return `<img class="sprite" src="${esc(src)}" alt="" width="48" height="48" loading="lazy" decoding="async"
    onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'sprite ph',textContent:'${entry.num}'}))">`;
}
