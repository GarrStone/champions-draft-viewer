// taken.js — the Taken tab: manage player names, pick whose combos to show,
// share or clear the board, and a tree of that player's combos.
// The search filter from the top bar also applies here (getFilter).
import { esc } from './html.js';
import { nameColor, MAX_NAME_LEN } from '../state/board.js';
import { createTree } from './tree.js';
import { loadPrefs, savePrefs } from '../state/prefs.js';

export function createTaken(container, model, board, { onMark, onShare, getFilter }) {
  let editing = false;
  let tree = null;

  function selected() {
    const prefs = loadPrefs();
    if (prefs.mineName && board.names.includes(prefs.mineName)) return prefs.mineName;
    return board.names[0] || null;
  }

  function render() {
    const names = board.names;
    const sel = selected();
    const count = n => board.combosOf(n).filter(id => model.combos.get(id)?.entryIds.length).length;
    container.innerHTML = `
      <section class="card players">
        <div class="players-h">
          <h2>Players</h2>
          ${names.length ? `<button type="button" class="btn-ghost small-btn" data-edit aria-pressed="${editing}">${editing ? 'Done' : 'Edit'}</button>` : ''}
        </div>
        ${names.length ? `<p class="muted">Tap a name to see their combos.</p>
          <div class="name-chips">
            ${names.map(n => `<span class="name-chip-wrap">
              <button type="button" class="name-chip" data-sel="${esc(n)}" aria-pressed="${n === sel}" style="--nc:${nameColor(n)}">
                <span class="dot" aria-hidden="true"></span>${esc(n)} <span class="n">${count(n)}</span></button>
              ${editing ? `<button type="button" class="name-remove" data-remove="${esc(n)}" aria-label="Remove ${esc(n)}">✕</button>` : ''}
            </span>`).join('')}
          </div>`
        : `<p class="muted">Add your name and your friends' names. Then tap <b>Open</b> on any combo in Browse to mark who took it.</p>`}
        <form class="add-name">
          <label class="sr" for="mine-new">Add a name</label>
          <input id="mine-new" autocomplete="off" maxlength="${MAX_NAME_LEN}" placeholder="Add a name…">
          <button type="submit" class="btn">Add</button>
        </form>
        <p class="form-err" aria-live="polite"></p>
        <div class="board-actions">
          <button type="button" class="btn" data-share>Share board</button>
          ${names.length ? `<button type="button" class="btn-ghost" data-clear>Clear board</button>` : ''}
        </div>
        <p class="muted small">Sharing sends a link with every name and mark. Opening it replaces the board on that phone.</p>
      </section>
      ${sel ? `<h2 class="mine-title"><span class="dot big" style="--nc:${nameColor(sel)}" aria-hidden="true"></span>${esc(sel)}'s combos</h2>` : ''}
      <div class="mine-tree"></div>`;

    if (sel) {
      const outer = getFilter?.();   // { combo, entry, active } from main.js
      const hasAny = board.combosOf(sel).length > 0;
      tree = createTree(container.querySelector('.mine-tree'), model, {
        order: loadPrefs().order, board, onMark,
        filter: {
          combo: c => board.markOf(c.id) === sel && (!outer?.combo || outer.combo(c)),
          entry: outer?.active ? outer.entry : null,
        },
        emptyText: !hasAny
          ? `${esc(sel)} hasn't taken any combos yet. Tap <b>Open</b> on a combo in Browse to mark it.`
          : `None of ${esc(sel)}'s Pokémon match the current search.`,
      });
    } else tree = null;
  }

  container.addEventListener('click', ev => {
    const t = ev.target;
    if (t.closest('[data-edit]')) { editing = !editing; return render(); }
    const s = t.closest('[data-sel]');
    if (s) { savePrefs({ ...loadPrefs(), mineName: s.dataset.sel }); return render(); }
    const r = t.closest('[data-remove]');
    if (r) {
      const n = r.dataset.remove;
      const k = board.combosOf(n).length;
      if (!k || confirm(`Remove ${n}? Their ${k} combo${k === 1 ? '' : 's'} will become open.`)) board.removeName(n);
      return;
    }
    if (t.closest('[data-share]')) return onShare();
    if (t.closest('[data-clear]')) {
      if (confirm('Clear the whole board? All names and marks on this phone will be removed.')) { editing = false; board.clear(); }
    }
  });
  container.addEventListener('submit', ev => {
    ev.preventDefault();
    const input = container.querySelector('#mine-new');
    const res = board.addName(input.value);
    if (res.error) { container.querySelector('.form-err').textContent = res.error; return; }
    if (!loadPrefs().mineName || res.existed) savePrefs({ ...loadPrefs(), mineName: res.name });
    render();
    container.querySelector('#mine-new')?.focus();
  });

  render();
  return { render, setOrder: () => render(), count: () => tree ? tree.count() : 0 };
}
