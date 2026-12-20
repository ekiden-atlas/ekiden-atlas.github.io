import {FRESHMEN_2027,FRESHMEN_HIGHLIGHTS,MIYAKOOJI_2026 as race} from '../data/freshmen-2027.js';
import {freshmenRoutes} from './team.js';

export function renderFreshmen(team,{t,E,sourceLink,lang}){
 const {athletes,published,source}=FRESHMEN_2027[team];
 const other=team==='chuo'?'waseda':'chuo';
 const title=team==='chuo'?'freshmenChuo':'freshmenWaseda';
 const ran=athletes.filter(row=>row.leg).length;
 function performance([id,page,event,time,rank],record=false){
  const relay=typeof event==='number';
  const label=relay?t('scheduleEntryLeg',{leg:event}):event==='3000 m SC'?t('freshmenSC'):event;
  const group=id===2065?' · '+t(page===21?'freshmenA':'freshmenSenior'):'';
  const full=t('freshmenMeet'+id)+group;
  const year=full.split(' ')[0];
  const url=id===2079?race.results:`https://www.jaaf.or.jp/files/competition/document/${id}-7.pdf`;
  const place=rank?t(relay?'highlightLegRank':'freshmenPlace',{rank}):'—';
  return `<tr${id===2079?' class="freshmen-kyoto"':''}>
   <th scope="row"><a href="${E(url+'#page='+page)}" target="_blank" rel="noopener noreferrer"
     title="${E(full)}" aria-label="${E(full+' · '+label)}">
     <span>${year}</span> ${E(t('freshmenShort'+id))} · <bdi>${E(label)}</bdi></a>
     ${group?`<small>${E(group.slice(3))}</small>`:''}
     ${record?`<small class="winner">${E(t('freshmenRecord'))}</small>`:''}</th>
   <td>${E(time)}</td><td${rank===1?' class="winner"':''} aria-label="${E(place)}">${rank?rank+'位':'—'}</td>
  </tr>`;
 }
 function card(row){
  const highlights=FRESHMEN_HIGHLIGHTS[row.name]||[];
  const school=race.teams[row.school];
  return `<article class="result-card">
   <div class="card-top"><h3 lang="ja">${E(row.name)}</h3></div>
   <p lang="ja">${E(row.school)}（${E(row.pref)}）</p>
   <div class="freshmen-mark"><span>5000 m</span><strong>${E(row.mark)}</strong></div>
   ${(row.shortMarks||[]).map(([event,mark])=>`<p>${E(event)} · ${E(mark)}</p>`).join('')}
   ${row.leg||highlights.length?`<table class="freshmen-highlights" aria-label="${E(row.name+' · '+t('freshmenPerformances'))}">
    <thead><tr><th scope="col">${E(t('freshmenPerformances'))}</th><th scope="col">${E(t('resultMark'))}</th><th scope="col">${E(t('rank'))}</th></tr></thead>
    <tbody>${row.leg?performance([2079,14+row.leg,row.leg,row.time,row.rank],row.record):''}${highlights.map(item=>performance(item)).join('')}</tbody>
   </table>`:''}
   <p class="freshmen-status">${E(t('freshmenShort2079'))} · ${row.leg?
    `${race.km[row.leg]} km · ${E(t('freshmenTeamRank',{rank:school.rank}))} · ${E(school.time)}`:
    E(t(row.reserve?'freshmenReserve':'freshmenUnlisted'))}</p>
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
