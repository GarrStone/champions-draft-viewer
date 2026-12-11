// main.js — start-up and app shell.
// Phase 2: Browse tree (both orders, collapse/expand all), tab bar, placeholder detail sheet.
import { loadAll, DataLoadError } from './data/load.js';
import { buildModel, DataShapeError } from './data/model.js';
import { createTree } from './ui/tree.js';
import { esc, typeChip } from './ui/html.js';
import { loadPrefs, savePrefs } from './state/prefs.js';
import { onRoute } from './router.js';

const app = document.getElementById('app');

async function start() {
  app.innerHTML = '<p class="status">Loading Pokémon data…</p>';
  let model, data;
  try {
    data = await loadAll();
    model = buildModel(data);
  } catch (e) {
    console.error(e);
    return renderError(e);
  }
  window.__model = model; // handy for poking around in the browser console
  if (model.warnings.length) console.warn('Data warnings:', model.warnings);
  renderShell(model, data.stale);
}

function renderShell(model, stale) {
  const prefs = loadPrefs();
  app.innerHTML = `
    <header class="topbar">
      <div class="topbar-row">
        <h1>Draft Dex <span class="muted">${esc(model.regulationName)}</span></h1>
      </div>
      <div class="topbar-row controls">
        <div class="seg" role="group" aria-label="Group by">
          <button type="button" data-order="region">Region › Type</button>
          <button type="button" data-order="type">Type › Region</button>
        </div>
        <button type="button" class="btn-ghost" id="collapse"></button>
      </div>
    </header>
    ${stale ? `<p class="banner">Offline: showing saved data from ${esc(stale.oldest.toLocaleString())}.</p>` : ''}
    <div id="view-browse" class="view"></div>
    <div id="view-mine" class="view" hidden>
      <div class="card"><h2>Mine</h2><p class="muted">Marks arrive in the next phase. Then this tab will show the combos taken by a chosen name.</p></div>
    </div>
    <nav class="tabbar" aria-label="Sections">
      <a href="#/browse" data-tab="browse">Browse</a>
      <a href="#/mine" data-tab="mine">Mine</a>
    </nav>
    <div id="sheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" hidden></div>`;

  // Region/Type headers stick just under the top bar, whose height varies by device.
  const topbar = app.querySelector('.topbar');
  new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-h', `${topbar.offsetHeight}px`)).observe(topbar);

  const collapseBtn = app.querySelector('#collapse');
  const syncControls = () => {
    collapseBtn.textContent = tree.anyOpen() ? 'Collapse all' : 'Expand all';
    app.querySelectorAll('[data-order]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.order === prefs.order)));
  };
  const tree = createTree(app.querySelector('#view-browse'), model, { order: prefs.order, onChange: () => syncControls() });
  syncControls();

  collapseBtn.addEventListener('click', () => (tree.anyOpen() ? tree.collapseAll() : tree.expandAll()));
  app.querySelector('.seg').addEventListener('click', ev => {
    const b = ev.target.closest('[data-order]');
    if (!b || b.dataset.order === prefs.order) return;
    prefs.order = b.dataset.order; savePrefs(prefs);
    tree.setOrder(prefs.order);
    scrollTo(0, 0);
  });

  let lastTab = 'browse';
  let scrollBeforeSheet = 0;
  const sheet = app.querySelector('#sheet');
  onRoute(route => {
    if (route.view === 'detail') {
      const e = model.entryById.get(route.id);
      scrollBeforeSheet = scrollY;
      renderSheetPlaceholder(sheet, e, model, lastTab);
      sheet.hidden = false;
      document.body.classList.add('sheet-open');
      sheet.querySelector('.sheet-close')?.focus();
      return;
    }
    const wasOpen = !sheet.hidden;
    sheet.hidden = true;
    document.body.classList.remove('sheet-open');
    lastTab = route.view;
    for (const t of ['browse', 'mine']) {
      app.querySelector(`#view-${t}`).hidden = t !== route.view;
      app.querySelector(`[data-tab="${t}"]`).toggleAttribute('aria-current', t === route.view);
    }
    app.querySelector('.topbar .controls').hidden = route.view !== 'browse';
    if (wasOpen) scrollTo(0, scrollBeforeSheet); // come back to the same spot in the list
  });
}

// Phase 4 replaces this with the full detail sheet.
function renderSheetPlaceholder(sheet, e, model, backTab) {
  const back = `#/${backTab}`;
  if (!e) {
    sheet.innerHTML = `<div class="sheet-h"><a class="sheet-close" href="${back}" aria-label="Close">✕</a><h2 id="sheet-title">Not found</h2></div>
      <p class="pad">No Pokémon with that link.</p>`;
    return;
  }
  sheet.innerHTML = `<div class="sheet-h"><a class="sheet-close" href="${back}" aria-label="Close">✕</a>
      <h2 id="sheet-title">${esc(e.name)}</h2></div>
    <div class="pad">
      <p>${e.types.map(typeChip).join(' ')} <span class="muted">#${e.num} · ${esc(model.combos.get(`g${e.gen}-${e.types[0].toLowerCase()}`).region)}</span></p>
      <p class="muted">Forms: ${e.forms.map(f => esc(f.label)).join(', ')}</p>
      ${e.related.length ? `<p class="muted">Related: ${e.related.map(id => `<a href="#/pokemon/${esc(id)}">${esc(model.entryById.get(id).name)}</a>`).join(', ')}</p>` : ''}
      <p class="muted">Stats, abilities and moves arrive in Phase 4.</p>
    </div>`;
}

function renderError(e) {
  let body;
  if (e instanceof DataLoadError) {
    body = `<p>Couldn't download the <b>${esc(e.file)}</b> data, and there's no saved copy on this device.</p>
      <ul>${e.attempts.map(a => `<li><span class="url">${esc(a.url)}</span><br>${esc(a.reason)}</li>`).join('')}</ul>
      <p>Check your connection. If it keeps failing, the file may have moved: check <code>files</code> and <code>regulationId</code> in config.js.</p>`;
  } else if (e instanceof DataShapeError) {
    body = `<p>The data downloaded but isn't in the expected format.</p><p>${esc(e.message)}</p>`;
  } else {
    body = `<p>Something went wrong: ${esc(e.message)}</p>`;
  }
  app.innerHTML = `<div class="card error" role="alert"><h2>Couldn't load the Pokédex</h2>${body}
    <button class="btn" type="button" id="retry">Retry</button></div>`;
  document.getElementById('retry').addEventListener('click', start);
}

start();
