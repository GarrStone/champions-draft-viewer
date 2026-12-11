// sprites.js — builds <img> tags that walk a list of candidate URLs.
// If one URL fails, the next is tried; if all fail, a placeholder is shown.
// Templates that keep failing (5+ failures, no successes) are skipped for the
// rest of the session, so a wrong path in config costs only a few requests.
import { CONFIG } from '../config.js';
import { esc, typeChip } from './html.js';

const stats = new Map(); // template -> { ok, fail }
const stat = t => stats.get(t) || (stats.set(t, { ok: 0, fail: 0 }), stats.get(t));
const usable = t => { const s = stat(t); return !(s.fail >= 5 && s.ok === 0); };

function fill(tpl, key, num) {
  return tpl.replace('{root}', CONFIG.sprites.root).replace('{key}', encodeURIComponent(key)).replace('{num}', num);
}

export function candidates(kind, key, num) {
  const seen = new Set();
  const out = [];
  for (const tpl of CONFIG.sprites[kind] || []) {
    if (!usable(tpl)) continue;
    const url = fill(tpl, key, num);
    if (!seen.has(url)) { seen.add(url); out.push({ url, tpl }); }
  }
  return out;
}

// kind: 'list' | 'detail'
export function spriteImg(kind, key, num, { cls = 'sprite', size = 48, eager = false } = {}) {
  const list = candidates(kind, key, num);
  if (!list.length) return placeholder(num, cls);
  const rest = list.slice(1).map(c => `${c.url}^${c.tpl}`).join('|');
  return `<img class="${cls}" src="${esc(list[0].url)}" data-tpl="${esc(list[0].tpl)}" data-fallbacks="${esc(rest)}"
    data-ph="${num}" alt="" width="${size}" height="${size}" ${eager ? '' : 'loading="lazy"'} decoding="async">`;
}

export function typeIcon(type) {
  const id = CONFIG.typeIds[type];
  if (!CONFIG.sprites.typeIcon || !id) return typeChip(type);
  const src = fill(CONFIG.sprites.typeIcon.replace('{typeId}', id), '', '');
  return `<img class="type-icon" src="${esc(src)}" alt="${esc(type)}" data-chip="${esc(type)}" decoding="async">`;
}

const placeholder = (num, cls) => `<span class="${cls} ph" aria-hidden="true">${num}</span>`;

// One document-level listener handles every sprite (errors don't bubble, so use capture).
let installed = false;
export function installSpriteFallbacks(root = document) {
  if (installed) return;
  installed = true;
  root.addEventListener('load', ev => {
    const img = ev.target;
    if (img.tagName === 'IMG' && img.dataset.tpl) stat(img.dataset.tpl).ok++;
  }, true);
  root.addEventListener('error', ev => {
    const img = ev.target;
    if (img.tagName !== 'IMG') return;
    if (img.dataset.chip) { img.outerHTML = typeChip(img.dataset.chip); return; }
    if (img.dataset.ph == null) return;
    if (img.dataset.tpl) stat(img.dataset.tpl).fail++;
    const rest = (img.dataset.fallbacks || '').split('|').filter(Boolean)
      .map(s => { const [url, tpl] = s.split('^'); return { url, tpl }; })
      .filter(c => usable(c.tpl));
    if (rest.length) {
      const [next, ...more] = rest;
      img.dataset.tpl = next.tpl;
      img.dataset.fallbacks = more.map(c => `${c.url}^${c.tpl}`).join('|');
      img.src = next.url;
    } else {
      img.outerHTML = placeholder(img.dataset.ph, img.className);
    }
  }, true);
}

export const spriteStats = () => Object.fromEntries(stats);
