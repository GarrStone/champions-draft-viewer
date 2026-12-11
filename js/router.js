// router.js — hash routes (GitHub Pages has no server-side routing).
//   #/browse            Browse tab (default)
//   #/mine              Mine tab
//   #/pokemon/<id>      Detail sheet, shown on top of whichever tab was last open
export function parseRoute(hash = location.hash) {
  const parts = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'pokemon' && parts[1]) return { view: 'detail', id: parts[1] };
  if (parts[0] === 'mine') return { view: 'mine' };
  return { view: 'browse' };
}

export function onRoute(fn) {
  addEventListener('hashchange', () => fn(parseRoute()));
  fn(parseRoute());
}
