// search.js — the search box in the top bar, its suggestion list, and the chip row.
// Typing filters Pokémon by name/type/region right away. Suggestions turn moves,
// abilities, types, regions and Open/Taken status into chips (all ANDed).
// Picking a Pokémon suggestion opens its detail sheet.
import { esc } from './html.js';
import { CONFIG } from '../config.js';
import { suggest, applySuggestion, removeChip, isActive, chipCount } from '../state/filter.js';
import { detailHash } from '../router.js';
import { nameColor } from '../state/board.js';

const KIND_LABEL = { pokemon: 'Pokémon', move: 'Move', ability: 'Ability', type: 'Type', region: 'Region', status: 'Status' };

export function createSearch(root, { model, index, board, getFilter, setFilter }) {
  root.innerHTML = `
    <div class="search">
      <div class="search-box">
        <svg class="search-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>
        <input type="search" id="q" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
          placeholder="Pokémon, move, ability, type…" aria-label="Search Pokémon, moves, abilities, types or regions"
          role="combobox" aria-expanded="false" aria-controls="sugg" aria-autocomplete="list">
        <button type="button" class="search-clear" aria-label="Clear search and filters" hidden>✕</button>
      </div>
      <ul id="sugg" class="sugg" role="listbox" aria-label="Suggestions" hidden></ul>
    </div>
    <div class="chips" aria-label="Active filters"></div>
    <p class="result-line" aria-live="polite" hidden></p>`;

  const input = root.querySelector('#q');
  const list = root.querySelector('#sugg');
  const chipsEl = root.querySelector('.chips');
  const clearBtn = root.querySelector('.search-clear');
  const resultLine = root.querySelector('.result-line');
  let items = [];
  let active = -1;
  let typingTimer;

  function showSuggestions() {
    items = suggest(input.value, getFilter(), index, model, board);
    active = -1;
    if (!items.length || document.activeElement !== input) return hideSuggestions();
    let lastKind = '';
    list.innerHTML = items.map((s, i) => {
      const head = s.kind !== lastKind ? `<li class="sugg-h" role="presentation">${KIND_LABEL[s.kind]}</li>` : '';
      lastKind = s.kind;
      return `${head}<li role="option" id="sugg-${i}" class="sugg-i k-${s.kind}" data-i="${i}" aria-selected="false">
        <span class="sugg-l">${esc(s.label)}</span>${s.detail ? `<span class="sugg-d">${esc(s.detail)}</span>` : ''}</li>`;
    }).join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }
  function hideSuggestions() {
    list.hidden = true; items = []; active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function highlight(i) {
    active = i;
    list.querySelectorAll('.sugg-i').forEach(li => li.setAttribute('aria-selected', String(+li.dataset.i === i)));
    if (i >= 0) {
      input.setAttribute('aria-activedescendant', `sugg-${i}`);
      list.querySelector(`#sugg-${i}`)?.scrollIntoView({ block: 'nearest' });
    }
  }
  function choose(i) {
    const s = items[i];
    if (!s) return;
    if (s.kind === 'pokemon') {
      hideSuggestions();
      input.blur();
      location.hash = detailHash(s.value);
      return;
    }
    setFilter(applySuggestion(getFilter(), s));
    input.value = '';
    showSuggestions();
  }

  input.addEventListener('input', () => {
    showSuggestions();
    clearTimeout(typingTimer);
    // Short debounce so the list isn't rebuilt on every keystroke.
    typingTimer = setTimeout(() => setFilter({ ...getFilter(), q: input.value }), 120);
  });
  input.addEventListener('focus', showSuggestions);
  input.addEventListener('blur', () => setTimeout(hideSuggestions, 150));
  input.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown' && items.length) { ev.preventDefault(); highlight((active + 1) % items.length); }
    else if (ev.key === 'ArrowUp' && items.length) { ev.preventDefault(); highlight((active - 1 + items.length) % items.length); }
    else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (active >= 0) choose(active);
      else { clearTimeout(typingTimer); setFilter({ ...getFilter(), q: input.value }); hideSuggestions(); input.blur(); }
    } else if (ev.key === 'Escape') { hideSuggestions(); }
  });
  // pointerdown (not click) so choosing happens before the input loses focus.
  list.addEventListener('pointerdown', ev => {
    const li = ev.target.closest('.sugg-i');
    if (!li) return;
    ev.preventDefault();
    choose(+li.dataset.i);
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    setFilter({ q: '', moves: [], abilities: [], types: [], region: null, status: null });
    input.focus();
  });
  chipsEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-rm]');
    if (b) { setFilter(removeChip(getFilter(), b.dataset.rm, b.dataset.v)); return; }
    if (ev.target.closest('[data-clear-all]')) clearBtn.click();
  });

  // Re-draw chips and the clear button from the current filter.
  function sync(resultCount) {
    const f = getFilter();
    if (document.activeElement !== input && input.value !== f.q) input.value = f.q;
    clearBtn.hidden = !isActive(f);
    const chip = (kind, value, label, extra = '') =>
      `<span class="fchip k-${kind}"${extra}><span class="fchip-k">${KIND_LABEL[kind]}</span>${esc(label)}
        <button type="button" data-rm="${kind}" data-v="${esc(value)}" aria-label="Remove ${esc(KIND_LABEL[kind])} ${esc(label)}">✕</button></span>`;
    const chips = [
      ...f.types.map(t => chip('type', t, t, ` style="--tc:${CONFIG.typeColors[t]}"`)),
      ...(f.region ? [chip('region', f.region, CONFIG.regions[f.region - 1])] : []),
      ...f.abilities.map(a => chip('ability', a, a)),
      ...f.moves.map(m => chip('move', m, m)),
      ...(f.status ? [chip('status', '', f.status.kind === 'open' ? 'Open only' : `Taken by ${f.status.name}`,
        f.status.kind === 'taken' ? ` style="--nc:${nameColor(f.status.name)}"` : '')] : []),
    ];
    chipsEl.innerHTML = chips.join('') + (chipCount(f) > 1 ? '<button type="button" class="clear-all" data-clear-all>Clear all</button>' : '');
    chipsEl.hidden = !chips.length;
    if (isActive(f) && resultCount != null) {
      resultLine.hidden = false;
      resultLine.textContent = resultCount ? `${resultCount} Pokémon match` : 'No Pokémon match. Try removing a filter.';
    } else resultLine.hidden = true;
  }

  return { sync, focus: () => input.focus() };
}
