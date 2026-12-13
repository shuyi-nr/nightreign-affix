import { type MutableRefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { catalog, getAffix } from '../lib/catalog';
import type { CatalogEntry, ReferenceEntry } from '../lib/types';
import { filterCandidates, poolOptionsFor, type FilterState } from '../lib/filter';
import { copyText } from '../lib/clipboard';
import { planAddition, type CatalogAction } from '../lib/checkerAdd';
import { CHECK_MODES } from '../lib/engine';
import { readHash, writeHash, type HashState } from '../lib/url';
import { Highlight } from '../components/Highlight';
import { PoolFilter } from '../components/PoolFilter';
import { EmptyState } from '../components/EmptyState';

const PAGE = 50;

type Scope = 'drawable' | 'reference';
type Entry = { kind: 'affix'; entry: CatalogEntry } | { kind: 'reference'; entry: ReferenceEntry };

type Pending = {
  entry: CatalogEntry;
  state: HashState;
  action: Exclude<CatalogAction, { kind: 'add' }>;
};

function ConfirmAddition({ pending, close, apply }: {
  pending: Pending;
  close: () => void;
  apply: (next: HashState) => void;
}) {
  const { action, entry, state } = pending;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, [close]);
  const name = (id: number | null | undefined) => id == null ? '空槽' : getAffix(id)?.name ?? id;

  return (
    <dialog className="picker-pop catalog-confirm" ref={dialog} aria-labelledby="add-title"
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="picker-panel">
        <div className="picker-topline">
          <h2 className="picker-title" id="add-title">
            {action.kind === 'switch' ? '切换检测口径' : action.kind === 'pair' ? '选择负面配对行' : '选择替换槽位'}
          </h2>
          <button className="picker-close" type="button" onClick={close} aria-label="关闭">×</button>
        </div>
        <p>{entry.name}</p>
        {action.kind === 'switch' ? <>
          <p className="hint">这条词条不在当前检测范围内。切换到「{CHECK_MODES[action.next.mode].title}」会清空当前组合和配对，已保存的收藏不受影响。</p>
          <button className="btn primary" type="button" onClick={() => apply(action.next)}>切换并添加</button>
        </> : <>
          <p className="hint">{action.kind === 'pair' ? '选择对应的正面词条，已有的同行负面将被替换。'
            : state.deepFull ? '仅替换所选行的正面词条，并清除该行原有配对。' : '三个槽位已满，请选择要替换的词条。'}</p>
          {action.choices.map((next, i) => (
            <button key={i} className="btn catalog-choice" type="button" onClick={() => apply(next)}>
              <span>第 {i + 1} 行　{name(state.ids[i])}</span>
              {state.deepFull && <small>原负面　{name(state.curses?.[i])}</small>}
            </button>
          ))}
        </>}
        <button type="button" className="btn ghost" onClick={close}>取消</button>
      </div>
    </dialog>
  );
}

export interface CatalogView extends FilterState {
  scope: Scope;
  filtersOpen: boolean;
  visible: number;
  top: number;
}

export function CatalogPage({ lastView }: { lastView: MutableRefObject<CatalogView | null> }) {
  const saved = lastView.current;
  const [pending, setPending] = useState<Pending | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(saved?.filtersOpen ?? false);
  const [scope, setScope] = useState<Scope>(saved?.scope ?? 'drawable');
  const [query, setQuery] = useState(saved?.query ?? '');
  const [category, setCategory] = useState(saved?.category ?? '');
  const [pools, setPools] = useState(() => new Set(saved?.pools));
  const [curseOnly, setCurseOnly] = useState(saved?.curseOnly ?? false);
  const [requiresCurseOnly, setRequiresCurseOnly] = useState(saved?.requiresCurseOnly ?? false);
  const [visible, setVisible] = useState(saved?.visible ?? PAGE);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const drawable = useMemo(
    () => filterCandidates(catalog.all, { query, category, pools, curseOnly, requiresCurseOnly }),
    [query, category, pools, curseOnly, requiresCurseOnly],
  );

  const references = useMemo(() => {
    const q = query.trim();
    return catalog.referenceOnly.filter((r) => {
      if (category !== '' && r.type !== category) return false;
      if (q && !(r.name.includes(q) || r.effect.includes(q) || String(r.effectId).includes(q))) return false;
      return true;
    });
  }, [query, category]);

  const results = useMemo<Entry[]>(
    () => (scope === 'drawable' ? drawable.map((e) => ({ kind: 'affix' as const, entry: e })) : references.map((r) => ({ kind: 'reference' as const, entry: r }))),
    [scope, drawable, references],
  );
  const total = results.length;

  const previousResults = useRef(results);
  useEffect(() => {
    if (previousResults.current !== results) setVisible(PAGE);
    previousResults.current = results;
  }, [results]);

  useEffect(() => () => {
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
  }, []);

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    if (scope === 'drawable') {
      for (const e of catalog.all) m.set(e.category, (m.get(e.category) ?? 0) + 1);
    } else {
      for (const r of catalog.referenceOnly) if (r.type) m.set(r.type, (m.get(r.type) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [scope]);

  const poolOptions = useMemo(() => poolOptionsFor(catalog.all), []);
  const hasCurse = useMemo(() => catalog.all.some((c) => c.isCurse), []);
  const hasRequiresCurse = useMemo(() => catalog.all.some((c) => c.requiresCurse), []);

  const copyId = useCallback(
    (id: number) => {
      copyText(String(id)).then((ok) => showToast(ok ? `已复制 ID ${id}` : '复制失败，请手动复制'));
    },
    [showToast],
  );

  const apply = (next: HashState) => {
    lastView.current = { scope, query, category, pools, curseOnly, requiresCurseOnly, filtersOpen, visible, top: window.scrollY };
    setPending(null);
    writeHash(next);
  };

  const addToChecker = (entry: CatalogEntry) => {
    const state = readHash();
    const action = planAddition(state, entry);
    if (action.kind === 'add') apply(action.next);
    else setPending({ entry, state, action });
  };

  const activeFilters = [category, ...(scope === 'drawable'
    ? [pools.size && `${pools.size} 个池`, curseOnly && '负面', requiresCurseOnly && '需诅咒'] : [])]
    .filter(Boolean).join(' · ');

  const switchScope = (s: Scope) => {
    setScope(s);
    setCategory('');
  };

  return (
    <div className="catalog-page">
      <section className="catalog-controls" aria-label="词条筛选">
        <div className="catalog-filters" data-open={filtersOpen}>
          <label className="filter-field catalog-search">
            搜索
            <input className="input" placeholder="例如：物理攻击力 / 血量 / 7000000…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button type="button" className="btn catalog-expand" aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(v => !v)}>
            {filtersOpen ? '收起筛选' : '筛选'}{activeFilters && ` · ${activeFilters}`} {filtersOpen ? '▴' : '▾'}
          </button>
          <div className="filter-field catalog-scope-field">
            <span>范围</span>
            <div className="segmented catalog-scope" role="group" aria-label="查询范围">
              <button type="button" className={scope === 'drawable' ? 'active' : ''} aria-pressed={scope === 'drawable'} onClick={() => switchScope('drawable')}>
                可抽取词条
              </button>
              <button type="button" className={scope === 'reference' ? 'active' : ''} aria-pressed={scope === 'reference'} onClick={() => switchScope('reference')}>
                参考 / 已移除
              </button>
            </div>
          </div>
          <label className="filter-field">
            分类
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">全部分类</option>
              {categories.map(([cat, count]) => (
                <option key={cat} value={cat}>
                  {cat}（{count}）
                </option>
              ))}
            </select>
          </label>
          {scope === 'drawable' && (
            <div className="filter-field">
              <span>来源</span>
              <PoolFilter options={poolOptions} selected={pools} onChange={setPools} />
            </div>
          )}
          {scope === 'drawable' && (hasCurse || hasRequiresCurse) && (
            <div className="catalog-toggles" role="group" aria-label="词条属性">
              {hasCurse && <button type="button" className={`tag-btn${curseOnly ? ' active' : ''}`} aria-pressed={curseOnly} onClick={() => setCurseOnly((v) => !v)}>负面</button>}
              {hasRequiresCurse && <button type="button" className={`tag-btn${requiresCurseOnly ? ' active' : ''}`} aria-pressed={requiresCurseOnly} onClick={() => setRequiresCurseOnly((v) => !v)}>需诅咒</button>}
            </div>
          )}
        </div>
      </section>

      <div className="catalog-count" role="status">
        共 <b>{total}</b> 条
        {scope === 'reference' ? '（参考/已移除词条，不可抽取，仅作资料）' : ''}
      </div>

      {total > 0 ? <ul className="catalog-list" role="list" aria-label="词条目录">
        {results.slice(0, visible).map((row) => (
          <li className="catalog-entry" key={`${row.kind}-${row.entry.effectId}`}>
            <div className="catalog-entry-copy">
              <h2><Highlight text={row.entry.name} query={query} /></h2>
              <p><Highlight text={(row.kind === 'affix' ? row.entry.explanation : row.entry.effect) || '—'} query={query} /></p>
              {row.kind === 'reference' && row.entry.note && <p className="catalog-entry-note">注：{row.entry.note}</p>}
            </div>
            <div className="catalog-entry-meta">
              <span className="catalog-entry-id"><Highlight text={String(row.entry.effectId)} query={query} /></span>
              <span className="catalog-entry-category">{(row.kind === 'affix' ? row.entry.category : row.entry.type) || '—'}</span>
              {row.kind === 'affix' ? <>
                {row.entry.normalCurrent && <span className="pool-badge">当前池</span>}
                {row.entry.normalLegacy && <span className="pool-badge">旧池</span>}
                {row.entry.deepPositive && <span className="pool-badge deep">深夜</span>}
                {row.entry.deepCurse && <span className="pool-badge deep">深夜负面</span>}
                {row.entry.isCurse && <span className="tag curse">负面</span>}
                {row.entry.requiresCurse && <span className="tag apool">A池·需诅咒</span>}
              </> : (
                <span className="tag curse">已移除</span>
              )}
            </div>
            <div className="catalog-entry-actions">
              <button type="button" className="btn ghost small" onClick={() => copyId(row.entry.effectId)}>复制 ID</button>
              {row.kind === 'affix' && <button type="button" className="btn small catalog-add" onClick={() => addToChecker(row.entry)}>添加到检测</button>}
            </div>
          </li>
        ))}
      </ul> : <EmptyState icon="◇" title="无匹配结果" hint="试试调整搜索关键词或筛选条件" />}

      {visible < total && (
        <div className="catalog-more">
          <button className="btn" onClick={() => setVisible((v) => v + PAGE)}>
            加载更多（还有 {total - visible} 条）
          </button>
        </div>
      )}

      {pending && <ConfirmAddition pending={pending} close={() => setPending(null)} apply={apply} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
