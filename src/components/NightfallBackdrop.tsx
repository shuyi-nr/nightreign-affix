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

export function NightfallBackdrop({ page }: { page: Page }) {
  return (
    <div className="nightfall" aria-hidden="true">
      <img className="nightfall-art" src={`${import.meta.env.BASE_URL}art/${bannerArt[page]}`} alt="" decoding="async" />
    </div>
  );
}

export function WorkspaceAtmosphere() {
  return (
    <div className="workspace-atmosphere" aria-hidden="true">
      <div className="scene-fog" />
      <div className="scene-fog scene-fog-high" />
    </div>
  );
}
