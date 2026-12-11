// prefs.js — small UI preferences saved on this device (not shared).
import { CONFIG } from '../config.js';

const DEFAULTS = { order: 'region' }; // 'region' = Region > Type, 'type' = Type > Region

export function loadPrefs() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CONFIG.prefsKey) || '{}') }; }
  catch { return { ...DEFAULTS }; }
}

export function savePrefs(prefs) {
  try { localStorage.setItem(CONFIG.prefsKey, JSON.stringify(prefs)); } catch { /* ignore */ }
}
