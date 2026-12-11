// detail.js — the full-screen Pokémon sheet.
// Sections: form switcher, artwork, types/facts, combos, base stats (with Mega
// deltas), abilities, searchable/sortable move list, related forms.
import { CONFIG } from '../config.js';
import { esc, typeChip } from './html.js';
import { spriteImg, typeIcon } from './sprites.js';
import { detailHash, replaceHash } from '../router.js';
import { loadPrefs, savePrefs } from '../state/prefs.js';
import { nameColor } from '../state/board.js';
import { formHas } from '../state/filter.js';

const STATS = [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'Sp. Atk'], ['spd', 'Sp. Def'], ['spe', 'Speed']];
const CAT = { Physical: 'Phys', Special: 'Spec', Status: 'Status' };
const statColor = v => v < 60 ? '#e8743b' : v < 90 ? '#f2c14e' : v < 120 ? '#7cc36e' : '#2fa36b';

// Remembered while the app is open so switching forms doesn't wipe the move search.
let moveQuery = '';
let currentKey = '';

export function renderDetail(sheet, model, { id, form: formSlug }, { onClose, board, filter, index }) {
  const e = model.entryById.get(id);
  if (!e) {
    sheet.innerHTML = `<div class="sheet-h"><button type="button" class="sheet-close" aria-label="Close">✕</button>
      <h2 id="sheet-title">Not found</h2></div><p class="pad">No Pokémon matches this link.</p>`;
    sheet.querySelector('.sheet-close').addEventListener('click', onClose);
    return;
  }
  const form = e.forms.find(f => f.slug === formSlug) || e.forms[0];
  const base = e.forms[0];
  if (currentKey !== e.id) moveQuery = '';
  const sameEntry = currentKey === e.id;
  currentKey = e.id;
  const prefs = loadPrefs();

  const combos = e.types.map(t => model.combos.get(`g${e.gen}-${t.toLowerCase()}`)).filter(Boolean);
  const total = s => STATS.reduce((n, [k]) => n + (s[k] || 0), 0);
  const showDelta = form.kind === 'mega' && form !== base;

  // --- Search-filter highlights -------------------------------------------------
  const wantMoves = filter?.moves || [];
  const wantAbilities = filter?.abilities || [];
  const has = (f, kind, name) => index ? formHas(index, f, kind, name)
    : (kind === 'moves' ? f.moves : f.abilities).some(x => x.name === name);
  const formHits = f => wantMoves.filter(m => has(f, 'moves', m)).length + wantAbilities.filter(a => has(f, 'abilities', a)).length;
  const wants = [...wantAbilities.map(n => ['abilities', 'Ability', n]), ...wantMoves.map(n => ['moves', 'Move', n])];
  const filterBox = wants.length ? `
    <div class="filter-box"><b>Your filter</b><ul>
      ${wants.map(([kind, label, n]) => {
        if (has(form, kind, n)) return `<li class="ok"><span aria-hidden="true">✓</span> ${label}: ${esc(n)}</li>`;
        const others = e.forms.filter(f => has(f, kind, n));
        return `<li class="no"><span aria-hidden="true">–</span> ${label}: ${esc(n)}${others.length
          ? ` <span class="muted">· on ${others.map(f => `<a href="${detailHash(e.id, f === base ? '' : f.slug)}" data-replace>${esc(f.label)}</a>`).join(', ')}</span>`
          : ' <span class="muted">· not on this Pokémon</span>'}</li>`;
      }).join('')}
    </ul></div>` : '';

  const switcher = e.forms.length > 1 ? `
    <div class="forms" role="tablist" aria-label="Forms">
      ${e.forms.map(f => { const hits = wants.length ? formHits(f) : 0; return `<a role="tab" class="form-chip${f.kind === 'mega' ? ' is-mega' : ''}${hits ? ' has-hit' : ''}" href="${detailHash(e.id, f === base ? '' : f.slug)}"
          aria-selected="${f === form}" data-replace${hits ? ` title="Matches ${hits} of your filters"` : ''}>${esc(f.label)}</a>`; }).join('')}
    </div>` : '';

  const statRows = STATS.map(([k, label]) => {
    const v = form.stats[k] ?? 0;
    const d = showDelta ? v - (base.stats[k] ?? 0) : 0;
    return `<div class="stat"><span class="stat-l">${label}</span><span class="stat-v">${v}</span>
      <span class="bar"><span style="width:${Math.min(100, v / 2)}%;background:${statColor(v)}"></span></span>
      <span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d ? (d > 0 ? '+' : '') + d : ''}</span></div>`;
  }).join('');
  const tDelta = showDelta ? total(form.stats) - total(base.stats) : 0;

  const abilities = form.abilities.map(a => `
    <li class="ability${wantAbilities.includes(a.name) ? ' hit' : ''}"><div class="ability-h"><b>${esc(a.name)}</b>
      ${wantAbilities.includes(a.name) ? '<span class="badge-hit">Filter match</span>' : ''}
      ${a.note ? `<span class="muted">(${esc(a.note)})</span>` : ''}
      ${a.isNew ? '<span class="badge-new">New in Champions</span>' : ''}</div>
      ${a.effect ? `<p>${esc(a.effect)}</p>` : '<p class="muted">No description in the data.</p>'}</li>`).join('');

  const related = e.related.map(rid => model.entryById.get(rid)).filter(Boolean);

  sheet.innerHTML = `
    <div class="sheet-h">
      <button type="button" class="sheet-close" aria-label="Close">✕</button>
      <h2 id="sheet-title">${esc(e.name)}</h2>
      <span class="muted dex">#${String(e.num).padStart(4, '0')}</span>
    </div>
    ${switcher}
    <div class="pad">
      <div class="hero">
        <div class="art">${spriteImg('detail', form.spriteKey, e.num, { cls: 'art-img', size: 240, eager: true })}</div>
        <div class="hero-info">
          ${form.label !== e.name ? `<div class="form-name">${esc(form.kind === 'mega' ? form.name : form.label)}</div>` : ''}
          <div class="types">${form.types.map(typeIcon).join('')}</div>
          <dl class="facts">
            <dt>Region</dt><dd>${esc(CONFIG.regions[e.gen - 1])} (Gen ${e.gen})</dd>
            ${form.weightKg != null ? `<dt>Weight</dt><dd>${form.weightKg} kg</dd>` : ''}
          </dl>
        </div>
      </div>
      ${filterBox}
      ${form.kind === 'mega' ? `<p class="note">Megas aren't drafted on their own: drafting ${esc(e.name)} gives access to this form. Its types don't change which combos ${esc(e.name)} belongs to.</p>` : ''}
      ${form.kind === 'switcher' && form.types.join() !== e.types.join() ? `<p class="note">This form's typing doesn't change which combos ${esc(e.name)} belongs to.</p>` : ''}

      <h3>Draft combos</h3>
      <div class="combo-chips">${combos.map(c => {
        const who = board?.markOf(c.id);
        return `<span class="combo-chip">${esc(c.region)} ${typeChip(c.type)}${who
          ? `<span class="taken-by" style="--nc:${nameColor(who)}">${esc(who)}</span>` : '<span class="muted">open</span>'}</span>`;
      }).join('')}</div>

      <h3>Base stats</h3>
      <div class="stats">${statRows}
        <div class="stat total"><span class="stat-l">Total</span><span class="stat-v">${total(form.stats)}</span><span></span>
          <span class="delta ${tDelta > 0 ? 'up' : tDelta < 0 ? 'down' : ''}">${tDelta ? (tDelta > 0 ? '+' : '') + tDelta : ''}</span></div>
      </div>
      ${showDelta ? `<p class="muted small">Changes shown compared with ${esc(base.label)}.</p>` : ''}

      <h3>Abilities</h3>
      <ul class="abilities">${abilities}</ul>

      <h3>Moves <span class="muted">(${form.moves.length})</span></h3>
      <div class="move-tools">
        <input type="search" class="move-search" placeholder="Search moves, types, Phys/Spec…" aria-label="Search moves" value="${esc(moveQuery)}">
        <label class="sort"><span class="sr">Sort moves by</span>
          <select class="move-sort">
            ${['name', 'type', 'power'].map(s => `<option value="${s}"${prefs.moveSort === s ? ' selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}
          </select></label>
      </div>
      <ul class="moves" aria-live="polite"></ul>

      ${related.length ? `<h3>Related forms</h3>
        <div class="related">${related.map(r => `<a class="related-item" href="${detailHash(r.id)}">
          ${spriteImg('list', r.spriteKey, r.num)}<span>${esc(r.name)}</span>
          <span class="muted small">${esc(CONFIG.regions[r.gen - 1])}</span></a>`).join('')}</div>` : ''}
    </div>`;

  // --- Moves list ------------------------------------------------------------
  const list = sheet.querySelector('.moves');
  const search = sheet.querySelector('.move-search');
  const sortSel = sheet.querySelector('.move-sort');
  const typeOrder = Object.fromEntries(CONFIG.types.map((t, i) => [t, i]));
  function drawMoves() {
    const q = moveQuery.trim().toLowerCase();
    let ms = form.moves.filter(m => !q || [m.name, m.type, m.category, CAT[m.category]].some(x => x && x.toLowerCase().includes(q)));
    const sort = sortSel.value;
    ms = [...ms].sort((a, b) =>
      sort === 'type' ? (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99) || a.name.localeCompare(b.name)
      : sort === 'power' ? (b.power ?? -1) - (a.power ?? -1) || a.name.localeCompare(b.name)
      : a.name.localeCompare(b.name));
    // Moves from the search filter go first, highlighted.
    ms = [...ms.filter(m => wantMoves.includes(m.name)), ...ms.filter(m => !wantMoves.includes(m.name))];
    list.innerHTML = ms.length ? ms.map(m => `
      <li class="move${wantMoves.includes(m.name) ? ' hit' : ''}"><details>
        <summary>
          <span class="move-name">${esc(m.name)}</span>
          ${m.type ? typeChip(m.type) : ''}
          <span class="cat cat-${(m.category || '').toLowerCase()}">${esc(CAT[m.category] || '?')}</span>
          <span class="num" title="Power">${m.power ?? '—'}</span>
          <span class="num" title="Accuracy">${m.accuracy != null ? m.accuracy + '%' : '—'}</span>
        </summary>
        <div class="move-more"><span class="muted">PP ${m.pp ?? '—'} · Power ${m.power ?? '—'} · Accuracy ${m.accuracy != null ? m.accuracy + '%' : 'never misses / n/a'}</span>
          ${m.description ? `<p>${esc(m.description)}</p>` : ''}</div>
      </details></li>`).join('')
      : `<li class="muted empty-moves">No moves match “${esc(moveQuery)}”.</li>`;
  }
  search.addEventListener('input', () => { moveQuery = search.value; drawMoves(); });
  sortSel.addEventListener('change', () => { savePrefs({ ...loadPrefs(), moveSort: sortSel.value }); drawMoves(); });
  drawMoves();

  // --- Navigation --------------------------------------------------------------
  sheet.querySelector('.sheet-close').addEventListener('click', onClose);
  // Form chips replace the URL instead of adding history entries.
  sheet.querySelectorAll('[data-replace]').forEach(a => a.addEventListener('click', ev => {
    ev.preventDefault();
    if (a.getAttribute('aria-selected') !== 'true') replaceHash(a.getAttribute('href'));
  }));
  if (!sameEntry) sheet.scrollTop = 0;
  sheet.querySelector(`.form-chip[aria-selected="true"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
