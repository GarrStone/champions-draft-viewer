// picker.js — bottom sheet for marking a combo: pick a name, mark it open,
// or type a new name and add + mark it in one tap.
import { esc, typeChip } from './html.js';
import { nameColor, MAX_NAME_LEN } from '../state/board.js';

export function createPicker(root, model, board) {
  root.className = 'picker';
  root.hidden = true;
  let comboId = null;
  let returnFocus = null;

  function close() {
    root.hidden = true;
    document.body.classList.remove('picker-open');
    comboId = null;
    returnFocus?.focus?.();
  }

  function render() {
    const c = model.combos.get(comboId);
    const current = board.markOf(comboId);
    const mons = c.entryIds.map(id => model.entryById.get(id).name);
    const names = board.names;
    root.innerHTML = `
      <div class="picker-backdrop" data-close></div>
      <div class="picker-panel" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <div class="picker-h">
          <h2 id="picker-title">${esc(c.region)} ${typeChip(c.type)}</h2>
          <button type="button" class="sheet-close" data-close aria-label="Close">✕</button>
        </div>
        <p class="muted picker-mons">${esc(mons.join(', '))}</p>
        ${names.length ? `<p class="picker-label">Taken by</p>
          <div class="picker-names">
            ${names.map(n => `<button type="button" class="name-pick${n === current ? ' current' : ''}" data-pick="${esc(n)}"
                style="--nc:${nameColor(n)}" aria-pressed="${n === current}">
                <span class="dot" aria-hidden="true"></span>${esc(n)}${n === current ? ' <span aria-hidden="true">✓</span>' : ''}</button>`).join('')}
          </div>` : `<p class="picker-hint">Add your name or a friend's to mark this combo as taken.</p>`}
        ${current ? `<button type="button" class="btn-ghost wide" data-open>Mark as open</button>` : ''}
        <form class="picker-add">
          <label class="sr" for="picker-new">New name</label>
          <input id="picker-new" name="name" autocomplete="off" maxlength="${MAX_NAME_LEN}" placeholder="New name…">
          <button type="submit" class="btn">Add &amp; mark</button>
        </form>
        <p class="picker-err" aria-live="polite"></p>
      </div>`;
  }

  root.addEventListener('click', ev => {
    if (ev.target.closest('[data-close]')) return close();
    const pick = ev.target.closest('[data-pick]');
    if (pick) { board.setMark(comboId, pick.dataset.pick); return close(); }
    if (ev.target.closest('[data-open]')) { board.setMark(comboId, null); return close(); }
  });
  root.addEventListener('submit', ev => {
    ev.preventDefault();
    const input = root.querySelector('#picker-new');
    const r = board.addName(input.value);
    if (r.error) { root.querySelector('.picker-err').textContent = r.error; input.focus(); return; }
    board.setMark(comboId, r.name);
    close();
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !root.hidden) close(); });

  return {
    open(id, opener) {
      const c = model.combos.get(id);
      if (!c || !c.entryIds.length) return;
      comboId = id;
      returnFocus = opener || document.activeElement;
      render();
      root.hidden = false;
      document.body.classList.add('picker-open');
      (root.querySelector('.name-pick.current') || root.querySelector('.name-pick') || root.querySelector('#picker-new')).focus({ preventScroll: true });
    },
    close,
    isOpen: () => !root.hidden,
  };
}
