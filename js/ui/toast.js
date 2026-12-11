// toast.js — one short message at the bottom of the screen, with an optional action.
import { esc } from './html.js';

let el, timer;
export function toast(message, { action, onAction, ms = 4000 } = {}) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  clearTimeout(timer);
  el.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  el.hidden = false;
  el.querySelector('button')?.addEventListener('click', () => { el.hidden = true; onAction?.(); });
  timer = setTimeout(() => { el.hidden = true; }, ms);
}
