import type { Page } from '../lib/url';

const bannerArt: Record<Page, string> = {
  check: 'moon-tide.webp',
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
      <picture>
        {page === 'check' && <source media="(max-width: 760px)" srcSet={`${import.meta.env.BASE_URL}art/moon-tide-small.webp`} />}
        <img className="nightfall-art" src={`${import.meta.env.BASE_URL}art/${bannerArt[page]}`} alt="" decoding="async" />
      </picture>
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
