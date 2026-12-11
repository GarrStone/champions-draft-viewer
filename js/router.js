// router.js — hash routes (GitHub Pages has no server-side routing).
//   #/browse                         Browse tab (default)
//   #/mine                           Mine tab
//   #/pokemon/<id>                   Detail sheet
//   #/pokemon/<id>?form=<form-slug>  Detail sheet on a specific form (e.g. mega-x)
//   #/share/<board>                  Load a shared board (see state/share.js)
export function parseRoute(hash = location.hash) {
  const raw = hash.replace(/^#\/?/, '');
  if (raw.startsWith('share/')) return { view: 'share', payload: raw.slice(6) }; // decoded by share.js
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(query);
  if (parts[0] === 'pokemon' && parts[1]) return { view: 'detail', id: parts[1], form: params.get('form') };
  if (parts[0] === 'mine') return { view: 'mine' };
  return { view: 'browse' };
}

export const detailHash = (id, formSlug) => `#/pokemon/${encodeURIComponent(id)}${formSlug ? `?form=${encodeURIComponent(formSlug)}` : ''}`;

export function onRoute(fn) {
  addEventListener('hashchange', () => fn(parseRoute()));
  fn(parseRoute());
}

// Navigate without adding a history entry (used by the form switcher).
let replacing = false;
export function replaceHash(hash) { replacing = true; location.replace(hash); }
export function consumeReplace() { const r = replacing; replacing = false; return r; }
