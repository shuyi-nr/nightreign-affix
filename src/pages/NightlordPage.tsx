import { useMemo } from 'react';
import { filterPatterns, maps, nightNames, nightlords, patterns } from '../lib/compendium';
import { DataSourceNote } from '../components/DataSourceNote';
import { BossResistanceLinks } from '../components/BossResistanceLinks';
import { nightBossResistanceTargets, nightlordResistanceTargets } from '../lib/bossLinks';

const firstOptions=[...new Set(patterns.map(p=>p.night1))].sort();
const secondOptions=[...new Set(patterns.map(p=>p.night2))].sort();
export interface NightlordSelection { first: string; second: string; earth: string; scope: string }
function NightBossSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <div className="night-boss-field"><label className="filter-field">{label}<select className="input" value={value} onChange={e => onChange(e.target.value)}><option value="">未知 / 尚未遇到</option>{options.map(v => <option key={v} value={v}>{nightNames[v] ?? v}</option>)}</select></label><BossResistanceLinks targets={nightBossResistanceTargets(value)} showLabels/></div>;
}
export function NightlordPage({ selection, onChange }: { selection: NightlordSelection; onChange: (selection: NightlordSelection) => void }) {
  const { first, second, earth, scope } = selection;
  const setFirst = (first: string) => onChange({ ...selection, first });
  const setSecond = (second: string) => onChange({ ...selection, second });
  const setEarth = (earth: string) => onChange({ ...selection, earth });
  const setScope = (scope: string) => onChange({ ...selection, scope });
  const matches=useMemo(()=>filterPatterns(first,second,earth,scope),[first,second,earth,scope]);
  const candidates=Object.entries(nightlords).map(([key,lord])=>({key,...lord,records:matches.filter(p=>p.nightlord===key)})).filter(l=>l.records.length);
  const observed=!!(first||second);
  return <div className="compendium-page"><div className="card"><div className="section-eyebrow">随机夜王推算</div><h2>随机夜王 · 候选推算</h2><p className="hint">在夜王被隐藏的远征中，用第一夜和第二夜的主战首领组合反查模式。不要把额外夜首领事件或白天野外首领填进来。</p>
    <div className="selection-grid"><NightBossSelect label="第一夜首领" value={first} options={firstOptions} onChange={setFirst}/><NightBossSelect label="第二夜首领" value={second} options={secondOptions} onChange={setSecond}/><label className="filter-field">地图地形（可选）<select className="input" value={earth} onChange={e=>setEarth(e.target.value)}><option value="">所有地形</option>{Object.entries(maps).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="filter-field">资料范围<select className="input" value={scope} onChange={e=>setScope(e.target.value)}><option value="all">未限定 · 基础与追加内容全部</option><option value="base">仅基础记录 000–319</option><option value="dlc">仅追加内容记录 1000–1199</option></select></label></div>
    <div className="actions"><button className="btn ghost" onClick={()=>onChange({first:'',second:'',earth:'',scope:'all'})}>重置条件</button></div>
  </div>
  <div className="card"><h2>{!observed?'先选择已知的守夜首领':candidates.length===1?'资料范围内只剩一位候选':`当前 ${candidates.length} 位夜王候选`}</h2><p className="hint">匹配 {matches.length} / 520 条模式记录。模式数量不是抽选概率；不将每条模式视为等概率，也不凭空给出百分比。</p>
    {!observed?<p>只知道第一夜也能先缩小范围；第二夜结束后再加入条件。地图变化可进一步排除不匹配的模式。</p>:!matches.length?<div className="warning">当前资料中没有匹配记录。请检查两夜首领、地形及基础／追加内容范围是否选对；也可能是模式资料版本差异。不能据此断言游戏不可能出现该组合。</div>:<div className="prediction-grid">{candidates.map(l=><article className="prediction-card" key={l.key}><span className="section-eyebrow">{l.expedition}</span><h3>{l.name}</h3><p>匹配 <strong>{l.records.length}</strong> 条实际配对记录</p><BossResistanceLinks targets={nightlordResistanceTargets(l.key)} showLabels/><details><summary>查看模式证据</summary><div className="pattern-evidence">{l.records.map(p=><div key={p.id}><code>#{p.id}</code> {maps[p.earth]}<br/><span>{nightNames[p.night1]??p.night1} → {nightNames[p.night2]??p.night2}</span></div>)}</div></details></article>)}</div>}
    <p className="warning">推算只能缩小资料中可能的夜王范围；普通夜王与永夜之王共享模式，无法由这两夜首领判断是否为永夜形态。此工具不读取游戏或存档，地图资料也不替代游戏内最终揭示。</p>
  </div><DataSourceNote patterns/></div>;
}
