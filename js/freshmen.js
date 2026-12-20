import {FRESHMEN_2027,FRESHMEN_HIGHLIGHTS,MIYAKOOJI_2026 as race} from '../data/freshmen-2027.js';
import {freshmenRoutes} from './team.js';

export function renderFreshmen(team,{t,E,sourceLink,lang}){
 const {athletes,published,source}=FRESHMEN_2027[team];
 const other=team==='chuo'?'waseda':'chuo';
 const title=team==='chuo'?'freshmenChuo':'freshmenWaseda';
 const runners=athletes.filter(row=>row.leg).sort((a,b)=>a.leg-b.leg||a.rank-b.rank);
 const others=athletes.filter(row=>!row.leg);
 function result(row){
  if(!row.leg)return `<p class="freshmen-status">${E(t(row.reserve?'freshmenReserve':'freshmenUnlisted'))}</p>`;
  const school=race.teams[row.school];
  const link=sourceLink(race.results+'#page='+(14+row.leg),t('highlightLegRank',{rank:row.rank}));
  return `<div class="freshmen-leg">
    <span>${E(t('scheduleEntryLeg',{leg:row.leg}))} · ${race.km[row.leg]} km</span>
    <strong>${E(row.time)}</strong>
    <span${row.rank===1?' class="tag"':''}>${link}</span>
   </div>
   <p class="freshmen-overall">${E(t('freshmenTeamRank',{rank:school.rank}))} · ${E(school.time)}</p>`;
 }
 function highlight([id,page,event,time,rank]){
  const relay=typeof event==='number';
  const label=relay?t('scheduleEntryLeg',{leg:event}):event==='3000 m SC'?t('freshmenSC'):event;
  const group=id===2065?' · '+t(page===21?'freshmenA':'freshmenSenior'):'';
  const place=rank?t(relay?'highlightLegRank':'freshmenPlace',{rank}):'';
  const url=`https://www.jaaf.or.jp/files/competition/document/${id}-7.pdf#page=${page}`;
  return `<li>${sourceLink(url,t('freshmenMeet'+id)+group)}<div>${E(label)} <strong>${E(time)}</strong> ${E(place)}</div></li>`;
 }
 function card(row){
  const highlights=FRESHMEN_HIGHLIGHTS[row.name]||[];
  return `<article class="result-card">
   <div class="card-top"><h3 lang="ja">${E(row.name)}</h3></div>
   <p lang="ja">${E(row.school)}（${E(row.pref)}）</p>
   <div class="freshmen-mark"><span>5000 m</span><strong>${E(row.mark)}</strong></div>
   ${(row.shortMarks||[]).map(([event,mark])=>`<p>${E(event)} · ${E(mark)}</p>`).join('')}
   ${highlights.length?`<ul class="freshmen-highlights">${highlights.map(highlight).join('')}</ul>`:''}
  </article>`;
 }
 return `<header class="page-intro freshmen-intro" data-freshmen="${team}-${lang}"><div class="wrap">
  <span class="eyebrow">${E(t('freshmenTag'))} · <time datetime="${published}">${published}</time></span>
  <h1>${E(t(title))}</h1>
  <p>${E(t(title+'Intro'))} ${sourceLink(source,t('freshmenAnnouncement'))}</p>
  <div class="actions"><a class="btn btn-sm" href="/${freshmenRoutes[other]}/" data-team-switch="${other}">${E(t(other==='chuo'?'freshmenChuo':'freshmenWaseda'))} →</a>
   <a class="btn btn-sm" href="/schedule/${team==='chuo'?'?team=chuo':''}">${E(t('navSchedule'))} →</a></div>
 </div></header>
 <section class="wrap section freshmen" aria-labelledby="freshmen-best">
  <div class="section-head"><h2 id="freshmen-best">${E(t('freshmenBest'))}</h2></div>
  <div class="results-mini">${athletes.map(card).join('')}</div>
 </section>
 <section class="wrap section freshmen freshmen-relay" aria-labelledby="freshmen-heading">
  <div class="section-head"><div>
   <time class="eyebrow" datetime="${race.date}">${race.date}</time>
   <h2 id="freshmen-heading">${E(t('freshmenRace'))}</h2>
   <p>${E(t('freshmenSummary',{total:athletes.length,ran:runners.length}))}${E(t(title+'Highlight'))}</p>
  </div></div>
  <div class="results-mini">${[...runners,...others].map(row=>`<div class="result-card">
   <div class="card-top"><h3 lang="ja">${E(row.name)}</h3>${row.record?`<span class="tag">${E(t('freshmenRecord'))}</span>`:''}</div>
   <p lang="ja">${E(row.school)}</p>${result(row)}</div>`).join('')}</div>
  <div class="actions">${sourceLink(race.entries,t('freshmenEntries'))} ${sourceLink(race.results+'#page=11',t('freshmenResults'))}</div>
 </section>`;
}
