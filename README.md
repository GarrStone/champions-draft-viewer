# Champions Draft Dex

A read-only, mobile-first browser for a Pokémon Champions (generation × type) draft. Static site for GitHub Pages: no build step, no backend.

## Status: Phase 1 (data layer) complete
- `index.html` loads the live data and shows a summary or a clear error screen with Retry.
- The Browse, Mine, and detail views are built in Phases 2–4.

## Files
| Path | Purpose |
|---|---|
| `js/config.js` | **The only file to edit** for URLs, branch, regulation ID, JSON field names, form labels, sprites |
| `js/data/load.js` | Fetch with raw → jsDelivr fallback, timeout, last-known-good cache in localStorage |
| `js/data/forms.js` | Form rules: Mega / separate entry / switcher, plus labels |
| `js/data/model.js` | Raw JSON → entries + (gen, type) combos. Pure, no DOM |
| `js/main.js` | App start-up (Phase 1: summary/error screen) |
| `tests/` | Test suite and sample data (`fixtures/`) |

## Common changes
- **New regulation (M-E):** in `js/config.js`, set `regulationId: 'm-e'`.
- **Repo branch is not `main`:** in `js/config.js`, change `repo.branch`.
- **A field gets renamed in the JSON:** in `js/config.js`, change the matching entry in `fields`. If a required field is missing, the app shows which one.

## Running the tests
From the project folder:
- Terminal: `node tests/run-node.js` and `node tests/load.test.js`
- Browser: start a local server (`python -m http.server`), then open `http://localhost:8000/tests/model.test.html`
  (opening the file directly with `file://` won't work, because browsers block ES modules there).

`package.json` exists only so Node treats the `.js` files as modules. GitHub Pages ignores it.

## Legality
`regulations/<id>.json` → `legalPokemon` (species names) filters species. An empty list means everything is legal.
`bannedPokemon` removes specific forms (e.g. a single Mega) while keeping the base species.
