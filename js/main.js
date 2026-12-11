// main.js — Phase 1 shell: load live data, build the model, show a summary or an error.
// Phases 2+ replace renderSummary() with the Browse/Mine views.
import { CONFIG } from './config.js';
import { loadAll, DataLoadError } from './data/load.js';
import { buildModel, DataShapeError } from './data/model.js';

const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function start() {
  app.innerHTML = '<p class="status">Loading Pokémon data…</p>';
  try {
    const data = await loadAll();
    const model = buildModel(data);
    window.__model = model; // handy for poking around in the browser console
    renderSummary(model, data.stale);
  } catch (e) {
    renderError(e);
    console.error(e);
  }
}

function renderSummary(m, stale) {
  const s = m.stats;
  app.innerHTML = `
    <h1>Champions Draft Dex</h1>
    ${stale ? `<p class="banner">Offline: showing saved data from ${esc(stale.oldest.toLocaleString())}.</p>` : ''}
    <div class="card"><h2>${esc(m.regulationName)}</h2>
      <dl class="stats">
        <dt>Species</dt><dd>${s.species}</dd>
        <dt>List entries</dt><dd>${s.entries}</dd>
        <dt>Combos with Pokémon</dt><dd>${s.combosNonEmpty} / ${s.combosTotal}</dd>
        <dt>Rows (everything open)</dt><dd>${s.rows}</dd>
        <dt>Mega forms</dt><dd>${s.megaForms}</dd>
      </dl></div>
    ${m.warnings.length ? `<div class="card"><h3>Data warnings</h3><ul>${m.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}`;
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

void CONFIG;
start();
