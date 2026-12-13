import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { catalog } from './lib/catalog';
import { CheckerPage } from './pages/CheckerPage';
import { MaoChi } from './components/MaoChi';
import { VisitCounter } from './components/VisitCounter';
import { Feedback } from './components/Feedback';
import type { NightlordSelection } from './pages/NightlordPage';
import type { CatalogView } from './pages/CatalogPage';
import type { Page } from './lib/url';
import { parseHash, writeHash } from './lib/url';
import { SiteIcon } from './components/SiteIcon';
import { NightfallBackdrop, WorkspaceAtmosphere } from './components/NightfallBackdrop';

const CatalogPage = lazy(() => import('./pages/CatalogPage').then(m => ({ default: m.CatalogPage })));
const RulesPage = lazy(() => import('./pages/RulesPage').then(m => ({ default: m.RulesPage })));
const HeroesPage = lazy(() => import('./pages/HeroesPage').then(m => ({ default: m.HeroesPage })));
const BossesPage = lazy(() => import('./pages/BossesPage').then(m => ({ default: m.BossesPage })));
const NightlordPage = lazy(() => import('./pages/NightlordPage').then(m => ({ default: m.NightlordPage })));
const WorldPage = lazy(() => import('./pages/WorldPage').then(m => ({ default: m.WorldPage })));
const HollowPage = lazy(() => import('./pages/HollowPage').then(m => ({ default: m.HollowPage })));

// A missing page chunk must not take down navigation or the local checker.
class PageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <div className="warning" role="alert">
        此页暂时无法加载。请检查网络后重试，或返回遗物检测。
        <button type="button" className="btn small" onClick={() => window.location.reload()}>重新加载</button>
      </div>
    );
    return this.props.children;
  }
}

const navigation: { page: Page; label: string }[] = [
  { page: 'check', label: '遗物检测' },
  { page: 'catalog', label: '词条图鉴' },
  { page: 'heroes', label: '角色技能' },
  { page: 'bosses', label: '首领抗性' },
  { page: 'nightlord', label: '夜王推算' },
  { page: 'world', label: '事件地形' },
  { page: 'hollow', label: '大空洞' },
  { page: 'rules', label: '规则更新' },
];

const PAGE_COPY: Record<Exclude<Page, 'check'>, { title: string; description: string }> = {
  catalog: { title: '词条图鉴', description: '按效果、分类与词条池，查找需要的遗物词条。' },
  heroes: { title: '渡夜者档案', description: '角色属性、技能细节与遗物影响，一处查阅。' },
  bosses: { title: '首领抗性', description: '查阅伤害弱点与异常抗性，为下一场战斗准备。' },
  nightlord: { title: '随机夜王推算', description: '汇集两夜线索，缩小最终夜王的范围。' },
  world: { title: '事件与地形', description: '随机事件的应对，以及特殊地形的探索要点。' },
  hollow: { title: '大空洞探索', description: '共鸣结晶、上下城首领与关键点位，分层查看。' },
  rules: { title: '规则与更新', description: '数据口径、检测规则与历次更新，集中查阅。' },
};

export default function App() {
  const [page, setPage] = useState<Page>(() => parseHash(window.location.hash).page);
  const [nightlordSelection, setNightlordSelection] = useState<NightlordSelection>({ first: '', second: '', earth: '', scope: 'all' });
  const main = useRef<HTMLElement>(null);
  const lastCatalog = useRef<CatalogView | null>(null);
  const focusDestination = useRef(false);
  const version = page === 'world' || page === 'hollow'
    ? '探索资料 · 2026.11.02'
    : page === 'heroes' || page === 'bosses'
      ? '参数 v1.03.5 + DLC1'
      : page === 'nightlord'
        ? '模式资料 v1.03.2'
        : catalog.gameVersion;

  useEffect(() => {
    const onHash = () => setPage(parseHash(window.location.hash).page);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const top = page === 'catalog' ? lastCatalog.current?.top ?? 0 : 0;
    window.scrollTo({ top, behavior: 'instant' });
    if (page === 'catalog') lastCatalog.current = null;
    if (focusDestination.current) {
      focusDestination.current = false;
      main.current?.focus({ preventScroll: true });
    }
  }, [page]);

  const navigate = (p: Page) => {
    if (p === page) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    focusDestination.current = true;
    setPage(p);
    // keep current check state when switching back to the checker
    const cur = parseHash(window.location.hash);
    writeHash({ ...cur, page: p });
  };

  return (
    <div className="app-shell" data-scene={page}>
      <WorkspaceAtmosphere key={`atmo-${page}`} />
      <NightfallBackdrop key={`backdrop-${page}`} page={page} />
      <button className="skip-content" onClick={() => main.current?.focus()}>跳转到主要内容</button>
      <header className="site-masthead">
        <button className="site-brand" type="button" onClick={() => navigate('check')} aria-label="黑夜君临玩家工具站首页">
          <SiteIcon name="crest" /><span><strong>黑夜君临</strong><small>NIGHTREIGN</small></span>
        </button>
        <nav className="feature-nav" aria-label="网站功能">
          {navigation.map(item => (
            <button key={item.page} type="button" data-page={item.page} aria-current={page === item.page ? 'page' : undefined} onClick={() => navigate(item.page)}>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="masthead-tools">
          <MaoChi />
        </div>
      </header>
      <main id="site-main" className="site-content" data-page={page} ref={main} tabIndex={-1}>
      {page === 'check' ? (
        <header className="landing-hero">
          <div className="landing-copy">
            <h1>遗物合法性检测</h1>
            <p>核对词条冲突、排列顺序与深夜配对</p>
          </div>
          <span className="landing-version">词条数据　{version}</span>
        </header>
      ) : (
        <div className="page-heading">
          <div><h1>{PAGE_COPY[page].title}</h1><p>{PAGE_COPY[page].description}</p></div>
          <div className="page-data-version">{version}</div>
        </div>
      )}
      {page === 'check' && <CheckerPage />}
      {page !== 'check' && (
        <PageBoundary key={page}>
          <Suspense fallback={<p className="hint" role="status">正在载入资料…</p>}>
            {page === 'catalog' && <CatalogPage lastView={lastCatalog} />}
            {page === 'rules' && <RulesPage />}
            {page === 'heroes' && <HeroesPage />}
            {page === 'bosses' && <BossesPage />}
            {page === 'nightlord' && <NightlordPage selection={nightlordSelection} onChange={setNightlordSelection}/>}
            {page === 'world' && <WorldPage />}
            {page === 'hollow' && <HollowPage />}
          </Suspense>
        </PageBoundary>
      )}
      </main>
      <footer className="workspace-footer">
      <Feedback />
      <VisitCounter />

      <details className="site-notes">
      <summary>非官方工具 · 数据来源与使用说明</summary>
      <div className="disclaimer">
        ⚠ 非官方工具，数据仅供参考。词条合法性以游戏内实际表现为准。查询与检测在本地完成，支持离线；公开浏览量使用第三方联网统计。
      </div>
      <div className="footer">
        数据来源：游戏参数与官方简中文本，以及开源项目{' '}
        <a href="https://github.com/sganggs/nightreign-relic-checker" target="_blank" rel="noreferrer">
          sganggs/nightreign-relic-checker
        </a>
        （授权 MIT / GPL-3.0）。本工具与 FromSoftware / Bandai Namco 无任何关联。
      </div>
      </details>
      </footer>
    </div>
  );
}
