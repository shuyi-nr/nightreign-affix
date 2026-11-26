import type { CSSProperties } from 'react';
import type { Page } from '../lib/url';

const bannerArt: Record<Page, string> = {
  check: 'ruined-gate.jpg',
  catalog: 'relic-archive.jpg',
  heroes: 'warrior-vigil.jpg',
  bosses: 'iron-arena.jpg',
  nightlord: 'eclipse.jpg',
  world: 'lost-survey.jpg',
  hollow: 'crystal-hollow.jpg',
  rules: 'sealed-ledger.jpg',
};

const bannerPositions = [
  [30, 65], [34, 88], [42, 20], [49, 71], [53, 47], [58, 86],
  [62, 17], [65, 56], [68, 84], [71, 38], [74, 78], [77, 24],
  [80, 63], [83, 93], [87, 51], [90, 81], [94, 30], [97, 66],
];

// Offset a grid so particles are present across the viewport without forming rows.
const viewportPositions = Array.from({ length: 54 }, (_, index) => {
  const column = index % 9;
  const row = Math.floor(index / 9);
  const left = 1 + 10.8 * column + ((index * 13 + row * 5) % 9);
  const top = 2 + 16.5 * row + (index * 17 % 13);
  return [left, top];
});

function Weather({ positions }: { positions: number[][] }) {
  return (
    <div className="scene-weather">
      <div className="scene-fog" />
      <div className="scene-fog scene-fog-high" />
      {positions.map(([left, top], index) => (
        <i
          key={`${left}-${top}`}
          className="scene-particle"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            '--particle-size': `${[1.5, 3, 2, 3.5, 2.5][index % 5]}px`,
            '--particle-offset': `${(index % 5) * 0.35}s`,
            '--particle-delay': `-${(index * 1.73).toFixed(2)}s`,
            '--particle-sway': `${(index % 4 - 1.5) * 20}px`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function NightfallBackdrop({ page }: { page: Page }) {
  return (
    <div className="nightfall" aria-hidden="true">
      <img className="nightfall-art" src={`${import.meta.env.BASE_URL}art/${bannerArt[page]}`} alt="" decoding="async" />
      <Weather positions={bannerPositions} />
    </div>
  );
}

export function WorkspaceAtmosphere() {
  return (
    <div className="workspace-atmosphere" aria-hidden="true">
      <Weather positions={viewportPositions} />
    </div>
  );
}
