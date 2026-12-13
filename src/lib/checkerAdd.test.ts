import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from './types';
import type { HashState } from './url';
import { planAddition, suggestMode } from './checkerAdd';

function entry(over: Partial<CatalogEntry> & { effectId: number }): CatalogEntry {
  return {
    effectId: over.effectId,
    name: over.name ?? '词条',
    category: over.category ?? '攻击力',
    explanation: over.explanation ?? '',
    superposability: over.superposability ?? '',
    compatibilityId: over.compatibilityId ?? -1,
    sortId: over.sortId ?? over.effectId,
    poolIds: over.poolIds ?? [],
    isCurse: over.isCurse ?? false,
    requiresCurse: over.requiresCurse ?? false,
    normalCurrent: over.normalCurrent ?? true,
    normalLegacy: over.normalLegacy ?? false,
    deepPositive: over.deepPositive ?? false,
    deepCurse: over.deepCurse ?? false,
    searchText: over.searchText ?? '词条',
  };
}

describe('suggestMode', () => {
  it('prefers current → legacy → deep-positive → compatibility-only', () => {
    expect(suggestMode(entry({ effectId: 1, normalCurrent: true }))).toBe('CURRENT_NORMAL');
    expect(suggestMode(entry({ effectId: 2, normalCurrent: false, normalLegacy: true }))).toBe('LEGACY_NORMAL');
    expect(suggestMode(entry({ effectId: 3, normalCurrent: false, deepPositive: true }))).toBe('DEEP_POSITIVE');
    expect(suggestMode(entry({ effectId: 4, normalCurrent: false, deepCurse: true }))).toBe('COMPATIBILITY_ONLY');
  });
});

describe('planAddition', () => {
  it('fills the first empty slot when the mode matches', () => {
    const s: HashState = { page: 'catalog', mode: 'CURRENT_NORMAL', ids: [5, null, null] };
    expect(planAddition(s, entry({ effectId: 10 }))).toEqual({
      kind: 'add', next: { page: 'check', mode: 'CURRENT_NORMAL', ids: [5, 10, null] },
    });
  });

  const deep: HashState = {
    page: 'catalog', mode: 'DEEP_POSITIVE', ids: [6001400, null, null],
    deepFull: true, curses: [6820000, null, null], relicId: 2000012,
  };

  it('keeps shared entries in the active mode and preserves the deep pair', () => {
    const common = entry({ effectId: 6630000, deepPositive: true, normalLegacy: true });
    expect(planAddition(deep, common)).toEqual({
      kind: 'add', next: { ...deep, page: 'check', ids: [6001400, 6630000, null] },
    });
    for (const mode of ['LEGACY_NORMAL', 'COMPATIBILITY_ONLY'] as const) {
      expect(planAddition({ page: 'catalog', mode, ids: [1, null, null] }, common))
        .toMatchObject({ kind: 'add', next: { mode, ids: [1, 6630000, null] } });
    }
  });

  it('offers each replacement explicitly and clears only the replaced pair', () => {
    const state = { ...deep, ids: [5, 6, 7], curses: [1, 2, 3] };
    const action = planAddition(state, entry({ effectId: 10, deepPositive: true }));
    expect(action.kind).toBe('replace');
    if (action.kind !== 'replace') throw Error();
    expect(action.choices).toHaveLength(3);
    expect(action.choices[1]).toMatchObject({ ids: [5, 10, 7], curses: [1, null, 3] });
    expect(state.curses).toEqual([1, 2, 3]);
  });

  it('asks before switching modes and clearing a build', () => {
    const action = planAddition(deep, entry({ effectId: 10 }));
    expect(action).toEqual({ kind: 'switch', next: { page: 'check', mode: 'CURRENT_NORMAL', ids: [10, null, null] } });
  });

  it('offers pairing with any row for a deep negative', () => {
    const action = planAddition(deep, entry({ effectId: 99, normalCurrent: false, deepCurse: true }));
    if (action.kind !== 'pair') throw Error();
    expect(action.choices[2]).toEqual({ ...deep, page: 'check', curses: [6820000, null, 99] });
  });
});
