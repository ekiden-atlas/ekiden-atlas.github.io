import {FRESHMEN_2027,FRESHMEN_HIGHLIGHTS,MIYAKOOJI_2026 as race} from '../data/freshmen-2027.js';
import {freshmenRoutes} from './team.js';

export function renderFreshmen(team,{t,E,sourceLink,lang}){
 const {athletes,published,source}=FRESHMEN_2027[team];
 const other=team==='chuo'?'waseda':'chuo';
 const title=team==='chuo'?'freshmenChuo':'freshmenWaseda';
 const ran=athletes.filter(row=>row.leg).length;
 function kyoto(row){
  const school=race.teams[row.school];
  const leg=t('scheduleEntryLeg',{leg:row.leg});
  const place=t('highlightLegRank',{rank:row.rank});
  return `<li class="freshmen-kyoto">
   ${sourceLink(race.results+'#page='+(14+row.leg),t('freshmenMeet2079'))}
   ${row.record?`<span class="tag">${E(t('freshmenRecord'))}</span>`:''}
   <div>${E(leg)} · ${race.km[row.leg]} km <strong>${E(row.time)}</strong> ${E(place)}</div>
   <p>${E(t('freshmenTeamRank',{rank:school.rank}))} · ${E(school.time)}</p>
  </li>`;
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
   ${row.leg||highlights.length?`<ul class="freshmen-highlights">
    ${row.leg?kyoto(row):''}${highlights.map(highlight).join('')}
   </ul>`:''}
   ${row.leg?'':`<p class="freshmen-status">${E(t('freshmenMeet2079'))} · ${E(t(row.reserve?'freshmenReserve':'freshmenUnlisted'))}</p>`}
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
  <div class="section-head"><div>
   <h2 id="freshmen-best">${E(t('freshmenBest'))}</h2>
   <p><time datetime="${race.date}">${race.date}</time> · ${E(t('freshmenRace'))} · ${E(t('freshmenSummary',{total:athletes.length,ran}))}${E(t(title+'Highlight'))}</p>
  </div></div>
  <div class="results-mini">${athletes.map(card).join('')}</div>
  <div class="actions">${sourceLink(race.entries,t('freshmenEntries'))} ${sourceLink(race.results+'#page=11',t('freshmenResults'))}</div>
 </section>`;
}
