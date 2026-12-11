// main.js — start-up and app shell: Browse tree, tab bar, detail sheet.
import { loadAll, DataLoadError } from './data/load.js';
import { buildModel, DataShapeError } from './data/model.js';
import { createTree } from './ui/tree.js';
import { renderDetail } from './ui/detail.js';
import { installSpriteFallbacks } from './ui/sprites.js';
import { esc } from './ui/html.js';
import { loadPrefs, savePrefs } from './state/prefs.js';
import { onRoute, consumeReplace, parseRoute } from './router.js';
import { CONFIG } from './config.js';
import { createBoard } from './state/board.js';
import { encodeBoard, decodeBoard, shareUrl } from './state/share.js';
import { createPicker } from './ui/picker.js';
import { createTaken } from './ui/taken.js';
import { createSearch } from './ui/search.js';
import { buildIndex, emptyFilter, isActive, matchEntry, matchCombo, toQuery, fromQuery, sameFilter } from './state/filter.js';
import { toast } from './ui/toast.js';

const app = document.getElementById('app');
installSpriteFallbacks();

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
      <div class="topbar-search"></div>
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
    <div id="view-taken" class="view" hidden></div>
    <nav class="tabbar" aria-label="Sections">
      <a href="#/browse" data-tab="browse">Browse</a>
      <a href="#/taken" data-tab="taken">Taken</a>
    </nav>
    <div id="sheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" hidden></div>
    <div id="picker"></div>`;

  // --- Board (marks) -----------------------------------------------------------
  const comboOrder = [];
  for (let g = 1; g <= CONFIG.regions.length; g++) for (const t of CONFIG.types) comboOrder.push(`g${g}-${t.toLowerCase()}`);
  const board = createBoard(new Set(comboOrder));
  window.__board = board;
  const picker = createPicker(app.querySelector('#picker'), model, board);
  const onMark = (id, el) => picker.open(id, el);

  async function onShare() {
    const url = shareUrl(encodeBoard(board.snapshot(), comboOrder));
    try {
      if (navigator.share) { await navigator.share({ title: 'Draft board', url }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it to your friends.'); }
    catch { prompt('Copy this link:', url); }
  }

  // Region/Type headers stick just under the top bar, whose height varies by device.
  const topbar = app.querySelector('.topbar');
  new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-h', `${topbar.offsetHeight}px`)).observe(topbar);

  const collapseBtn = app.querySelector('#collapse');
  const syncControls = () => {
    collapseBtn.textContent = tree.anyOpen() ? 'Collapse all' : 'Expand all';
    app.querySelectorAll('[data-order]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.order === prefs.order)));
  };
  // --- Search / filter ------------------------------------------------------------
  const index = buildIndex(model);
  let filter = emptyFilter();
  const treeFilter = () => isActive(filter) ? {
    active: true,
    combo: c => matchCombo(c, filter, board),
    entry: e => matchEntry(e, filter, index),
  } : null;

  const tree = createTree(app.querySelector('#view-browse'), model, {
    order: prefs.order, board, onMark, onChange: () => syncControls(),
    emptyText: 'No Pokémon match. Try removing a filter.',
  });
  const taken = createTaken(app.querySelector('#view-taken'), model, board, { onMark, onShare, getFilter: treeFilter });
  const search = createSearch(app.querySelector('.topbar-search'), {
    model, index, board, getFilter: () => filter, setFilter: f => setFilter(f),
  });

  let lastTab = 'browse';
  const tabHash = tab => { const q = toQuery(filter); return `#/${tab}${q ? '?' + q : ''}`; };

  function setFilter(f, { fromUrl = false } = {}) {
    const changed = !sameFilter(f, filter);
    filter = f;
    if (changed) {
      tree.setFilter(treeFilter());
      taken.render();
    }
    // Keep the current list URL and the tab links in step with the filter (no new history entries).
    app.querySelectorAll('[data-tab]').forEach(a => a.setAttribute('href', tabHash(a.dataset.tab)));
    if (!fromUrl && changed && parseRoute().view === lastTab) history.replaceState(history.state, '', tabHash(lastTab));
    search.sync(lastTab === 'taken' ? taken.count() : tree.count());
    syncControls();
  }

  let currentRoute = null;
  board.subscribe(() => {
    // Status chips (Open only / Taken by) depend on marks, so re-filter in that case.
    if (filter.status) tree.setFilter(treeFilter()); else tree.updateMarks();
    taken.render();
    search.sync(lastTab === 'taken' ? taken.count() : tree.count());
    if (currentRoute?.view === 'detail') renderDetail(sheet, model, currentRoute, detailOpts());
  });
  const detailOpts = () => ({ onClose: closeSheet, board, filter, index });
  syncControls();

  collapseBtn.addEventListener('click', () => (tree.anyOpen() ? tree.collapseAll() : tree.expandAll()));
  app.querySelector('.seg').addEventListener('click', ev => {
    const b = ev.target.closest('[data-order]');
    if (!b || b.dataset.order === prefs.order) return;
    prefs.order = b.dataset.order; savePrefs(prefs);
    tree.setOrder(prefs.order);
    taken.setOrder();
    scrollTo(0, 0);
  });

  let scrollBeforeSheet = 0;
  // How many history entries the sheet has added since leaving the list, so
  // Close can step back to the list instead of to the previous Pokémon.
  let detailDepth = 0;
  const sheet = app.querySelector('#sheet');
  const closeSheet = () => {
    if (detailDepth > 0) history.go(-detailDepth);
    else location.hash = tabHash(lastTab);  // opened directly from a shared link
  };

  onRoute(route => {
    if (route.view === 'share') {
      // Replace this phone's board with exactly what the link contains (Undo for a few seconds).
      const res = decodeBoard(route.payload, comboOrder);
      location.replace('#/taken');
      if (res.error) { toast(res.error, { ms: 6000 }); return; }
      const before = board.snapshot();
      board.replace(res.board);
      const taken = Object.keys(board.marks).length;
      toast(`Board loaded: ${board.names.length} name${board.names.length === 1 ? '' : 's'}, ${taken} taken combo${taken === 1 ? '' : 's'}.`,
        { action: 'Undo', onAction: () => board.replace(before), ms: 8000 });
      return;
    }
    currentRoute = route;
    if (route.view === 'detail') {
      // Each sheet history entry remembers its depth (history.state), so Back/Forward stay correct.
      const replaced = consumeReplace();
      let depth = history.state?.depth;
      if (depth == null) {
        if (sheet.hidden) { scrollBeforeSheet = scrollY; depth = sheet.dataset.ready ? 1 : 0; }
        else depth = replaced ? detailDepth : detailDepth + 1;
        history.replaceState({ depth }, '');
      } else if (sheet.hidden) {
        scrollBeforeSheet = scrollY;
      }
      detailDepth = depth;
      renderDetail(sheet, model, route, detailOpts());
      sheet.hidden = false;
      document.body.classList.add('sheet-open');
      return;
    }
    sheet.dataset.ready = '1';
    detailDepth = 0;
    const wasOpen = !sheet.hidden;
    sheet.hidden = true;
    document.body.classList.remove('sheet-open');
    lastTab = route.view;
    // A list URL with filter params (shared link, Back/Forward) sets the filter.
    const parsed = fromQuery(route.query, index);
    if (!sameFilter(parsed.filter, filter)) {
      setFilter(parsed.filter, { fromUrl: true });
      if (parsed.ignored.length) toast(`Some filters in this link weren't recognised: ${parsed.ignored.join(', ')}.`, { ms: 6000 });
    } else setFilter(filter, { fromUrl: true });
    for (const t of ['browse', 'taken']) {
      app.querySelector(`#view-${t}`).hidden = t !== route.view;
      app.querySelector(`[data-tab="${t}"]`).toggleAttribute('aria-current', t === route.view);
    }
    app.querySelector('.topbar .controls').hidden = route.view !== 'browse';
    search.sync(route.view === 'taken' ? taken.count() : tree.count());
    if (wasOpen) scrollTo(0, scrollBeforeSheet); // come back to the same spot in the list
  });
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
