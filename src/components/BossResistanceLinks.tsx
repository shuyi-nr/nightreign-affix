import type { BossResistanceTarget } from '../lib/bossLinks';
import { buildHash, readHash } from '../lib/url';

export function BossResistanceLinks({ targets, showLabels = false }: { targets: BossResistanceTarget[]; showLabels?: boolean }) {
  if (!targets.length) return null;
  return <div className="resistance-links">{targets.map(target => <a
    key={target.bossId}
    className="btn ghost small"
    href={buildHash({ ...readHash(), page: 'bosses', bossId: target.bossId, bossNpcId: target.npcId })}
    aria-label={`查看${target.label}`}
  >{showLabels || targets.length > 1 ? `查看${target.label}` : '查看抗性'}<span aria-hidden="true"> →</span></a>)}</div>;
}
