// tree.js — the nested dropdown list used by Browse and Mine.
//   order 'region': Region > Type(combo) > Pokémon
//   order 'type'  : Type > Region(combo) > Pokémon
// Open/closed state is a Set of CLOSED ids, so everything is open by default.
// The combo header has two separate buttons: the wide expand/collapse toggle and
// the mark button on the right (opens the picker). Empty combos can't be marked.
import { CONFIG } from '../config.js';
import { esc, typeChip } from './html.js';
import { spriteImg } from './sprites.js';
import { nameColor } from '../state/board.js';

export function buildGroups(model, order, cfg = CONFIG) {
  const gens = cfg.regions.map((r, i) => ({ gen: i + 1, region: r }));
  const combo = (g, t) => model.combos.get(`g${g}-${t.toLowerCase()}`);
  if (order === 'type') {
    return cfg.types.map(t => ({
      id: `t-${t.toLowerCase()}`, title: t, kind: 'type', type: t,
      combos: gens.map(({ gen }) => combo(gen, t)),
    }));
  }
  return gens.map(({ gen, region }) => ({
    id: `r-${gen}`, title: region, subtitle: `Gen ${gen}`, kind: 'region', gen,
    combos: cfg.types.map(t => combo(gen, t)),
  }));
}

export function markButton(comboId, name) {
  return name
    ? `<button type="button" class="mark taken" data-mark="${comboId}" style="--nc:${nameColor(name)}"
         aria-label="Taken by ${esc(name)}. Change">${esc(name)}</button>`
    : `<button type="button" class="mark" data-mark="${comboId}" aria-label="Open. Mark as taken">Open</button>`;
}

// options:
//   board   : board from state/board.js (optional; no marks shown without it)
//   onMark  : (comboId) => void, called when a mark button is tapped
//   filter  : (combo) => boolean; when set, only matching non-empty combos are shown
//             and groups left empty disappear
//   onChange: called after expand/collapse changes
export function createTree(container, model, { order, onChange, onMark, board, filter, emptyText } = {}) {
  const closed = new Set();
  let groups = [];
  const visibleCombos = g => filter ? g.combos.filter(c => c.entryIds.length && filter(c)) : g.combos;

  function computeGroups() {
    groups = buildGroups(model, order).map(g => ({ ...g, shown: visibleCombos(g) })).filter(g => g.shown.length);
  }

  function groupSummary(g) {
    const filled = g.shown.filter(c => c.entryIds.length);
    if (filter || !board) {
      const mons = new Set(filled.flatMap(c => c.entryIds)).size;
      return `${filled.length} combo${filled.length === 1 ? '' : 's'} · ${mons} Pokémon`;
    }
    const taken = filled.filter(c => board.markOf(c.id)).length;
    return `${filled.length - taken} open${taken ? ` · ${taken} taken` : ''}`;
  }

  function comboHtml(c) {
    const n = c.entryIds.length;
    const label = order === 'type'
      ? `<span class="combo-title">${esc(c.region)}</span><span class="muted">Gen ${c.gen}</span>`
      : `<span class="combo-title">${typeChip(c.type)}</span>`;
    const isClosed = closed.has(c.id);
    const taken = board?.markOf(c.id);
    const rows = c.entryIds.map(id => {
      const e = model.entryById.get(id);
      return `<li><a class="row" href="#/pokemon/${esc(e.id)}">
        ${spriteImg('list', e.spriteKey, e.num)}
        <span class="row-name">${esc(e.name)}${e.hasMega ? '<span class="mega" title="Has a Mega Evolution">M</span>' : ''}</span>
        <span class="row-types">${e.types.map(typeChip).join('')}</span></a></li>`;
    }).join('');
    return `<section class="combo${n ? '' : ' empty'}${isClosed ? ' closed' : ''}${taken ? ' is-taken' : ''}" data-id="${c.id}"
        style="--tc:${CONFIG.typeColors[c.type]}">
      <div class="combo-h">
        <button type="button" class="toggle" data-toggle="${c.id}" aria-expanded="${!isClosed}"
          ${n ? '' : 'disabled'} aria-controls="b-${c.id}">
          <span class="chev" aria-hidden="true"></span>${label}
          <span class="count">${n || 'none'}</span>
        </button>
        <span class="mark-slot" data-combo="${c.id}">${n && board ? markButton(c.id, taken) : ''}</span>
      </div>
      ${n ? `<ul class="rows" id="b-${c.id}">${rows}</ul>` : ''}
    </section>`;
  }

  function render() {
    computeGroups();
    if (!groups.length) { container.innerHTML = emptyText ? `<p class="empty-note">${emptyText}</p>` : ''; return; }
    container.innerHTML = groups.map(g => {
      const isClosed = closed.has(g.id);
      const head = g.kind === 'type' ? typeChip(g.title) : `<span class="grp-title">${esc(g.title)}</span><span class="muted">${esc(g.subtitle)}</span>`;
      return `<section class="grp${isClosed ? ' closed' : ''}" data-id="${g.id}">
        <button type="button" class="grp-h toggle" data-toggle="${g.id}" aria-expanded="${!isClosed}" aria-controls="b-${g.id}">
          <span class="chev" aria-hidden="true"></span>${head}
          <span class="summary" data-sum="${g.id}">${groupSummary(g)}</span>
        </button>
        <div class="grp-b" id="b-${g.id}">${g.shown.map(comboHtml).join('')}</div>
      </section>`;
    }).join('');
  }

  // Update mark buttons and summaries in place (no sprite reloads, keeps scroll).
  function updateMarks() {
    for (const g of groups) {
      const sum = container.querySelector(`[data-sum="${g.id}"]`);
      if (sum) sum.textContent = groupSummary(g);
      for (const c of g.shown) {
        const slot = container.querySelector(`.mark-slot[data-combo="${c.id}"]`);
        if (!slot || !c.entryIds.length || !board) continue;
        const taken = board.markOf(c.id);
        slot.innerHTML = markButton(c.id, taken);
        slot.closest('.combo').classList.toggle('is-taken', !!taken);
      }
    }
  }

  function setClosed(id, isClosed) {
    isClosed ? closed.add(id) : closed.delete(id);
    const sec = container.querySelector(`section[data-id="${id}"]`);
    if (!sec) return;
    sec.classList.toggle('closed', isClosed);
    sec.querySelector(':scope > .toggle, :scope > .combo-h > .toggle').setAttribute('aria-expanded', String(!isClosed));
  }

  container.addEventListener('click', ev => {
    const mark = ev.target.closest('[data-mark]');
    if (mark && container.contains(mark)) { onMark?.(mark.dataset.mark, mark); return; }
    const btn = ev.target.closest('[data-toggle]');
    if (!btn || !container.contains(btn)) return;
    const id = btn.dataset.toggle;
    setClosed(id, !closed.has(id));
    onChange?.();
  });

  const allIds = () => groups.flatMap(g => [g.id, ...g.shown.filter(c => c.entryIds.length).map(c => c.id)]);

  render();
  return {
    anyOpen: () => allIds().some(id => !closed.has(id)),
    collapseAll() { allIds().forEach(id => closed.add(id)); render(); onChange?.(); },
    expandAll() { closed.clear(); render(); onChange?.(); },
    setOrder(o) { order = o; closed.clear(); render(); onChange?.(); },
    setFilter(f) { filter = f; render(); onChange?.(); },
    refresh: render,
    updateMarks,
  };
}
