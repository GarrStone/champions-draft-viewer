// ============================================================================
// config.js — the ONLY file you should need to edit when the data source,
// regulation, or field names change. Everything else reads from here.
// ============================================================================

export const CONFIG = {
  // --- Data source -----------------------------------------------------------
  repo: { owner: 'Emieeel', name: 'poke-mcp-tool', branch: 'main' },

  // Tried in order. If the first fails (network, 404, bad JSON), the next is used.
  // {owner} {name} {branch} {path} are filled in automatically.
  baseUrls: [
    'https://raw.githubusercontent.com/{owner}/{name}/{branch}/{path}',
    'https://cdn.jsdelivr.net/gh/{owner}/{name}@{branch}/{path}',
  ],

  // When Reg M-E arrives, change this one line.
  regulationId: 'm-d',

  files: {
    dex: 'data/champions-dex.json',
    moves: 'data/champions-moves.json',
    regulation: 'regulations/{regulationId}.json',
  },

  fetchTimeoutMs: 15000,
  cacheKeyPrefix: 'champdex:v1:',     // bump the v-number to discard old caches

  // --- Field names in the JSON (change here if the maintainer renames them) --
  fields: {
    dexRoot: 'pokemon',        // dex file: object of species keyed by slug
    speciesName: 'name',
    dexNum: 'num',
    forms: 'forms',
    formName: 'name',
    types: 'types',
    abilities: 'abilities',
    baseStats: 'baseStats',
    weight: 'weightkg',
    moves: 'moves',            // on species, optionally overridden per form

    movesRoot: 'moves',        // moves file: object keyed by move name

    regLegal: 'legalPokemon',  // regulation: [{name}] species names. Empty = everything legal
    regBanned: 'bannedPokemon',// regulation: [{name}] specific forms (e.g. Megas) excluded
    regMetaName: 'name',
  },

  // --- Generations -----------------------------------------------------------
  // Gen comes from the national dex number ONLY (upper bound of each gen).
  genMaxDex: [151, 251, 386, 493, 649, 721, 809, 905, 1025],
  regions: ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Galar', 'Paldea'],

  // Regional forms are placed in the gen where the region was introduced.
  // Hisui = Gen 8 (Legends: Arceus is a Gen 8 game).
  regionalSuffixGen: { Alola: 7, Galar: 8, Hisui: 8, Paldea: 9 },

  // Species whose non-Mega alternate forms each become their own entry,
  // placed in the species' own gen (Rotom appliances).
  splitFormsSpecies: ['Rotom'],

  // Species whose alternate forms change type but still share ONE row (switcher).
  typeChangingSwitchers: ['Castform'],

  types: ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground',
          'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'],

  megaPrefix: 'Mega ',

  // Colours for type chips and combo headers.
  typeColors: {
    Normal: '#9fa19f', Fire: '#e62829', Water: '#2980ef', Electric: '#fac000', Grass: '#3fa129',
    Ice: '#3dcef3', Fighting: '#ff8000', Poison: '#9141cb', Ground: '#915121', Flying: '#81b9ef',
    Psychic: '#ef4179', Bug: '#91a119', Rock: '#afa981', Ghost: '#704170', Dragon: '#5060e1',
    Dark: '#624d4e', Steel: '#60a1b8', Fairy: '#ef70ef',
  },

  // --- Form switcher labels -------------------------------------------------
  // Label for the BASE form when a species has a switcher (data only has the species name).
  baseFormLabels: {
    Castform: 'Normal', Lycanroc: 'Midday', Squawkabilly: 'Green', Vivillon: 'Meadow',
    Gourgeist: 'Average', Meowstic: 'Male', Indeedee: 'Male', Basculegion: 'Male',
    Toxtricity: 'Amped', Palafin: 'Zero', Morpeko: 'Full Belly', Mimikyu: 'Disguised',
    Maushold: 'Family of Three', Polteageist: 'Phony', Sinistcha: 'Unremarkable',
  },
  // Exact overrides for alternate-form labels. Anything not listed is auto-labelled
  // by stripping the species name: "Lycanroc-Dusk" -> "Dusk", "Toxtricity-Low-Key" -> "Low Key".
  formLabels: {
    'Meowstic-F': 'Female', 'Indeedee-F': 'Female', 'Basculegion-F': 'Female',
    'Maushold-Four': 'Family of Four', 'Vivillon-Pokeball': 'Poké Ball',
    'Tauros-Paldea-Aqua': 'Paldean Aqua', 'Tauros-Paldea-Blaze': 'Paldean Blaze',
    'Tauros-Paldea-Combat': 'Paldean Combat',
  },

  // --- Sprites (PLACEHOLDER — paths not yet verified) ------------------------
  // While null, lists show a placeholder disc with the dex number.
  sprites: {
    list: null,      // e.g. 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{num}.png'
    form: null,      // same idea with {id}; needs formSpriteIds below
    typeIcon: null,
  },
  formSpriteIds: {}, // 'Raichu-Alola': 10100, ... filled in once paths are verified

  // localStorage key for UI preferences (tree order etc.)
  prefsKey: 'champdex:prefs:v1',
};

// Build every candidate URL for a file path.
export function urlsFor(path, cfg = CONFIG) {
  const p = path.replace('{regulationId}', cfg.regulationId);
  return cfg.baseUrls.map(t => t
    .replace('{owner}', cfg.repo.owner).replace('{name}', cfg.repo.name)
    .replace('{branch}', cfg.repo.branch).replace('{path}', p));
}
