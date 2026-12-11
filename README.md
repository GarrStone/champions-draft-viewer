# Champions Draft Dex

Read-only, mobile-first browser for a Pokémon Champions (generation × type) draft.
Static site for GitHub Pages: no build step, no backend.

## Status
- Phase 1: data layer. Phase 2: Browse tree. Phase 3: detail sheet and sprites.
- Phase 4: marks ("taken by [name]"), player names, Taken tab (formerly Mine), share links.
- Phase 5: search + filter chips (moves, abilities, types, region, Open only / Taken by), all ANDed.
- Later: base-stat filters, group sorting, move-property filters.

## Search & filter links
Filters live in the list URL, so a filtered view can be shared:
`#/browse?q=rot&move=trick-room&ability=drought&type=fire&region=hoenn&open` (or `&taken=Sam`).
Move/ability chips match if ANY form (including Megas) has them; the list shows "via Mega Y" when needed.
Rules and URL format: `js/state/filter.js`.

## Board & share links
- The board (names + marks) is saved per device in localStorage (`champdex:board:v1`).
- Share link format: `#/share/1_<names>_<marks>` (see `js/state/share.js`). Opening one replaces
  the board on that phone; an Undo button appears for a few seconds.
- Combo positions in the link depend on the order of `regions` and `types` in config.js.
  If you ever reorder those, bump `SHARE_VERSION` in share.js so old links are rejected instead of misread.

## Common changes (all in `js/config.js`)
- New regulation (M-E): `regulationId: 'm-e'`.
- Sprite path wrong: edit `sprites.list` / `sprites.detail`. Open `tests/sprite-check.html` on the live site to see which patterns load.
- A JSON field renamed: edit `fields`.

## Sprite IDs
`js/data/sprite-ids.js` maps form names to PokeAPI ids. It is generated from `tools/pokemon.csv`:
run `python tools/build_sprite_ids.py` from the project folder after updating the CSV or dex fixture.

## Tests (from the project folder)
- `node tests/run-node.js`, `node tests/tree.test.js`, `node tests/load.test.js`, `node tests/board.test.js`, `node tests/filter.test.js`
- In a browser: `python -m http.server`, then open `/tests/model.test.html` or `/tests/sprite-check.html`.
