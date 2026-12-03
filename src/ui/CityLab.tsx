import { useState } from 'react';
import { Compass, Truck, Building2, Plane, FlaskConical, Check, ArrowRight } from './icons';
import { t, money, type TKey } from '../i18n';
import { useGame } from './context';
import { Bar } from './components';
import { PATHS, TECHS, points, completedVentures, startVenture, claimVenture, ventureObjectives, ventureReward, ventureLock, buyResearch, researchCost, researchReason, cityAdvice, type VenturePath, type Pace, type Objective } from '../sim/ventures';
import type { Game } from '../game/game';

function goObjective(g: Game, id: Objective['id']) {
  if (id==='deliveries'||id==='early') g.setPanel('contracts');
  else if(id==='flights') {const d=g.sim.ownedDepots().find(b=>b.airLink)??g.sim.ownedDepots()[0];if(d){g.openOperations(d.id);g.operationsView('air');}}
  else {g.setMode('build');g.setBuildTab(id==='parks'?'services':'homes');}
}
export function CityLab() {
 const g=useGame(),sim=g.sim,v=sim.state.ventures;
 const [pace,setPace]=useState<Pace>('standard');
 const [cancel,setCancel]=useState(false);
 const [feedback,setFeedback]=useState('');
 const active=v.active, completed=completedVentures(v), advice=cityAdvice(sim);
 const icon={freight:Truck,neighborhood:Building2,aviation:Plane};
 const act=(fn:()=>boolean,success:TKey)=>{if(fn()){g.cityLabChanged();setFeedback(t(success));}else setFeedback(t('lab.changed'));};
 const advise=()=>{
  if(advice==='roads'){g.setMode('build');g.setBuildTab('roads');}
  else if(advice==='stock'){const b=sim.state.buildings.find(b=>b.kind==='market'&&b.builtBy==='player'&&(b.stock.processed_food??0)<1);if(b)g.selectAndFocus({type:'building',id:b.id});}
  else if(advice==='fleet')g.setPanel('contracts');
  else if(advice==='homes'){g.setMode('build');g.setBuildTab('homes');}
  else if(advice==='air')goObjective(g,'flights');
 };
 const objectives=(path:VenturePath,p:Pace)=>ventureObjectives(sim,path,p);
 return <div className="city-lab">
  <section className="lab-hero"><div><span className="lab-eyebrow">CARGO DISTRICT · {t('lab.title')}</span><h2>{t(`lab.rank.${Math.min(4,Math.floor(completed/6))}` as TKey)}</h2><p>{t('lab.intro')}</p></div><div className="lab-score"><strong>{completed}<small>/24</small></strong><span>{t('lab.projectsDone')}</span></div><Bar value={completed} max={24} label={t('lab.projectsDone')}/></section>
  <section className="lab-advice"><Compass size={22} aria-hidden/><div><strong>{t('lab.advisor')}</strong><p>{t(`lab.advice.${advice}`)}</p></div>{advice!=='projects'&&<button className="btn small" onClick={advise}>{t('free.go')}<ArrowRight size={14}/></button>}</section>
  <p className="lab-feedback" role="status">{feedback}</p>
  {active ? <section className="lab-active">
   <span className="lab-eyebrow">{t('lab.active')} · {t(`lab.${active.pace}`)}</span>
   <h3>{t(`lab.path.${active.path}`)} · {t('lab.stage',{n:v.ranks[active.path]+1})}</h3>
   <p className="small">{t('lab.countNote')}</p>
   {objectives(active.path,active.pace).map(o=><div className="lab-objective" key={o.id}><div><strong>{t(`lab.obj.${o.id}`)}</strong><span>{Math.min(o.cur,o.target)} / {o.target}</span><Bar value={Math.min(o.cur,o.target)} max={o.target} label={t(`lab.obj.${o.id}`)}/><small>{t(`lab.hint.${o.id}`)}</small></div><button className="btn small" onClick={()=>goObjective(g,o.id)}>{t('free.go')}</button></div>)}
   <p>{t('lab.reward',{cash:money(ventureReward(v.ranks[active.path],active.pace))})}</p>
   <button className="btn primary" disabled={objectives(active.path,active.pace).some(o=>o.cur<o.target)} onClick={()=>act(()=>claimVenture(sim),'lab.claimed')}><Check size={16}/>{t('lab.claim')}</button>
   {!cancel?<button className="btn ghost" onClick={()=>setCancel(true)}>{t('lab.switch')}</button>:<div className="lab-cancel"><p>{t('lab.cancelNote')}</p><button className="btn" onClick={()=>{v.active=null;setCancel(false);g.cityLabChanged();setFeedback(t('lab.cancelled'));}}>{t('lab.confirmCancel')}</button><button className="btn ghost" onClick={()=>setCancel(false)}>{t('common.cancel')}</button></div>}
  </section>:<><h3>{t('lab.choose')}</h3><p className="small muted">{t('lab.paceNote')}</p><div className="lab-paces" role="group" aria-label={t('lab.pace')}>{(['relaxed','standard'] as const).map(p=><button className={`btn ${pace===p?'primary':''}`} key={p} aria-pressed={pace===p} onClick={()=>setPace(p)}>{t(`lab.${p}`)}</button>)}</div>
  <div className="lab-paths">{PATHS.map(path=>{const Icon=icon[path],lock=ventureLock(sim,path);return <section className="lab-path" key={path}><Icon size={26} aria-hidden/><h3>{t(`lab.path.${path}`)}</h3><p>{t(`lab.desc.${path}`)}</p><span className="badge">{v.ranks[path]}/8 · {t('lab.stages')}</span>{v.ranks[path]<8&&<><ul>{objectives(path,pace).map(o=><li key={o.id}>{t(`lab.obj.${o.id}`)}: {o.target}</li>)}</ul><p className="small">{t('lab.reward',{cash:money(ventureReward(v.ranks[path],pace))})}</p></>}<button className="btn primary" disabled={!!lock} onClick={()=>act(()=>startVenture(sim,path,pace),'lab.started')}>{t(lock??'lab.start')}</button>{lock==='lab.needAir'&&<button className="btn ghost" onClick={()=>goObjective(g,'flights')}>{t('lab.openAir')}</button>}</section>})}</div></>}
  <section className="lab-research"><div className="lab-research-heading"><h3><FlaskConical size={20}/>{t('lab.research')}</h3><strong>{t('lab.points',{n:points(v)})}</strong></div><p className="small muted">{t('lab.researchNote')}</p>{TECHS.map(k=>{const c=researchCost(v,k),reason=researchReason(sim,k),n=v.research[k];return <article key={k}><div><strong>{t(`lab.tech.${k}`)} · {n}/3</strong><p>{t(`lab.effect.${k}`,{n:n*(k==='handling'?10:5)})}</p>{n<3&&<small>{t('lab.nextEffect',{n:(n+1)*(k==='handling'?10:5)})} · {t('lab.cost',{n:c.points,cash:money(c.cash)})}</small>}</div><button className="btn" disabled={!!reason} onClick={()=>act(()=>buyResearch(sim,k),'lab.researched')}>{t(reason??'lab.researchAction')}</button></article>})}</section>
 </div>;
}
