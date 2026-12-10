// forms.js — decides what each alternate form IS:
//   'mega'     -> shown only in the base entry's detail sheet, never in combos
//   'separate' -> its own list entry (regional forms, Paldean Tauros, Rotom appliances)
//   'switcher' -> same row as the base form, picked in the detail sheet
//   'flag'     -> something the rules don't cover; reported as a warning, treated as switcher
import { CONFIG } from '../config.js';

export function classifyForm(form, baseForm, speciesName, cfg = CONFIG) {
  const F = cfg.fields;
  const name = form[F.formName];
  if (name.startsWith(cfg.megaPrefix)) return { kind: 'mega' };

  const region = Object.keys(cfg.regionalSuffixGen).find(r => name.includes(`-${r}`));
  if (region) return { kind: 'separate', gen: cfg.regionalSuffixGen[region], region };

  if (cfg.splitFormsSpecies.includes(speciesName)) return { kind: 'separate', gen: null };

  if (sameTypes(form[F.types], baseForm[F.types])) return { kind: 'switcher' };
  // Different typing but no rule (e.g. Castform weather forms): keep on one row.
  return { kind: cfg.typeChangingSwitchers?.includes(speciesName) ? 'switcher' : 'flag' };
}

function sameTypes(a, b) {
  return a.length === b.length && a.every(t => b.includes(t));
}

export function formLabel(name, speciesName, isBase, cfg = CONFIG) {
  if (isBase) return cfg.baseFormLabels[speciesName] || speciesName;
  if (cfg.formLabels[name]) return cfg.formLabels[name];
  if (name.startsWith(cfg.megaPrefix)) return name;
  if (name.startsWith(speciesName + '-')) return name.slice(speciesName.length + 1).replace(/-/g, ' ');
  return name;
}
