// tree.js — the nested dropdown list used by Browse (and later Mine).
//   order 'region': Region > Type(combo) > Pokémon
//   order 'type'  : Type > Region(combo) > Pokémon
// Open/closed state lives in a Set of CLOSED ids, so everything is open by default.
// The combo header has an empty .mark-slot that Phase 3 fills with the mark control,
// kept as a separate button from the expand/collapse toggle.
import { CONFIG } from '../config.js';
import { esc, typeChip } from './html.js';
import { listSprite } from './sprites.js';

// Build the plain data structure for either order. Exported for tests.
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

export function createTree(container, model, { order, onChange } = {}) {
  const closed = new Set();
  let groups = buildGroups(model, order);

  function groupSummary(g) {
    const filled = g.combos.filter(c => c.entryIds.length);
    const mons = new Set(filled.flatMap(c => c.entryIds)).size;
    return `${filled.length} combos · ${mons} Pokémon`;
  }

  function comboHtml(c, order) {
    const n = c.entryIds.length;
    const label = order === 'type'
      ? `<span class="combo-title">${esc(c.region)}</span><span class="muted">Gen ${c.gen}</span>`
      : `<span class="combo-title">${typeChip(c.type)}</span>`;
    const isClosed = closed.has(c.id);
    const rows = c.entryIds.map(id => {
      const e = model.entryById.get(id);
      return `<li><a class="row" href="#/pokemon/${esc(e.id)}">
        ${listSprite(e)}
        <span class="row-name">${esc(e.name)}${e.hasMega ? '<span class="mega" title="Has a Mega Evolution">M</span>' : ''}</span>
        <span class="row-types">${e.types.map(typeChip).join('')}</span></a></li>`;
    }).join('');
    return `<section class="combo${n ? '' : ' empty'}${isClosed ? ' closed' : ''}" data-id="${c.id}"
        style="--tc:${CONFIG.typeColors[c.type]}">
      <div class="combo-h">
        <button type="button" class="toggle" data-toggle="${c.id}" aria-expanded="${!isClosed}"
          ${n ? '' : 'disabled'} aria-controls="b-${c.id}">
          <span class="chev" aria-hidden="true"></span>${label}
          <span class="count">${n || 'none'}</span>
        </button>
        <span class="mark-slot" data-combo="${c.id}"></span>
      </div>
      ${n ? `<ul class="rows" id="b-${c.id}">${rows}</ul>` : ''}
    </section>`;
  }

  function render() {
    container.innerHTML = groups.map(g => {
      const isClosed = closed.has(g.id);
      const head = g.kind === 'type' ? typeChip(g.title) : `<span class="grp-title">${esc(g.title)}</span><span class="muted">${esc(g.subtitle)}</span>`;
      return `<section class="grp${isClosed ? ' closed' : ''}" data-id="${g.id}">
        <button type="button" class="grp-h toggle" data-toggle="${g.id}" aria-expanded="${!isClosed}" aria-controls="b-${g.id}">
          <span class="chev" aria-hidden="true"></span>${head}
          <span class="summary">${groupSummary(g)}</span>
        </button>
        <div class="grp-b" id="b-${g.id}">${g.combos.map(c => comboHtml(c, order)).join('')}</div>
      </section>`;
    }).join('');
  }

  function setClosed(id, isClosed) {
    isClosed ? closed.add(id) : closed.delete(id);
    const sec = container.querySelector(`section[data-id="${id}"]`);
    if (!sec) return;
    sec.classList.toggle('closed', isClosed);
    sec.querySelector(':scope > .toggle, :scope > .combo-h > .toggle').setAttribute('aria-expanded', String(!isClosed));
  }

  container.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-toggle]');
    if (!btn || !container.contains(btn)) return;
    const id = btn.dataset.toggle;
    setClosed(id, !closed.has(id));
    onChange?.();
  });

  const allIds = () => groups.flatMap(g => [g.id, ...g.combos.filter(c => c.entryIds.length).map(c => c.id)]);

  render();
  return {
    anyOpen: () => allIds().some(id => !closed.has(id)),
    collapseAll() { allIds().forEach(id => closed.add(id)); render(); onChange?.(); },
    expandAll() { closed.clear(); render(); onChange?.(); },
    setOrder(o) { order = o; groups = buildGroups(model, o); closed.clear(); render(); onChange?.(); },
  };
}
