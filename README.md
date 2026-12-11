# Champions Draft Dex

Read-only, mobile-first browser for a Pokémon Champions (generation × type) draft.
Static site for GitHub Pages: no build step, no backend.

## Status
- Phase 1: data layer. Phase 2: Browse tree. Phase 3: detail sheet and sprites.
- Next: Phase 4, marks ("taken by [name]") and the Mine tab.

## Common changes (all in `js/config.js`)
- New regulation (M-E): `regulationId: 'm-e'`.
- Sprite path wrong: edit `sprites.list` / `sprites.detail`. Open `tests/sprite-check.html` on the live site to see which patterns load.
- A JSON field renamed: edit `fields`.

## Sprite IDs
`js/data/sprite-ids.js` maps form names to PokeAPI ids. It is generated from `tools/pokemon.csv`:
run `python tools/build_sprite_ids.py` from the project folder after updating the CSV or dex fixture.

## Tests (from the project folder)
- `node tests/run-node.js`, `node tests/tree.test.js`, `node tests/load.test.js`
- In a browser: `python -m http.server`, then open `/tests/model.test.html` or `/tests/sprite-check.html`.
