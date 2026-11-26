import { bosses, type Boss } from './compendium';

export interface BossResistanceTarget { bossId: string; npcId: number; label: string }

// Pattern labels describe encounters; composite encounters link to each member.
// Exact catalog names avoid picking a field enemy with a similar Chinese name.
const encounterMembers: Record<string, string[]> = {
  'Demi-Human Queen and Swordmaster': ['Demi-Human Queen', 'Demi-Human Swordmaster'],
  "Night's Cavalry Duo": ["Night's Cavalry"],
  'Wormface': ['Large Wormface'],
  'DBW & Curseblade': ['Divine Beast Warrior', 'Curseblade'],
  'Demons': ['Demon from Below', 'Demon in Pain'],
  'Death Knights': ['Death Knight'],
  'Tree Sentinel and Royal Cavalrymen': ['Tree Sentinel'],
  'Crucible Knight and Golden Hippopotamus': ['Crucible Knight', 'Golden Hippopotamus'],
  'Draconic Tree Sentinel and Royal Cavalrymen': ['Draconic Tree Sentinel'],
  'Godskin Duo': ['Godskin Apostle', 'Godskin Noble'],
  'Mohg': ['Lord of Blood / Mohg'],
  'Dancing Lion': ['Divine Beast Dancing Lion'],
  'Artorias': ['Knight Artorias'],
};
const lordIds: Record<string, string> = {
  gladius: 'lord-0', adel: 'lord-1', gnoster: 'lord-2', maris: 'lord-3', libra: 'lord-4',
  fulghor: 'lord-5', caligo: 'lord-6', heolstor: 'lord-7', balancers: 'lord-8', dreglord: 'lord-9',
};

function target(boss: Boss, role: string, label: string): BossResistanceTarget | undefined {
  const variant = boss.variants.find(v => v.roles.includes(role) && !v.uncertain)
    ?? boss.variants.find(v => v.roles.includes(role));
  return variant ? { bossId: boss.id, npcId: variant.npcId, label } : undefined;
}

export function nightBossResistanceTargets(encounter: string): BossResistanceTarget[] {
  if (!encounter) return [];
  return (encounterMembers[encounter] ?? [encounter]).flatMap(name => {
    const boss = bosses.find(b => b.group === 'boss' && b.nameEn === name);
    const result = boss && target(boss, 'night', `${boss.nameZh}抗性`);
    return result ? [result] : [];
  });
}

export function nightlordResistanceTargets(key: string): BossResistanceTarget[] {
  const normal = bosses.find(b => b.id === lordIds[key]);
  if (!normal) return [];
  return bosses.filter(b => b.group === 'nightlord' && b.nameZh === normal.nameZh).flatMap(boss => {
    const result = target(boss, 'nightlord', boss.form === '普通' ? '普通抗性' : `${boss.form}抗性`);
    return result ? [result] : [];
  });
}
