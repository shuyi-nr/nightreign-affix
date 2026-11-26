import { useEffect, useRef, useState } from 'react';
import { catalog } from './lib/catalog';
import { CheckerPage } from './pages/CheckerPage';
import { CatalogPage } from './pages/CatalogPage';
import { RulesPage } from './pages/RulesPage';
import { MaoChi } from './components/MaoChi';
import { VisitCounter } from './components/VisitCounter';
import { Feedback } from './components/Feedback';
import { HeroesPage } from './pages/HeroesPage';
import { BossesPage } from './pages/BossesPage';
import { NightlordPage, type NightlordSelection } from './pages/NightlordPage';
import { WorldPage } from './pages/WorldPage';
import { HollowPage } from './pages/HollowPage';
import type { Page } from './lib/url';
import { buildHash, parseHash } from './lib/url';
import { SiteIcon } from './components/SiteIcon';
import { NightfallBackdrop, WorkspaceAtmosphere } from './components/NightfallBackdrop';

const navigation: { page: Page; label: string; hint: string }[] = [
  { page: 'check', label: '遗物检测', hint: '互斥、顺序与配对' },
  { page: 'catalog', label: '词条图鉴', hint: '搜索与筛选词条' },
  { page: 'heroes', label: '角色技能', hint: '属性与遗物加成' },
  { page: 'bosses', label: '首领抗性', hint: '伤害与异常弱点' },
  { page: 'nightlord', label: '夜王推算', hint: '用两夜线索推算' },
  { page: 'world', label: '事件地形', hint: '事件应对与地图' },
  { page: 'hollow', label: '大空洞', hint: '结晶与上下城' },
  { page: 'rules', label: '规则更新', hint: '检测口径与日志' },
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

const motionKey = 'nightreign-affix.ambient-motion';

export default function App() {
  const [page, setPage] = useState<Page>(() => parseHash(window.location.hash).page);
  const [nightlordSelection, setNightlordSelection] = useState<NightlordSelection>({ first: '', second: '', earth: '', scope: 'all' });
  const [ambientMotion, setAmbientMotion] = useState(() => {
    try { return localStorage.getItem(motionKey) !== 'off'; } catch { return true; }
  });
  const main = useRef<HTMLElement>(null);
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
    window.scrollTo({ top: 0, behavior: 'instant' });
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
    window.location.hash = buildHash({ ...cur, page: p });
  };
  const toggleAmbientMotion = () => {
    const next = !ambientMotion;
    setAmbientMotion(next);
    try { localStorage.setItem(motionKey, next ? 'on' : 'off'); } catch { /* Optional preference. */ }
  };

  return (
    <div className="app-shell" data-scene={page} data-motion={ambientMotion ? 'on' : 'off'}>
      <WorkspaceAtmosphere key={page} />
      <button className="skip-content" onClick={() => main.current?.focus()}>跳转到主要内容</button>
      <header className="site-masthead">
        <button className="site-brand" type="button" onClick={() => navigate('check')} aria-label="黑夜君临玩家工具站首页">
          <SiteIcon name="check" /><span><strong>黑夜君临</strong><small>玩家工具站</small></span>
        </button>
        <button type="button" className="motion-toggle" aria-pressed={ambientMotion} aria-label="背景动效" title="开关全站氛围动效" onClick={toggleAmbientMotion}>
          <SiteIcon name="spark" /><span>{ambientMotion ? '动效开' : '动效关'}</span>
        </button>
      </header>
      <nav className="feature-nav" aria-label="网站功能">
        {navigation.map(item => (
          <button key={item.page} type="button" data-page={item.page} aria-current={page === item.page ? 'page' : undefined} onClick={() => navigate(item.page)}>
            <span className="feature-nav-label"><SiteIcon name={item.page} /><span>{item.label}</span></span>
            <small>{item.hint}</small>
          </button>
        ))}
      </nav>
      <main id="site-main" className="site-content" data-page={page} ref={main} tabIndex={-1}>
      {page === 'check' ? (
        <section className="landing-hero" aria-labelledby="landing-title">
          <NightfallBackdrop page={page} />
          <div className="landing-copy">
            <h1 id="landing-title">遗物合法性检测</h1>
            <p>核对三条词条的冲突、排序和深夜正负配对。</p>
          </div>
          <span className="landing-version">词条数据 {version}</span>
        </section>
      ) : (
        <div className="page-heading">
          <NightfallBackdrop key={page} page={page} />
          <div><h1>{PAGE_COPY[page].title}</h1><p>{PAGE_COPY[page].description}</p></div>
          <div className="page-data-version"><span>当前数据</span><strong>{version}</strong></div>
        </div>
      )}
      {page === 'check' && <CheckerPage />}
      {page === 'catalog' && <CatalogPage />}
      {page === 'rules' && <RulesPage />}
      {page === 'heroes' && <HeroesPage />}
      {page === 'bosses' && <BossesPage />}
      {page === 'nightlord' && <NightlordPage selection={nightlordSelection} onChange={setNightlordSelection}/>}
      {page === 'world' && <WorldPage />}
      {page === 'hollow' && <HollowPage />}
      </main>
      <MaoChi />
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
