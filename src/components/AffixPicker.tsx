import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { CatalogEntry } from '../lib/types';
import { filterCandidates, poolOptionsFor } from '../lib/filter';
import { EmptyState } from './EmptyState';
import { Highlight } from './Highlight';
import { PoolFilter } from './PoolFilter';
import { VirtualList } from './VirtualList';
import { getAffix } from '../lib/catalog';
import { useMediaQuery } from '../lib/useMediaQuery';

const ITEM_HEIGHT = 44;
const SLOT_NUMERALS = ['Ⅰ', 'Ⅱ', 'Ⅲ'];

const PAIR_LABELS = {
  pending: '配对负面', required: '请配对负面', unused: '无需负面',
  paired: '已配对负面', invalid: '检查配对负面',
};

interface Props {
  num: number;
  candidates: CatalogEntry[];
  selectedId: number | null;
  takenIds: Set<number>;
  onSelect: (id: number) => void;
  onClear: () => void;
  invalid?: boolean;
  label?: string;
  pairing?: keyof typeof PAIR_LABELS;
  emptyHint?: string;
}

export function AffixPicker({ num, candidates, selectedId, takenIds, onSelect, onClear, invalid, label = '槽位', pairing, emptyHint }: Props) {
  const slotLabel = pairing ? PAIR_LABELS[pairing] : label;
  const listId = useId();
  const dialogId = useId();
  const [recent, setRecent] = useState<number[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('nightreign-affix.recent.v1') ?? '[]');
      return Array.isArray(saved) ? saved.filter((id): id is number => typeof id === 'number' && Number.isSafeInteger(id)).slice(0, 8) : [];
    } catch { return []; }
  });
  const [open, setOpen] = useState(false);
  const compact = useMediaQuery('(max-width: 1024px), (pointer: coarse)');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [pools, setPools] = useState<Set<number>>(() => new Set());
  const [curseOnly, setCurseOnly] = useState(false);
  const [requiresCurseOnly, setRequiresCurseOnly] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pressedBackdrop = useRef(false);

  const selected = selectedId != null ? getAffix(selectedId) : undefined;
  const recentCandidates = recent.flatMap((id) => candidates.find((c) => c.effectId === id) ?? []);

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of candidates) m.set(c.category, (m.get(c.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [candidates]);

  const poolOptions = useMemo(() => poolOptionsFor(candidates), [candidates]);
  const hasCurse = useMemo(() => candidates.some((c) => c.isCurse), [candidates]);
  const hasRequiresCurse = useMemo(() => candidates.some((c) => c.requiresCurse), [candidates]);

  const filtered = useMemo(
    () => filterCandidates(candidates, { query, category, pools, curseOnly, requiresCurseOnly }),
    [candidates, query, category, pools, curseOnly, requiresCurseOnly],
  );

  // The keyboard highlight is reset to -1 by an effect after `filtered` changes;
  // clamp it here so a stale index can never read past the end of the new list.
  const activeIdx = activeIndex >= 0 && activeIndex < filtered.length ? activeIndex : -1;

  const close = useCallback(() => {
    dialogRef.current?.close();
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);
  const commit = useCallback(
    (id: number) => {
      onSelect(id);
      const next = [id, ...recent.filter((n) => n !== id)].slice(0, 8);
      setRecent(next);
      try { localStorage.setItem('nightreign-affix.recent.v1', JSON.stringify(next)); } catch { /* optional history */ }
      close();
    },
    [onSelect, recent, close],
  );

  // The browser puts the dialog above sticky UI and makes the page inert.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    inputRef.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  // reset filters on open
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory('');
    setPools(new Set());
    setCurseOnly(false);
    setRequiresCurseOnly(false);
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('nightreign-affix.recent.v1') ?? '[]');
      if (Array.isArray(saved)) setRecent(saved.filter((id): id is number => typeof id === 'number' && Number.isSafeInteger(id)).slice(0, 8));
    } catch { /* optional history */ }
  }, [open]);

  // clear keyboard highlight whenever the result set changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [filtered]);

  const onInputKeyDown = (e: KeyboardEvent) => {
    if (filtered.length === 0 || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? -1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const idx = activeIndex >= 0 ? activeIndex : 0;
      if (idx < filtered.length && !takenIds.has(filtered[idx].effectId)) commit(filtered[idx].effectId);
    }
  };

  const renderItem = (c: CatalogEntry, index: number) => {
    const disabled = takenIds.has(c.effectId);
    const active = index === activeIdx;
    return (
      <div
        id={`${listId}-${c.effectId}`}
        role="option"
        aria-selected={active}
        aria-disabled={disabled}
        className={`picker-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}`}
        onClick={() => {
          if (!disabled) commit(c.effectId);
        }}
        onMouseMove={() => {
          if (activeIndex !== index) setActiveIndex(index);
        }}
      >
        <span className="picker-entry-copy" title={c.explanation ? `${c.name}：${c.explanation}` : c.name}>
          <span className="n"><Highlight text={c.name} query={query} /></span>
          <span className="e"><Highlight text={c.explanation} query={query} /></span>
        </span>
        <span className="picker-entry-id"><Highlight text={String(c.effectId)} query={query} /></span>
      </div>
    );
  };

  return (
    <div className={`slot${invalid ? ' slot-invalid' : ''}`} data-inscribed={selectedId != null} data-pair={pairing}>
      <button
        ref={triggerRef}
        type="button"
        className={`slot-box${selected ? ' filled' : ''}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={`${slotLabel} ${num}：${selected?.name ?? (selectedId != null ? `未知词条 ${selectedId}` : '未选择')}${invalid ? '，需检查' : ''}`}
      >
        <span className="slot-rune" aria-hidden="true">
          <svg viewBox="0 0 50 50" fill="none" stroke="currentColor" strokeWidth=".8">
            <path d="M25 1 48 25 25 49 2 25Z M25 6 43 25 25 44 7 25Z"/>
            <path d="M25 1 28 7 25 10 22 7Z M25 49 28 43 25 40 22 43Z M2 25 7 23 10 25 7 27Z M48 25 43 23 40 25 43 27Z" fill="currentColor" />
            <path d="M8 15 15 8M35 8 42 15M42 35 35 42M15 42 8 35" />
          </svg>
          {SLOT_NUMERALS[num - 1]}
        </span>
        <span className="slot-content">
          {(label !== '槽位' || invalid) && (
            <span className="slot-label">
              {label !== '槽位' && <span className="slot-label-text">{slotLabel}</span>}
              {invalid && !pairing && <span className="slot-error-label">需检查</span>}
            </span>
          )}
          {selected ? (
            <>
              <span className="affix-heading">
                <span className="affix-name">{selected.name}</span>
                <span className="affix-meta">
                  <span className="affix-id">{selected.effectId}</span>
                  {selected.normalCurrent && <span className="tag">当前池</span>}
                  {selected.normalLegacy && <span className="tag">旧池</span>}
                  {selected.deepPositive && <span className="tag deep">深夜</span>}
                  {selected.isCurse && <span className="tag curse">负面</span>}
                  {selected.requiresCurse && <span className="tag apool">A池·需诅咒</span>}
                </span>
              </span>
              <span className="affix-expl">{selected.explanation || '（无说明）'}</span>
            </>
          ) : (
            <span className="empty-hint">
              {selectedId != null
                ? `未知词条 ${selectedId}，请重新选择`
                : pairing === 'unused' ? '本行留空'
                : pairing === 'required' ? '点击选择同行负面'
                : label === '槽位' ? `点击刻印第 ${num} 枚词条` : '点击刻印词条'}
            </span>
          )}
        </span>
        {selectedId == null && <span className="plus" aria-hidden="true">+</span>}
      </button>
      {selectedId != null && (
        <button
          type="button"
          className="clear"
          title="清除"
          aria-label={`清除${label} ${num}`}
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
        >
          ×
        </button>
      )}

      {open && (
        <dialog
          ref={dialogRef}
          id={dialogId}
          className="picker-pop"
          aria-labelledby={`${dialogId}-title`}
          onCancel={(e) => { e.preventDefault(); close(); }}
          onPointerDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
          onClick={(e) => { if (e.target === e.currentTarget && pressedBackdrop.current) close(); }}
          onKeyDown={(e) => {
            if (e.key !== 'Tab') return;
            const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input, select'));
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
          }}
        >
          <div className="picker-panel">
            <div className="picker-head">
              <div className="picker-topline">
                <h2 className="picker-title" id={`${dialogId}-title`}>选择第 {num} 枚词条{label !== '槽位' && <small>{label}</small>}</h2>
                <button type="button" className="picker-close" onClick={close} aria-label="关闭词条选择">
                  ×
                </button>
              </div>
              <div className="picker-search">
                <input
                  ref={inputRef}
                  className="input"
                  placeholder="搜索名称 / 效果 / ID…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKeyDown}
                  role="combobox"
                  aria-label="搜索词条名称、效果或 ID"
                  aria-expanded
                  aria-autocomplete="list"
                  aria-controls={filtered.length ? listId : undefined}
                  aria-activedescendant={activeIdx >= 0 ? `${listId}-${filtered[activeIdx].effectId}` : undefined}
                />
                {query && <button className="btn ghost small" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="清空搜索">清空</button>}
              </div>
              <div className="picker-filters">
                <select className="input filter-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="按分类筛选">
                  <option value="">全部分类</option>
                  {categories.map(([cat, count]) => (
                    <option key={cat} value={cat}>
                      {cat}（{count}）
                    </option>
                  ))}
                </select>
                <PoolFilter options={poolOptions} selected={pools} onChange={setPools} />
                {hasCurse && (
                  <button type="button" className={`tag-btn${curseOnly ? ' active' : ''}`} aria-pressed={curseOnly} onClick={() => setCurseOnly((v) => !v)}>
                    负面
                  </button>
                )}
                {hasRequiresCurse && (
                  <button type="button" className={`tag-btn${requiresCurseOnly ? ' active' : ''}`} aria-pressed={requiresCurseOnly} onClick={() => setRequiresCurseOnly((v) => !v)}>
                    需诅咒
                  </button>
                )}
              </div>
            </div>
            {!query && recentCandidates.length > 0 && <div className="recent-picks"><span>最近使用</span>{recentCandidates.slice(0, 4).map((c) => <button key={c.effectId} className="btn ghost small" disabled={takenIds.has(c.effectId)} onClick={() => commit(c.effectId)}>{c.name}</button>)}</div>}
            <div className="picker-count" role="status">共 {filtered.length} 条</div>
            {filtered.length === 0 ? (
              <div className="picker-empty"><EmptyState icon="◇" title={emptyHint ? '没有可搭配词条' : '无匹配词条'} hint={emptyHint ?? '试试清空搜索或调整筛选条件'} /></div>
            ) : (
              <VirtualList
                className="picker-list"
                id={listId}
                role="listbox"
                ariaLabel="词条列表"
                items={filtered}
                itemHeight={ITEM_HEIGHT}
                wrapRows={compact}
                activeIndex={activeIdx}
                getKey={(c) => c.effectId}
                renderItem={renderItem}
              />
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
