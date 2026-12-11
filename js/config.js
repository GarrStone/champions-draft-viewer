// ============================================================================
// config.js — the ONLY file you should need to edit when the data source,
// regulation, sprite paths, or field names change.
// ============================================================================
import { SPRITE_IDS, GUESSED_SPRITE_KEYS } from './data/sprite-ids.js';

export const CONFIG = {
  // --- Data source -----------------------------------------------------------
  repo: { owner: 'Emieeel', name: 'poke-mcp-tool', branch: 'main' },

  // Tried in order. If the first fails (network, 404, bad JSON), the next is used.
  baseUrls: [
    'https://raw.githubusercontent.com/{owner}/{name}/{branch}/{path}',
    'https://cdn.jsdelivr.net/gh/{owner}/{name}@{branch}/{path}',
  ],

  // When Reg M-E arrives, change this one line.
  regulationId: 'm-d',

  files: {
    dex: 'data/champions-dex.json',
    moves: 'data/champions-moves.json',
    abilities: 'data/champions-abilities.json',
    regulation: 'regulations/{regulationId}.json',
  },

  fetchTimeoutMs: 15000,
  cacheKeyPrefix: 'champdex:v1:',     // bump the v-number to discard old caches

  // --- Field names in the JSON (change here if the maintainer renames them) --
  fields: {
    dexRoot: 'pokemon', speciesName: 'name', dexNum: 'num', forms: 'forms', formName: 'name',
    types: 'types', abilities: 'abilities', baseStats: 'baseStats', weight: 'weightkg', moves: 'moves',
    movesRoot: 'moves',
    abilitiesRoot: 'abilities', abilityEffect: 'effect', abilityIsNew: 'isNew',
    regLegal: 'legalPokemon', regBanned: 'bannedPokemon', regMetaName: 'name',
  },

  // --- Generations -----------------------------------------------------------
  genMaxDex: [151, 251, 386, 493, 649, 721, 809, 905, 1025],
  regions: ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Galar', 'Paldea'],
  regionalSuffixGen: { Alola: 7, Galar: 8, Hisui: 8, Paldea: 9 },
  splitFormsSpecies: ['Rotom'],
  typeChangingSwitchers: ['Castform'],

  types: ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground',
          'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'],
  megaPrefix: 'Mega ',

  typeColors: {
    Normal: '#9fa19f', Fire: '#e62829', Water: '#2980ef', Electric: '#fac000', Grass: '#3fa129',
    Ice: '#3dcef3', Fighting: '#ff8000', Poison: '#9141cb', Ground: '#915121', Flying: '#81b9ef',
    Psychic: '#ef4179', Bug: '#91a119', Rock: '#afa981', Ghost: '#704170', Dragon: '#5060e1',
    Dark: '#624d4e', Steel: '#60a1b8', Fairy: '#ef70ef',
  },

  // --- Form switcher labels --------------------------------------------------
  baseFormLabels: {
    Castform: 'Normal', Lycanroc: 'Midday', Squawkabilly: 'Green', Vivillon: 'Meadow',
    Gourgeist: 'Average', Meowstic: 'Male', Indeedee: 'Male', Basculegion: 'Male',
    Toxtricity: 'Amped', Palafin: 'Zero', Morpeko: 'Full Belly', Mimikyu: 'Disguised',
    Maushold: 'Family of Three', Polteageist: 'Phony', Sinistcha: 'Unremarkable',
  },
  formLabels: {
    'Meowstic-F': 'Female', 'Indeedee-F': 'Female', 'Basculegion-F': 'Female',
    'Maushold-Four': 'Family of Four', 'Vivillon-Pokeball': 'Poké Ball',
  },

  // --- Sprites -----------------------------------------------------------------
  // Each list is tried in order; if an image fails to load, the next URL is used.
  // {key} = PokeAPI id for the form (or dex number), {num} = species dex number.
  // Champions paths come from PokeAPI/sprites .../versions/generation-ix/champions.
  // If a path is wrong, open tests/sprite-check.html to see which patterns load.
  sprites: {
    root: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites',
    list: [
      '{root}/pokemon/versions/generation-ix/champions/icons/{key}.png',
      '{root}/pokemon/{key}.png',
      '{root}/pokemon/{num}.png',
    ],
    detail: [
      '{root}/pokemon/versions/generation-ix/champions/{key}.webp',   // animated
      '{root}/pokemon/versions/generation-ix/champions/{key}.png',
      '{root}/pokemon/other/official-artwork/{key}.png',
      '{root}/pokemon/versions/generation-ix/champions/{num}.webp',
      '{root}/pokemon/other/official-artwork/{num}.png',
    ],
    typeIcon: '{root}/types/generation-ix/scarlet-violet/{typeId}.png',
  },
  // PokeAPI type ids (used for type icon file names).
  typeIds: { Normal: 1, Fighting: 2, Flying: 3, Poison: 4, Ground: 5, Rock: 6, Bug: 7, Ghost: 8, Steel: 9,
             Fire: 10, Water: 11, Grass: 12, Electric: 13, Psychic: 14, Ice: 15, Dragon: 16, Dark: 17, Fairy: 18 },
  spriteIds: SPRITE_IDS,                 // generated from pokemon.csv (js/data/sprite-ids.js)
  guessedSpriteKeys: GUESSED_SPRITE_KEYS,

  prefsKey: 'champdex:prefs:v1',
};

export function urlsFor(path, cfg = CONFIG) {
  const p = path.replace('{regulationId}', cfg.regulationId);
  return cfg.baseUrls.map(t => t
    .replace('{owner}', cfg.repo.owner).replace('{name}', cfg.repo.name)
    .replace('{branch}', cfg.repo.branch).replace('{path}', p));
}
