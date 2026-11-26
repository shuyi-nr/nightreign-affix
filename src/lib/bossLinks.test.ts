import { describe, expect, it } from 'vitest';
import { bosses, nightlords, patterns } from './compendium';
import { nightBossResistanceTargets, nightlordResistanceTargets } from './bossLinks';
import { buildHash, parseHash } from './url';

describe('nightlord prediction resistance links', () => {
  it('resolves every observed encounter to a real night fight rather than a field variant', () => {
    const names = new Set(patterns.flatMap(p => [p.night1, p.night2]));
    for (const name of names) {
      const targets = nightBossResistanceTargets(name);
      expect(targets.length, name).toBeGreaterThan(0);
      for (const target of targets) {
        const boss = bosses.find(b => b.id === target.bossId)!;
        expect(boss.group).toBe('boss');
        expect(boss.variants.find(v => v.npcId === target.npcId)?.roles, name).toContain('night');
      }
    }
  });
  it('separates members of composite fights instead of guessing one shared resistance', () => {
    for (const [name, ids] of [
      ['Godskin Duo', ['Godskin Apostle@3560', 'Godskin Noble@3570']],
      ['Demi-Human Queen and Swordmaster', ['Demi-Human Queen@4130', 'Demi-Human Swordmaster@5810']],
      ['DBW & Curseblade', ['Divine Beast Warrior@5250', 'Curseblade@5040']],
      ['Demons', ['Demon from Below@7930', 'Demon in Pain@7930']],
      ['Crucible Knight and Golden Hippopotamus', ['Crucible Knight@2500', 'Golden Hippopotamus@5011']],
    ] as const) expect(nightBossResistanceTargets(name).map(t => t.bossId)).toEqual(ids);
    expect(nightBossResistanceTargets('Tree Sentinel and Royal Cavalrymen')[0].label).toBe('大树守卫抗性');
  });
  it('uses ordinary and existing alternate nightlord forms without mixing their parameter rows', () => {
    for (const key of Object.keys(nightlords)) {
      const targets = nightlordResistanceTargets(key);
      expect(targets.length, key).toBeGreaterThan(0);
      for (const target of targets) {
        const boss = bosses.find(b => b.id === target.bossId)!;
        expect(boss.group).toBe('nightlord');
        expect(boss.nameZh).toBe(nightlords[key].name);
        expect(boss.variants.some(v => v.npcId === target.npcId && v.roles.includes('nightlord'))).toBe(true);
      }
    }
    expect(nightlordResistanceTargets('gladius').map(t => t.bossId)).toEqual(['lord-0', 'lord-10']);
    expect(nightlordResistanceTargets('balancers').map(t => t.label)).toEqual(['普通抗性', '救世旗手抗性']);
    expect(nightlordResistanceTargets('dreglord').map(t => t.bossId)).toEqual(['lord-9']);
  });
  it('never redirects unrecognized names to an unrelated default boss', () => {
    expect(nightBossResistanceTargets('')).toEqual([]);
    expect(nightBossResistanceTargets('missing encounter')).toEqual([]);
    expect(nightlordResistanceTargets('missing lord')).toEqual([]);
  });
  it('round-trips every target alongside the existing paired relic selection', () => {
    const relic = parseHash('#/check?mode=DEEP_POSITIVE&ids=1,,3&full=1&curses=4,,6&relic=11');
    const targets = [
      ...[...new Set(patterns.flatMap(p => [p.night1, p.night2]))].flatMap(nightBossResistanceTargets),
      ...Object.keys(nightlords).flatMap(nightlordResistanceTargets),
    ];
    for (const target of targets) {
      const state = { ...relic, page: 'bosses' as const, bossId: target.bossId, bossNpcId: target.npcId };
      expect(parseHash(buildHash(state))).toEqual(state);
      expect(parseHash(buildHash({ ...state, page: 'check' }))).toEqual(relic);
    }
  });
  it('rejects malformed parameter-row IDs and ignores boss parameters on unrelated pages', () => {
    for (const npc of ['-1', 'abc', '75000020x', '1.5', '9007199254740992'])
      expect(parseHash(`#/bosses?boss=lord-0&npc=${npc}`).bossNpcId).toBeUndefined();
    expect(parseHash('#/bosses?npc=75000020').bossNpcId).toBeUndefined();
    expect(parseHash('#/heroes?boss=lord-0&npc=75000020').bossId).toBeUndefined();
  });
});
