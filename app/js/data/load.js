// load.js — fetch the three JSON files with fallback URLs, a timeout,
// and a last-known-good cache. No knowledge of the data's shape lives here.
import { CONFIG, urlsFor } from '../config.js';

export class DataLoadError extends Error {
  constructor(file, attempts) {
    super(`Could not load ${file}`);
    this.name = 'DataLoadError';
    this.file = file;
    this.attempts = attempts; // [{url, reason}]
  }
}

const storage = (() => {
  try { const s = globalThis.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; }
  catch { return null; } // private mode, Node, etc. -> just no cache
})();

async function fetchWithTimeout(url, ms, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    try { return await res.json(); } catch { throw new Error('response was not valid JSON'); }
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? `timed out after ${ms / 1000}s` : e.message);
  } finally { clearTimeout(timer); }
}

// Returns { data, url, fromCache, cachedAt }
export async function loadFile(key, path, { cfg = CONFIG, fetchImpl = globalThis.fetch } = {}) {
  const cacheKey = cfg.cacheKeyPrefix + path.replace('{regulationId}', cfg.regulationId);
  const attempts = [];
  for (const url of urlsFor(path, cfg)) {
    try {
      const data = await fetchWithTimeout(url, cfg.fetchTimeoutMs, fetchImpl);
      if (storage) {
        try { storage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data })); }
        catch { /* quota full: fine, we just won't have an offline copy */ }
      }
      return { data, url, fromCache: false, cachedAt: null };
    } catch (e) {
      attempts.push({ url, reason: e.message });
    }
  }
  const cached = storage && storage.getItem(cacheKey);
  if (cached) {
    try {
      const { savedAt, data } = JSON.parse(cached);
      return { data, url: null, fromCache: true, cachedAt: new Date(savedAt), attempts };
    } catch { /* corrupt cache: fall through to error */ }
  }
  throw new DataLoadError(key, attempts);
}

// Load everything in parallel. Rejects with the first DataLoadError.
export async function loadAll(opts = {}) {
  const cfg = opts.cfg || CONFIG;
  const [dex, moves, regulation] = await Promise.all([
    loadFile('Pokédex', cfg.files.dex, opts),
    loadFile('Moves', cfg.files.moves, opts),
    loadFile(`Regulation ${cfg.regulationId.toUpperCase()}`, cfg.files.regulation, opts),
  ]);
  const stale = [dex, moves, regulation].filter(r => r.fromCache);
  return {
    dex: dex.data, moves: moves.data, regulation: regulation.data,
    stale: stale.length ? { oldest: new Date(Math.min(...stale.map(s => +s.cachedAt))) } : null,
  };
}
