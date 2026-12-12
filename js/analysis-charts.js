import {officialAthleteName,parseTime} from './data.js';
import {meetLabel,recordLabel} from './record-names.js';

const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const width=480,height=240,left=52,right=456,top=23,bottom=200;

function chart({points,ticks,xLabels,yLabel,label,line,series,plotWidth=width,plotRight=right},E){
 const coords=rows=>rows.map(({x,y})=>`${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
 return `<svg class="analysis-plot" viewBox="0 0 ${plotWidth} ${height}" role="img" aria-label="${E(label)}">
 <text x="${left}" y="13">${E(yLabel)}</text>
 ${ticks.map(({y,text})=>`<line class="analysis-grid" x1="${left}" x2="${plotRight}" y1="${y}" y2="${y}"/><text x="${left-7}" y="${y}" text-anchor="end" dominant-baseline="middle">${E(text)}</text>`).join('')}
 ${xLabels.map(({x,text})=>`<text x="${x}" y="${bottom+25}" text-anchor="middle">${E(text)}</text>`).join('')}
 ${(series||[line]).map((items,i)=>`<polyline class="analysis-line${series?` comparison-series-${i}`:''}" points="${coords(items)}"/>`).join('')}
 ${points.map(({x,y,tip,value,seriesIndex})=>`<circle class="analysis-point${seriesIndex===undefined?'':` comparison-series-${seriesIndex}`}" cx="${x}" cy="${y}" r="4"><title>${E(tip)}</title></circle>
 ${value==null?'':`<text class="analysis-value" x="${x}" y="${y+17}" text-anchor="middle">${E(value)}</text>`}`).join('')}
 </svg>`;
}

export function renderAthleteComparison(athletes,event,{t,E,sourceLink}){
 const heading=t('watchComparison');
 const groups=athletes.map(({name,marks})=>{
   const races=new Map();
   for(const mark of marks){
     const seconds=parseTime(mark.time);
     if(!dayPattern.test(mark.date)||!Number.isFinite(Date.parse(mark.date))||!Number.isFinite(seconds)||seconds<=0)continue;
     const key=[mark.date,meetLabel(mark.meet),seconds].join('|');
     if(!races.has(key)||mark.verification==='primary')races.set(key,{...mark,seconds});
   }
   return {name,rows:[...races.values()].sort((a,b)=>a.date.localeCompare(b.date))};
 });
 const all=groups.flatMap(group=>group.rows);
 if(!all.length)return `<section class="card analysis-card" aria-labelledby="watch-comparison-title">
 <h2 id="watch-comparison-title">${E(heading)}</h2><p>${E(t('watchChartEmpty'))}</p></section>`;

 const annual=groups.map(group=>{
   const best=new Map();
   for(const row of group.rows){
     const year=row.date.slice(0,4);
     if(!best.has(year)||row.seconds<best.get(year).seconds)best.set(year,row);
   }
   return [...best.values()];
 });
 const years=all.map(row=>Number(row.date.slice(0,4)));
 const first=Math.min(...years),last=Math.max(...years);
 const labelStep=Math.max(1,Math.ceil((last-first)/5));
 const renderPlot=(records,full=false)=>{
   const times=records.flat().map(row=>row.seconds);
   const fastest=Math.min(...times),slowest=Math.max(...times);
   const step=[1,2,5,10,15,30,60,120,300,600].find(n=>n*4>=slowest-fastest)||Math.ceil((slowest-fastest)/4);
   const min=Math.floor(fastest/step)*step,max=Math.max(min+step,Math.ceil(slowest/step)*step);
   const ticks=Array.from({length:(max-min)/step+1},(_,i)=>{
     const seconds=min+i*step;
     return {y:top+(bottom-top)*(seconds-min)/(max-min),text:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`};
   });
   const end=full?last+1:last;
   const x=year=>first===end?(left+right)/2:left+(right-left)*(year-first)/(end-first);
   const xLabels=[];
   for(let year=first;year<=last;year+=labelStep)xLabels.push({x:x(year),text:year});
   const series=records.map((rows,seriesIndex)=>rows.map(row=>{
     const year=Number(row.date.slice(0,4));
     const fraction=full?(Date.parse(row.date)-Date.UTC(year,0,1))/(Date.UTC(year+1,0,1)-Date.UTC(year,0,1)):0;
     return {x:x(year+fraction),y:top+(bottom-top)*(row.seconds-min)/(max-min),seriesIndex,
       tip:`${officialAthleteName(groups[seriesIndex].name)} · ${row.date} · ${meetLabel(row.meet)} · ${row.time}`};
   }));
   return chart({points:series.flat(),ticks,xLabels,yLabel:t('resultMark'),label:`${heading} · ${event}`,series:full?[]:series},E);
 };
 return `<section class="card analysis-card watch-comparison-chart" aria-labelledby="watch-comparison-title">
 <h2 id="watch-comparison-title">${E(heading)}</h2>
 <ul class="comparison-legend">${groups.map(({name,rows},i)=>`<li class="comparison-series-${i}">${E(officialAthleteName(name))}${rows.length?'':` · ${E(t('notRecorded'))}`}</li>`).join('')}</ul>
 <p>${E(t('growthAnnualBestDesc'))}</p>${renderPlot(annual)}
 <details><summary>${E(t('growthAllResults'))}</summary>
 ${renderPlot(groups.map(group=>group.rows),true)}
 ${groups.filter(group=>group.rows.length).map(({name,rows})=>`<details>
 <summary>${E(officialAthleteName(name))}</summary>
 <ul class="analysis-sources">${[...rows].reverse().map(row=>`<li>${E(row.date)} · ${E(meetLabel(row.meet))} · <strong>${E(row.time)}</strong> ${sourceLink(row.source)}</li>`).join('')}</ul>
 </details>`).join('')}</details></section>`;
}

export const profileGrowthEvents=['5000m','1500m','3000m','10000m','800m','3000mSC','5km','10km','ハーフマラソン','マラソン','5000mW','10000mW','10kmW','20kmW','ハーフマラソン競歩'].map(recordLabel);

export function renderAthleteGrowth(name,records,{t,E,sourceLink,mainEvent,requestedEvent}){
 const primary=recordLabel(mainEvent);
 const events=new Map();
 for(const row of records){
   const event=recordLabel(row.event);
   const seconds=parseTime(row.time);
   if(!(profileGrowthEvents.includes(event)||event&&event===primary)||!dayPattern.test(row.date)||!Number.isFinite(Date.parse(row.date))||
      !Number.isFinite(seconds)||seconds<=0)continue;
   if(!events.has(event))events.set(event,new Map());
   const matches=events.get(event);
   const key=[row.date,meetLabel(row.meet),seconds].join('|');
   if(!matches.has(key)||row.verification==='primary')matches.set(key,row);
 }
 if(!events.size)return '';
 const latestYear=Math.max(...[...events.values()].flatMap(group=>[...group.values()].map(row=>Number(row.date.slice(0,4)))));
 const recentCount=event=>[...events.get(event).values()].filter(row=>Number(row.date.slice(0,4))>=latestYear-1).length;
 const preferred=events.has(requestedEvent)?requestedEvent:primary;
 const available=[...events.keys()].sort((a,b)=>Number(b===preferred)-Number(a===preferred)||
   recentCount(b)-recentCount(a)||events.get(b).size-events.get(a).size||a.localeCompare(b,'ja',{numeric:true}));
 const renderPane=(event,index,rows,annual=false)=>{
   const plotWidth=annual?width:1320;
   const plotRight=plotWidth-(width-right);
   const times=rows.map(row=>parseTime(row.time));
   const datePosition=row=>Date.parse(annual?`${row.date.slice(0,4)}-01-01`:row.date);
   const start=datePosition(rows[0]),end=datePosition(rows.at(-1));
   const fastest=Math.min(...times),slowest=Math.max(...times);
   const step=[1,2,5,10,15,30,60,120,300,600].find(value=>value*4>=slowest-fastest)||Math.ceil((slowest-fastest)/4);
   const min=Math.floor(fastest/step)*step,max=Math.max(min+step,Math.ceil(slowest/step)*step);
   const x=date=>end===start?(left+plotRight)/2:left+(plotRight-left)*(date-start)/(end-start);
   const y=time=>top+8+(bottom-top-16)*(time-min)/(max-min);
   const ticks=Array.from({length:(max-min)/step+1},(_,i)=>{
     const seconds=min+i*step;
     return {y:y(seconds),text:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`};
   });
   const firstYear=Number(rows[0].date.slice(0,4)),lastYear=Number(rows.at(-1).date.slice(0,4));
   const labelStep=Math.max(1,Math.ceil((lastYear-firstYear)/5));
   const xLabels=[];
   for(let year=firstYear;year<=lastYear;year+=labelStep){
     xLabels.push({x:x(Math.max(start,Date.UTC(year,0,1))),text:year});
   }
   const points=rows.map((row,i)=>({
     x:x(datePosition(row)),y:y(times[i]),index:i,tip:`${row.date} · ${meetLabel(row.meet)} · ${row.time}`
   }));
   const best=rows[times.indexOf(fastest)];
   const last=rows.length-1;
   const byYear=new Map();
   for(const point of [...points].reverse()){
     const year=rows[point.index].date.slice(0,4);
     if(!byYear.has(year))byYear.set(year,[]);
     byYear.get(year).push(`<option value="${point.index}" ${point.index===last?'selected':''}>${E(point.tip)}</option>`);
   }
   return `<div data-growth-pane="${index}" ${index?'hidden':''}>
   ${annual?`<p>${E(t('growthAnnualBestDesc'))}</p>`
     :`<p class="analysis-best">${E(t('growthChartBest'))} <strong class="mono">${E(best.time)}</strong> <span>${E(best.date)}</span></p>`}
   ${annual?'':`<p class="growth-scroll-hint">${E(t('growthScrollHint'))}</p>
   <div class="growth-plot-scroll">`}
   <div class="athlete-growth-plot">
   ${chart({points,ticks,xLabels,yLabel:t('resultMark'),label:`${name} · ${recordLabel(event)}`,line:points,plotWidth,plotRight},E)}
   ${points.map(point=>`<button type="button" class="growth-point-control" data-growth-point="${point.index}"
   style="left:${point.x/plotWidth*100}%;top:${point.y/height*100}%" aria-label="${E(point.tip)}" aria-pressed="${point.index===last}"></button>`).join('')}
   </div>${annual?'':'</div>'}
   <label class="field growth-result-select">${E(t(annual?'growthAnnualBest':'growthAllResults'))}<select data-growth-result>
   ${[...byYear].map(([year,options])=>annual?options.join(''):`<optgroup label="${E(year)}">${options.join('')}</optgroup>`).join('')}</select></label>
   <div class="growth-result-detail" aria-live="polite">
   ${rows.map((row,i)=>`<p data-growth-detail="${i}" ${i===last?'':'hidden'}><strong>${E(meetLabel(row.meet))}</strong>
   <span>${E([row.date,row.time,recordLabel(row.stage),row.rank==null?'':`${t('rank')} ${row.rank}`].filter(Boolean).join(' · '))} ${sourceLink(row.source)}</span></p>`).join('')}
   </div></div>`;
 };
 const summaries=[];
 const panes=[];
 available.forEach((event,index)=>{
   const rows=[...events.get(event).values()].sort((a,b)=>a.date.localeCompare(b.date));
   const annualBest=new Map();
   for(const row of rows){
     const year=row.date.slice(0,4);
     const previous=annualBest.get(year);
     if(!previous||parseTime(row.time)<parseTime(previous.time))annualBest.set(year,row);
   }
   summaries.push(renderPane(event,index,[...annualBest.values()],true));
   panes.push(renderPane(event,index,rows));
 });
 const eventSelector=`<label class="field">${E(t('event'))}<select data-growth-event>
 ${available.map((event,index)=>`<option value="${index}">${E(recordLabel(event))}</option>`).join('')}</select></label>`;
 return `<section class="card analysis-card athlete-growth" aria-labelledby="athlete-growth-title">
 <div class="athlete-growth-head"><h2 id="athlete-growth-title">${E(t('athleteGrowthTitle'))}</h2>${eventSelector}</div>
 ${summaries.join('')}
 <div class="growth-chart-action">
 <button type="button" class="btn btn-sm" data-growth-open aria-haspopup="dialog" aria-describedby="growth-chart-hint">${E(t('growthOpenChart'))}</button>
 <small id="growth-chart-hint">${E(t('growthOpenChartHint'))}</small>
 </div>
 <dialog class="growth-dialog" aria-labelledby="growth-dialog-title">
 <div class="athlete-growth-head"><h2 id="growth-dialog-title">${E(t('athleteGrowthTitle'))}</h2>
 <form method="dialog"><button class="btn btn-sm" autofocus>${E(t('growthCloseChart'))}</button></form></div>
 ${eventSelector}${panes.join('')}</dialog></section>`;
}

export function selectAthleteGrowthResult(pane,index){
 pane.querySelector('[data-growth-result]').value=index;
 for(const point of pane.querySelectorAll('[data-growth-point]')){
   point.setAttribute('aria-pressed',String(point.dataset.growthPoint===index));
 }
 for(const detail of pane.querySelectorAll('[data-growth-detail]')){
   detail.hidden=detail.dataset.growthDetail!==index;
 }
}

export function renderEkidenRankChart(race,{t,E}){
 if(race.year!==2026||!['izu','zen'].includes(race.race))return '';
 const legs=race.legs||[];
 const ranks=legs.map(leg=>Number(leg.team_position));
 if(legs.length<2||ranks.some(rank=>!Number.isInteger(rank)||rank<1))return '';
 const max=Math.max(2,...ranks);
 const y=rank=>top+(bottom-top-16)*(rank-1)/(max-1);
 const points=legs.map((leg,index)=>({
   x:left+(right-left)*index/(legs.length-1),y:y(ranks[index]),value:ranks[index],
   tip:`${leg.leg} · ${officialAthleteName(leg.name)} · ${t('handoffRank')} ${ranks[index]} · ${t('legRank')} ${leg.rank??'—'}`
 }));
 const ticks=Array.from({length:max},(_,index)=>({y:y(index+1),text:index+1}));
 const xLabels=points.map((point,index)=>({x:point.x,text:t('rankChartLeg',{leg:legs[index].leg})}));
 const title=t('rankChartTitle');
 return `<figure class="analysis-card ekiden-rank-chart">
 <figcaption><strong>${E(title)}</strong><p>${E(t('rankChartNote'))}</p></figcaption>
 ${chart({points,ticks,xLabels,yLabel:t('teamRank'),label:`${race.year} · ${title} · ${ranks.join(' → ')}`,line:points},E)}
 </figure>`;
}


let trendRange;

function smoothTrend(points){
 return points.map(({x,y},i)=>{
   if(!i)return `M ${x} ${y}`;
   const prev=points[i-1],bend=(x-prev.x)*.24;
   return `C ${prev.x+bend} ${prev.y} ${x-bend} ${y} ${x} ${y}`;
 }).join(' ');
}

function trendPlot(records,first,last,{t,E,overview=false,max}){
 const x=year=>first===last?(left+right)/2:left+(right-left)*(year-first)/(last-first);
 const y=rank=>top+8+(bottom-top-16)*(rank-1)/(max-1);
 const points=records.filter(row=>row.year>=first&&row.year<=last).map(row=>({
   ...row,x:x(row.year),y:y(row.rank),label:`${row.year} · ${t('teamRank')} ${row.rank}`
 }));
 const segments=[];
 points.forEach((point,index)=>{
   if(point.year!==points[index-1]?.year+1)segments.push([]);
   segments.at(-1).push(point);
 });
 const paths=segments.map(segment=>`<path class="analysis-line" d="${smoothTrend(segment)}"/>`).join('');
 if(overview)return paths+points.map(point=>`<circle class="analysis-point" cx="${point.x}" cy="${point.y}" r="2.7"/>`).join('');
 const step=Math.ceil((max-1)/5);
 const ticks=[1,...Array.from({length:Math.floor((max-1)/step)},(_,i)=>1+(i+1)*step)];
 const labels=Math.min(6,last-first+1);
 return `<svg class="analysis-plot" viewBox="0 0 ${width} ${height}" role="group" aria-label="${E(t('ekidenRankTrendTitle'))}">
 ${ticks.map(rank=>`<line class="analysis-grid" x1="${left}" x2="${right}" y1="${y(rank)}" y2="${y(rank)}"/><text x="${left-8}" y="${y(rank)}" text-anchor="end" dominant-baseline="middle">${rank}</text>`).join('')}
 ${Array.from({length:labels},(_,i)=>{
   const year=first+Math.round(i*(last-first)/Math.max(1,labels-1));
   return `<text x="${x(year)}" y="${bottom+25}" text-anchor="middle">${year}</text>`;
 }).join('')}
 ${paths}
 ${points.map(point=>`<g class="trend-point" tabindex="0" role="button" aria-label="${E(point.label)}" aria-pressed="false" data-trend-point="${E(point.label)}">
 <circle class="trend-hit" cx="${point.x}" cy="${point.y}" r="11"/>
 <circle class="analysis-point" cx="${point.x}" cy="${point.y}" r="4.5"/></g>`).join('')}
 </svg>`;
}

export function mountEkidenRankTrends(root,races,{t,E,archiveLink,sourceLink}){
 const groups=races.map(({name,rows})=>{
   const records=rows.map(row=>({...row,year:Number(row.year),rank:Number(row.rank)}))
     .filter(row=>Number.isInteger(row.year)&&Number.isInteger(row.rank)&&row.rank>0)
     .sort((a,b)=>a.year-b.year);
   return {name,records,max:Math.max(2,...records.map(row=>row.rank))};
 });
 const years=groups.flatMap(({records})=>records.map(row=>row.year));
 if(!years.length){root.textContent=t('empty');return;}
 const min=Math.min(...years),max=Math.max(...years);
 let [first,last]=trendRange?.map(year=>Math.max(min,Math.min(max,year)))??[Math.max(min,max-14),max];
 const options=Array.from({length:max-min+1},(_,i)=>`<option>${min+i}</option>`).join('');
 const control=(key,label)=>`<label class="field">${E(t(label))}<select data-trend-year="${key}">${options}</select></label>`;
 const slider=(key,label)=>`<label class="field">${E(t(label))}<input type="range" min="${min}" max="${max}" data-trend-year="${key}"></label>`;
 root.innerHTML=`<section class="ekiden-trend-section" aria-labelledby="ekiden-trend-title">
 <h2 id="ekiden-trend-title">${E(t('ekidenRankTrendTitle'))}</h2>
 <p>${E(t('ekidenRankTrendNote'))}</p>
 <div class="trend-controls">${control('first','ekidenTrendStart')}${control('last','ekidenTrendEnd')}
 <button type="button" class="btn btn-sm" data-trend-reset>${E(t('ekidenTrendRecent'))}</button></div>
 <div class="ekiden-trend-list" data-trend-list></div>
 <section class="card trend-overview" aria-labelledby="trend-overview-title">
 <h3 id="trend-overview-title">${E(t('ekidenTrendOverview'))}</h3>
 <ul class="comparison-legend">${groups.map(({name},i)=>`<li class="comparison-series-${i}">${E(name)}</li>`).join('')}</ul>
 <svg class="analysis-plot" viewBox="0 0 ${width} ${height}" aria-hidden="true">
 <rect class="trend-window" x="${left}" y="${top}" height="${bottom-top}"/>
 ${groups.map(({records},i)=>`<g class="comparison-series-${i}">${trendPlot(records,min,max,{t,E,max:Math.max(...groups.map(group=>group.max)),overview:true})}</g>`).join('')}
 <text x="${left}" y="${bottom+25}" text-anchor="middle">${min}</text>
 <text x="${right}" y="${bottom+25}" text-anchor="middle">${max}</text></svg>
 <div class="trend-controls">${slider('first','ekidenTrendStart')}${slider('last','ekidenTrendEnd')}</div>
 </section></section>`;
 const list=root.querySelector('[data-trend-list]');
 const windowRect=root.querySelector('.trend-window');
 const overview=windowRect.ownerSVGElement;
 let dragStart;
 const redraw=()=>{
   for(const input of root.querySelectorAll('[data-trend-year]')){
     input.value=input.dataset.trendYear==='first'?first:last;
   }
   const scale=(right-left)/Math.max(1,max-min);
   windowRect.setAttribute('x',left+scale*(first-min));
   windowRect.setAttribute('width',Math.max(2,scale*(last-first)));
   list.innerHTML=groups.map(({name,records,max})=>{
     const shown=records.filter(row=>row.year>=first&&row.year<=last);
     return `<article class="card ekiden-trend"><h3>${E(name)}</h3>
     ${shown.length?trendPlot(shown,first,last,{t,E,max}):`<p>${E(t('empty'))}</p>`}
     <output class="trend-annotation" aria-live="polite"></output>
     ${shown.length?`<details><summary>${E(t('ekidenRankTrendYears'))}</summary>
     <div class="table-wrap"><table class="data-table">
     <thead><tr><th scope="col">${E(t('filterYear'))}</th><th scope="col">${E(t('teamRank'))}</th><th scope="col">${E(t('source'))}</th></tr></thead>
     <tbody>${[...shown].reverse().map(row=>`<tr><th scope="row"><a href="${E(archiveLink(row.race,row.year))}">${row.year}</a></th>
     <td>${row.rank}</td><td>${sourceLink(row.source)||'—'}</td></tr>`).join('')}</tbody></table></div></details>`:''}
     </article>`;
   }).join('');
 };
 root.addEventListener('input',event=>{
   const input=event.target;
   if(!input.matches('[data-trend-year]'))return;
   const year=Number(input.value);
   if(input.dataset.trendYear==='first'){first=year;last=Math.max(first,last);}
   else{last=year;first=Math.min(first,last);}
   trendRange=[first,last];
   redraw();
 });
 const pointerYear=event=>{
   const {x}=new DOMPoint(event.clientX,event.clientY).matrixTransform(overview.getScreenCTM().inverse());
   return Math.min(max,Math.max(min,Math.round(min+(max-min)*(x-left)/(right-left))));
 };
 overview.addEventListener('pointerdown',event=>{
   if(!event.isPrimary||event.button!==0)return;
   dragStart=pointerYear(event);
   overview.setPointerCapture(event.pointerId);
 });
 overview.addEventListener('pointermove',event=>{
   if(dragStart===undefined||!overview.hasPointerCapture(event.pointerId))return;
   const year=pointerYear(event);
   first=Math.min(dragStart,year);last=Math.max(dragStart,year);
   trendRange=[first,last];
   redraw();
 });
 overview.addEventListener('lostpointercapture',()=>{dragStart=undefined;});
 const selectPoint=point=>{
   const card=point.closest('.ekiden-trend');
   card.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
   point.setAttribute('aria-pressed','true');
   card.querySelector('output').textContent=point.dataset.trendPoint;
 };
 root.addEventListener('click',event=>{
   const point=event.target.closest('[data-trend-point]');
   if(point)selectPoint(point);
   if(event.target.closest('[data-trend-reset]')){
     first=Math.max(min,max-14);last=max;trendRange=undefined;redraw();
   }
 });
 root.addEventListener('keydown',event=>{
   if(event.target.matches('[data-trend-point]')&&['Enter',' '].includes(event.key)){
     event.preventDefault();
     selectPoint(event.target);
   }
 });
 redraw();
}
