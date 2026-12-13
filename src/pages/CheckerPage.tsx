import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { AffixPicker } from '../components/AffixPicker';
import { RelicSeal } from '../components/RelicSeal';
import { SiteIcon } from '../components/SiteIcon';
import { catalog, getAffix } from '../lib/catalog';
import { CHECK_MODES, MODE_ORDER, validate } from '../lib/engine';
import { exportFavoritesJson, importFavoritesJson, loadFavorites, removeFavorite, renameFavorite, saveFavorite, type SavedBuild } from '../lib/storage';
import type { CatalogEntry, CheckModeKey, CheckResult } from '../lib/types';
import { CheckStatus, IssueKind } from '../lib/types';
import { readCheckerState, recordCheckerEdit, shareUrl } from '../lib/url';
import { copyText } from '../lib/clipboard';
import { buildTextSummary, statusLabel, verdictMessage } from '../lib/summary';
import { useMediaQuery } from '../lib/useMediaQuery';
import { deepRelics, sortPairedRows, validateDeep } from '../lib/deep';
import { compatibleAffixes } from '../lib/compatibleAffixes';

function candidatesFor(mode: CheckModeKey): CatalogEntry[] {
  switch (mode) {
    case 'CURRENT_NORMAL':
      return catalog.all.filter((e) => e.normalCurrent);
    case 'LEGACY_NORMAL':
      return catalog.all.filter((e) => e.normalLegacy);
    case 'DEEP_POSITIVE':
      return catalog.all.filter((e) => e.deepPositive);
    case 'COMPATIBILITY_ONLY':
      return catalog.all;
  }
}

const MODE_DESC: Record<CheckModeKey, string> = {
  CURRENT_NORMAL: '普通大遗物 · 1.03 / 追加内容当前池',
  LEGACY_NORMAL: '普通大遗物 · 1.02 及更早旧池',
  DEEP_POSITIVE: '深夜遗物 · 正面词条预检',
  COMPATIBILITY_ONLY: '只查重复 / 互斥 / 顺序',
};

export function CheckerPage() {
  const initial = useMemo(() => readCheckerState(), []);
  const [mode, setMode] = useState<CheckModeKey>(initial.mode);
  const [ids, setIds] = useState<Array<number | null>>(initial.ids);
  const [deepFull, setDeepFull] = useState(initial.deepFull ?? false);
  const [curses, setCurses] = useState<Array<number | null>>(initial.curses ?? [null, null, null]);
  const [relicId, setRelicId] = useState(initial.relicId ?? deepRelics[0].id);
  const [buildName, setBuildName] = useState('');
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const full = mode === 'DEEP_POSITIVE' && deepFull;
  const [toast, setToast] = useState<string | null>(null);
  const [favs, setFavs] = useState<SavedBuild[]>(() => loadFavorites());
  const fileRef = useRef<HTMLInputElement>(null);
  const compact = useMediaQuery('(max-width: 760px)');
  const toastTimer = useRef<number>();
  const [storageError, setStorageError] = useState('');
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const candidates = useMemo(() => candidatesFor(mode), [mode]);
  const selectedCount = useMemo(() => ids.filter((id) => id != null).length, [ids]);

  const selectedEntries = useMemo(
    () => ids.filter((id): id is number => id != null).map((id) => getAffix(id)).filter((e): e is CatalogEntry => e !== undefined),
    [ids],
  );

  useEffect(() => {
    recordCheckerEdit({ page: 'check', mode, ids, deepFull, curses, relicId });
  }, [mode, ids, deepFull, curses, relicId]);

  // react to browser back/forward
  useEffect(() => {
    const onHash = () => {
      const s = readCheckerState();
      if (s.page !== 'check') return;
      setMode(s.mode);
      setIds(s.ids);
      setDeepFull(s.deepFull ?? false);
      setCurses(s.curses ?? [null, null, null]);
      setRelicId(s.relicId ?? deepRelics[0].id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const result: CheckResult = useMemo(() => {
    if (full) return validateDeep(ids, curses, relicId);
    const unknown = ids.filter((id): id is number => id != null && !getAffix(id));
    if (unknown.length) return { status: CheckStatus.INVALID, message: '存在未知词条，请重新选择', orderedAffixes: [], issues: [{ kind: IssueKind.UNAVAILABLE, title: '不存在的词条', detail: unknown.join('、'), effectIds: unknown }], warnings: [] };
    const affixes = selectedEntries.map((e) => ({
      effectId: e.effectId,
      name: e.name,
      aliases: [],
      category: e.category,
      explanation: e.explanation,
      superposability: e.superposability,
      compatibilityId: e.compatibilityId,
      sortId: e.sortId,
      poolIds: e.poolIds,
      isCurse: e.isCurse,
      requiresCurse: e.requiresCurse,
      popularity: null,
      source: '',
    }));
    return validate(affixes, mode);
  }, [selectedEntries, mode, ids, full, curses, relicId]);

  const setSlot = (index: number, id: number | null) => {
    setIds(prev => prev.map((v, i) => i === index ? id : v));
    // Never attach a hidden negative to a different positive after editing a precheck.
    if (!full && curses[index] != null) setCurses(prev => prev.map((v, i) => i === index ? null : v));
  };

  const clearAll = useCallback(() => { setIds([null, null, null]); setCurses([null, null, null]); setBuildName(''); }, []);

  const takenIds = useMemo(() => {
    const s = new Set<number>();
    for (const id of ids) if (id != null) s.add(id);
    return s;
  }, [ids]);

  const negativeCandidates = useMemo(() => catalog.all.filter((e) => e.deepCurse), []);
  const compatible = useMemo(() => {
    if (!compatibleOnly) return null;
    return compatibleAffixes(mode, ids, candidates, negativeCandidates, full ? { curses, relicId } : undefined);
  }, [compatibleOnly, mode, ids, candidates, negativeCandidates, full, curses, relicId]);
  const noCompatibleHint = '可以清除其他槽位的词条，或关闭自动筛选。';
  const negativeTaken = new Set(curses.filter((id): id is number => id != null));
  // Quantity issues contain every selected ID. Mark pairing errors on the
  // affected negative slot only, retaining all other rule highlights.
  const problemIds = new Set(result.issues.flatMap(issue =>
    full && issue.kind === IssueKind.CURSE_PAIRING ? [] : issue.effectIds));
  // Live conflict highlighting also works before the third positive is chosen.
  for (const a of selectedEntries) for (const b of selectedEntries) {
    if (a !== b && a.compatibilityId !== -1 && a.compatibilityId === b.compatibilityId) { problemIds.add(a.effectId); problemIds.add(b.effectId); }
  }

  const applyOrder = () => {
    const sorted = sortPairedRows(ids, curses);
    setIds(sorted.ids);
    setCurses(sorted.curses);
    showToast(full ? '已按正面词条排序，配对负面随整行一起移动' : '已调整为正确顺序');
  };

  // live pairwise conflict among currently-selected affixes
  const liveConflicts = useMemo(() => {
    const out: string[] = [];
    const seen = new Map<number, CatalogEntry>();
    for (const e of selectedEntries) {
      if (e.compatibilityId !== -1) {
        const prev = seen.get(e.compatibilityId);
        if (prev) out.push(`「${prev.name}」与「${e.name}」互斥（同一互斥池）`);
        else seen.set(e.compatibilityId, e);
      }
    }
    return out;
  }, [selectedEntries]);

  const copyLink = useCallback(() => {
    const url = shareUrl({ page: 'check', mode, ids, deepFull: full, curses, relicId });
    copyText(url).then((ok) => showToast(ok ? '链接已复制，可直接分享复现结果' : '复制失败，请手动复制'));
  }, [mode, ids, full, curses, relicId, showToast]);

  const message = verdictMessage(mode, full, result);
  const copySummary = useCallback(() => {
    const names = ids
      .filter((id): id is number => id != null)
      .map((id) => getAffix(id)?.name)
      .filter((n): n is string => n != null);
    const summary = [
      buildTextSummary(mode, names, result.status, full),
      ...(full ? [
        `深夜完整（三词条）：${deepRelics.find(r => r.id === relicId)?.name ?? relicId}`,
        `逐行负面：${curses.map((id, i) => `第 ${i + 1} 行 ${id == null ? '无' : getAffix(id)?.name ?? id}`).join('；')}`,
      ] : []),
      message,
      ...result.issues.map(issue => issue.detail),
      ...result.warnings.map(warning => warning.detail),
      `复现：${shareUrl({ page: 'check', mode, ids, deepFull: full, curses, relicId })}`,
    ].join('\n');
    copyText(summary).then((ok) =>
      showToast(ok ? '文本摘要已复制' : '复制失败，请手动复制'),
    );
  }, [ids, mode, result, message, full, curses, relicId, showToast]);

  const updateFavorites = useCallback((action: string, change: () => string) => {
    try {
      const feedback = change();
      setFavs(loadFavorites());
      setStorageError('');
      showToast(feedback);
    } catch {
      const error = `${action}失败，浏览器存储不可用或空间不足。`;
      setStorageError(error);
      showToast(error);
    }
  }, [showToast]);

  const doSave = useCallback(() => {
    if (selectedCount < 3) {
      showToast('请先选满三个词条');
      return;
    }
    const names = ids.map((id) => (id == null ? '—' : getAffix(id)?.name ?? String(id))).join(' / ');
    updateFavorites('收藏', () => {
      saveFavorite({ name: buildName.trim() || names, mode, ids: ids.filter((id): id is number => id != null), ...(full ? { deepFull: true, curses, relicId } : {}) });
      return '已收藏到本地';
    });
  }, [ids, mode, selectedCount, showToast, buildName, full, curses, relicId, updateFavorites]);

  const exportFavorites = useCallback(() => {
    let json: string;
    try { json = exportFavoritesJson(); }
    catch { showToast('无法读取本地收藏，导出失败'); return; }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = url;
    a.download = `nightreign-affix-favorites-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('收藏已导出为 JSON 备份文件');
  }, [showToast]);

  const onImportFile = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result ?? '');
        updateFavorites('导入', () => {
          const { imported, skipped } = importFavoritesJson(text);
          return imported > 0
            ? `已导入 ${imported} 条收藏${skipped > 0 ? `，跳过 ${skipped} 条重复` : ''}`
            : '未发现可导入的新收藏';
        });
      };
      reader.onerror = () => showToast('读取文件失败，请重试');
      reader.readAsText(file);
      e.target.value = '';
    },
    [showToast, updateFavorites],
  );

  const status = result.status;
  const statusClass =
    status === CheckStatus.VALID
      ? 'valid'
      : status === CheckStatus.WRONG_ORDER
        ? 'wrong'
        : status === CheckStatus.INVALID
          ? 'invalid'
          : 'incomplete';

  const orderedEntries = result.orderedAffixes.map((a) => getAffix(a.effectId)).filter(Boolean) as CatalogEntry[];

  const actions = (
    <div className="checker-actions">
      <label className="filter-field build-name">
        <SiteIcon name="pen" />
        <input className="input" aria-label="收藏名称（选填）" value={buildName} onChange={(e) => setBuildName(e.target.value)}
          maxLength={80} placeholder="收藏名称（选填）" />
      </label>
      <div className="actions">
        <button className="btn primary" onClick={doSave} disabled={selectedCount < 3}>
          <SiteIcon name="bookmark" />收藏此组合
        </button>
        <button className="btn" onClick={copyLink} disabled={selectedCount < 3}>
          <SiteIcon name="link" />复制分享链接
        </button>
        <button className="btn ghost" onClick={clearAll}>
          <SiteIcon name="reset" />清空
        </button>
      </div>
    </div>
  );

  return (
    <div className="checker-page" data-deep={mode === 'DEEP_POSITIVE'}>
      <div className="engraving">
        <section className="checker-modes" aria-labelledby="check-modes-title">
          <h2 id="check-modes-title">检测口径</h2>
          <div className="mode-selector" role="group" aria-labelledby="check-modes-title" aria-describedby="current-mode-detail">
            {MODE_ORDER.map((key) => (
              <button key={key} type="button" aria-pressed={mode === key} title={MODE_DESC[key]} onClick={() => setMode(key)}>
                <SiteIcon name={key} />
                <span className="mode-title">{full && key === 'DEEP_POSITIVE' ? '深夜完整' : CHECK_MODES[key].title}</span>
                <span className="mode-count">{candidatesFor(key).length} 条候选</span>
              </button>
            ))}
          </div>
          <p className="mode-description" id="current-mode-detail">{full ? '深夜遗物 · 三行正负配对' : MODE_DESC[mode]}</p>
          {mode === 'DEEP_POSITIVE' && <div className="deep-options">
            <label className="deep-toggle">
              <input type="checkbox" checked={deepFull} onChange={(e) => setDeepFull(e.target.checked)} />
              深夜完整检测{!full && '（三词条，逐行正负配对）'}
            </label>
            {full && <>
              <label className="filter-field">遗物类型
                <select className="input" value={relicId} onChange={(e) => setRelicId(Number(e.target.value))}>
                  {!deepRelics.some((r) => r.id === relicId) && <option value={relicId}>未知遗物 {relicId}，请重新选择</option>}
                  {deepRelics.map((r) => <option key={r.id} value={r.id}>{r.name} · ID {r.id}</option>)}
                </select>
              </label>
              <p className="hint">正面限深夜 A/B/C 池。仅「需诅咒」的词条须配对同行负面，其余留空。只支持三词条遗物，不读取存档。</p>
            </>}
          </div>}
        </section>

        <section className="checker-selection" aria-labelledby="check-slots-title">
          <div className="selection-head">
            <h2 id="check-slots-title">遗物铭文</h2>
            <label className="deep-toggle compatible-toggle">
              <input type="checkbox" checked={compatibleOnly} onChange={(e) => setCompatibleOnly(e.target.checked)} aria-describedby={compatibleOnly ? 'compatible-selection-hint' : undefined} />
              只显示可搭配词条
            </label>
          </div>
          {compatibleOnly && <p className="hint" id="compatible-selection-hint">候选随已选词条更新，只显示能凑成完整组合的词条。选满后可一键调整顺序。</p>}
          <div className="slots">
            {ids.map((id, i) => {
              const positiveOptions = compatible?.positive[i] ?? candidates;
              const negativeOptions = compatible?.negative[i] ?? negativeCandidates;
              const current = id == null ? undefined : getAffix(id);
              const negative = curses[i];
              const negativeInvalid = negative != null && (problemIds.has(negative) || !current?.requiresCurse);
              const pairing = negativeInvalid ? 'invalid' : negative != null ? 'paired'
                : !current ? 'pending' : current.requiresCurse ? 'required' : 'unused';
              const negativeEmptyHint = current && !current.requiresCurse
                ? '这条正面词条无需配对负面，请留空。'
                : noCompatibleHint;
              return (
                <div className="paired-row" data-paired={full} key={i}>
                  <AffixPicker
                    num={i + 1}
                    candidates={positiveOptions}
                    selectedId={id}
                    takenIds={takenIds}
                    onSelect={(nextId) => setSlot(i, nextId)}
                    onClear={() => setSlot(i, null)}
                    invalid={id != null && problemIds.has(id)}
                    label={full ? '正面词条' : '槽位'}
                    emptyHint={compatible && positiveOptions.length === 0 ? noCompatibleHint : undefined}
                  />
                  {full && (
                    <AffixPicker
                      num={i + 1}
                      label="配对负面"
                      pairing={pairing}
                      candidates={negativeOptions}
                      selectedId={curses[i]}
                      takenIds={negativeTaken}
                      onSelect={(nextId) => setCurses((prev) => prev.map((v, j) => i === j ? nextId : v))}
                      onClear={() => setCurses((prev) => prev.map((v, j) => i === j ? null : v))}
                      invalid={negativeInvalid}
                      emptyHint={compatible && negativeOptions.length === 0 ? negativeEmptyHint : undefined}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {liveConflicts.length > 0 && (
            <div className="conflict-hint">
              {liveConflicts.map((c, i) => (
                <div key={i}>⚠ {c}</div>
              ))}
            </div>
          )}

          {!compact && actions}
        </section>
      </div>

      <div className="checker-result-column">
        <aside className="checker-result" aria-labelledby="check-result-title">
          <h2 id="check-result-title">判定结果</h2>
          <div className={`verdict ${statusClass}`} tabIndex={0} role="region" aria-label="判定详情">
            <RelicSeal ids={ids} />
            <div className="verdict-body">
              <div className="verdict-reading" role="status">
                <div className="verdict-status">{statusLabel(status, mode, full)}</div>
                <div className="verdict-msg">{message}</div>
                {status === CheckStatus.INCOMPLETE && (
                  <div className="verdict-sub">已刻印 <span>{selectedCount} / 3</span> 枚词条</div>
                )}
              </div>

              <div className="verdict-tools">
                {status === CheckStatus.WRONG_ORDER && <button className="btn primary small" onClick={applyOrder}>一键调整顺序{full ? '（保留配对）' : ''}</button>}
                <button className="btn ghost small" onClick={copySummary}>
                  <SiteIcon name="copy" />复制文本摘要
                </button>
              </div>

              {result.issues.length > 0 && <div className="reasons-label">违规原因</div>}
              {result.issues.map((issue, i) => (
                <div key={i} className={`issue ${issue.kind.toLowerCase()}`}>
                  <div className="issue-title">
                    {issueIcon(issue.kind)}
                    {issue.title}
                  </div>
                  <div className="issue-detail">{issue.detail}</div>
                </div>
              ))}

              {result.warnings.length > 0 && <div className="reasons-label warn">警告提示</div>}
              {result.warnings.map((w, i) => (
                <div key={i} className="warning">
                  <div className="issue-title">⚠ {w.title}</div>
                  <div className="issue-detail">{w.detail}</div>
                </div>
              ))}

              {orderedEntries.length === 3 && (
                <div className="order-strip">
                  <div className="order-label">{status === CheckStatus.INVALID ? '排序参考（排序不能修复内容违规）' : '正确排序'}{full ? '（正负整行配对移动）' : ''}：</div>
                  <div className="order-flow">
                    {orderedEntries.map((e, i) => (
                      <span key={`${i}-${e.effectId}`} style={{ display: 'inline-flex', alignItems: 'center' }}>
                        {i > 0 && <span className="order-arrow">→</span>}
                        <span className="order-chip">
                          <span className="idx">{i + 1}</span>
                          <span className="nm">{e.name}</span>
                          {full && <span className="small muted"> / {getAffix(curses[ids.indexOf(e.effectId)] ?? -1)?.name ?? '无负面'}</span>}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {compact && actions}
      <section className="favs" aria-labelledby="check-favs-title">
        <div className="favs-head">
          <div>
            <h2 id="check-favs-title"><SiteIcon name="archive" />本地收藏 <span>{favs.length}</span></h2>
            <p className="hint">仅保存在此浏览器，可导出备份。</p>
          </div>
          <div className="favs-tools">
            <button className="btn ghost small" onClick={exportFavorites}>
              <SiteIcon name="download" />导出
            </button>
            <button className="btn ghost small" onClick={() => fileRef.current?.click()}>
              <SiteIcon name="upload" />导入
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImportFile} />
          </div>
        </div>
        {storageError && <div className="warning" role="alert">
          {storageError} {selectedCount === 3 && <button className="btn small" onClick={copyLink}>复制当前组合链接</button>}
        </div>}
        {favs.length === 0 ? (
          <p className="favs-empty">尚未收藏组合。选满三条铭文即可收藏。</p>
        ) : (
          favs.map((f) => (
            <div key={f.id} className="fav-item">
              <span className="tag">{CHECK_MODES[f.mode].shortTitle}</span>
              <span className="fav-name">{f.name}</span>
              <span className="fav-ids">{f.ids.join(', ')}</span>
              <span className="spacer" />
              <button className="btn ghost small" onClick={() => {
                const name = window.prompt('收藏的新名称', f.name);
                if (name?.trim()) updateFavorites('改名', () => {
                  renameFavorite(f.id, name);
                  return '已更新收藏名称';
                });
              }}>改名</button>
              <button
                className="btn ghost small"
                onClick={() => {
                  setMode(f.mode);
                  const padded: Array<number | null> = [null, null, null];
                  f.ids.slice(0, 3).forEach((id, i) => (padded[i] = id));
                  setIds(padded);
                  setDeepFull(f.deepFull ?? false);
                  setCurses(f.curses ?? [null, null, null]);
                  setRelicId(f.relicId ?? deepRelics[0].id);
                  setBuildName(f.name);
                }}
              >
                载入
              </button>
              <button
                className="btn ghost small"
                onClick={() => updateFavorites('删除', () => {
                  removeFavorite(f.id);
                  return '已删除收藏';
                })}
              >
                删除
              </button>
            </div>
          ))
        )}
      </section>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function issueIcon(kind: IssueKind): string {
  switch (kind) {
    case IssueKind.DUPLICATE:
      return '≡ ';
    case IssueKind.CONFLICT:
      return '× ';
    case IssueKind.CURSE_PAIRING:
      return '⚠ ';
    case IssueKind.UNAVAILABLE:
      return '◇ ';
  }
}
