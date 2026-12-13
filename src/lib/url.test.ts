import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildHash, readCheckerState, readHash, recordCheckerEdit, writeHash, type HashState } from './url';

const full: HashState = {
  page: 'check', mode: 'DEEP_POSITIVE', ids: [6630000, 6001400, 6003000],
  deepFull: true, curses: [null, 6820000, null], relicId: 2000012,
};

beforeEach(() => {
  const location = { hash: buildHash(full) };
  const history = {
    state: null as unknown,
    pushState(state: unknown, _title: string, hash?: string) {
      this.state = state;
      if (hash) location.hash = hash;
    },
    replaceState(state: unknown, title: string, hash?: string) {
      this.pushState(state, title, hash);
    },
  };
  vi.stubGlobal('window', { location, history });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('deep checker draft', () => {
  it('keeps pairing in this history entry but omits it from a precheck link', () => {
    recordCheckerEdit({ ...full, deepFull: false });
    expect(readHash()).toEqual({ page: 'check', mode: full.mode, ids: full.ids });
    expect(readCheckerState()).toEqual({ ...full, deepFull: false });
    recordCheckerEdit({ ...readCheckerState(), deepFull: true });
    expect(readHash()).toEqual(full);
  });

  it('preserves unchanged rows when navigating through the catalog', () => {
    recordCheckerEdit({ ...full, deepFull: false });
    writeHash({ ...readHash(), page: 'catalog' });
    writeHash({ ...readHash(), page: 'check', ids: [111, 6001400, 6003000] });
    expect(readCheckerState().curses).toEqual(full.curses);
    writeHash({ ...readHash(), page: 'catalog' });
    writeHash({ ...readHash(), page: 'check', ids: [111, 222, 6003000] });
    expect(readCheckerState().curses).toEqual([null, null, null]);
  });

  it('uses incoming complete links in preference to hidden data', () => {
    recordCheckerEdit({ ...full, deepFull: false });
    const other = { ...full, relicId: 2000002, curses: [null, 6820100, null] };
    window.location.hash = buildHash(other);
    expect(readCheckerState()).toEqual(other);
  });
});
