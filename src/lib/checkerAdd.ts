// "一键添加到检测槽位" logic — picks a mode the entry belongs to and merges it
// into the hash-based checker state. Pure & testable.

import type { CatalogEntry, CheckModeKey } from './types';
import type { HashState } from './url';

/** Prefer the most specific mode the entry is drawable in. */
export function suggestMode(e: CatalogEntry): CheckModeKey {
  if (e.normalCurrent) return 'CURRENT_NORMAL';
  if (e.normalLegacy) return 'LEGACY_NORMAL';
  if (e.deepPositive) return 'DEEP_POSITIVE';
  return 'COMPATIBILITY_ONLY';
}

export type CatalogAction =
  | { kind: 'add'; next: HashState }
  | { kind: 'switch'; next: HashState }
  | { kind: 'replace' | 'pair'; choices: HashState[] };

function supports(mode: CheckModeKey, entry: CatalogEntry): boolean {
  switch (mode) {
    case 'CURRENT_NORMAL': return entry.normalCurrent;
    case 'LEGACY_NORMAL': return entry.normalLegacy;
    case 'DEEP_POSITIVE': return entry.deepPositive;
    case 'COMPATIBILITY_ONLY': return true;
  }
}

/** Destructive changes are offered as choices. Only "add" is safe to apply directly. */
export function planAddition(state: HashState, entry: CatalogEntry): CatalogAction {
  const full = state.mode === 'DEEP_POSITIVE' && state.deepFull;
  if (full && entry.deepCurse) {
    const curses = state.curses ?? [null, null, null];
    return {
      kind: 'pair',
      choices: curses.map((_, slot) => ({
        ...state, page: 'check',
        curses: curses.map((id, i) => i === slot ? entry.effectId : id),
      })),
    };
  }

  if (!supports(state.mode, entry)) {
    const occupied = full || state.ids.some(id => id != null) || state.curses?.some(id => id != null);
    return {
      kind: occupied ? 'switch' : 'add',
      next: { page: 'check', mode: suggestMode(entry), ids: [entry.effectId, null, null] },
    };
  }

  const put = (slot: number): HashState => {
    const ids = state.ids.map((id, i) => i === slot ? entry.effectId : id);
    const next: HashState = { ...state, page: 'check', ids };
    // Replacing a positive clears only its old pairing. An already-entered
    // negative on an otherwise empty row belongs to the new positive.
    if (full && state.ids[slot] != null && state.ids[slot] !== entry.effectId) {
      next.curses = state.curses?.map((id, i) => i === slot ? null : id);
    }
    return next;
  };
  const empty = state.ids.findIndex(id => id == null);
  if (empty >= 0) return { kind: 'add', next: put(empty) };
  return { kind: 'replace', choices: state.ids.map((_, slot) => put(slot)) };
}
