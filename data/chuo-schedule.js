import {CHUO_RESULTS} from './chuo-2026-results.js';
import {CHUO_EKIDEN} from './chuo-ekiden-history.js';

import {CHUO_OFFICIAL_CALENDAR} from './chuo-official-calendar.js';
import {CHUO_RACE_REPORTS} from './chuo-race-reports.js';

const meets=new Map();
for(const row of CHUO_RESULTS){
  if(!meets.has(row.meet))meets.set(row.meet,{source:row.source,dates:new Set()});
  meets.get(row.meet).dates.add(row.date);
}

const individualMeets=[...meets].map(([title,{source,dates}])=>{
  const resultDates=[...dates].sort();
  const start=resultDates[0];
  return {
    id:'chuo-2026:'+title,title,start,end:resultDates.length>1?resultDates.at(-1):undefined,
    source,resultMeet:title,resultDates
  };
});

const relayTitles={
  hak:'第102回東京箱根間往復大学駅伝競走',
  izu:'第38回出雲全日本大学選抜駅伝競走',
  zen:'第58回全日本大学駅伝対校選手権大会'
};
const relayMeets=CHUO_EKIDEN.filter(row=>row.year===2026&&relayTitles[row.race]).map(({race,date,source})=>({
  id:'chuo-2026:'+race,title:relayTitles[race],start:date,end:race==='hak'?'2026-01-03':undefined,source,race
}));

// Merge official calendar rows with the existing result-backed events by
// date and title. Keep distinct competitions that share a date.
export const calendarTitle=title=>title.normalize('NFKC').toLowerCase().replace(/大学/g,'大').replace(/[^\p{L}\p{N}]/gu,'');
const fromResults=[...individualMeets,...relayMeets];
export function combineChuoSchedule(calendar){
 const calendarOnly=calendar.filter(meet=>!fromResults.some(result=>{
  if(meet.start>(result.end||result.start)||result.start>(meet.end||meet.start))return false;
  if(meet.race&&meet.race===result.race)return true;
  const a=calendarTitle(meet.title);
  const b=calendarTitle(result.title);
  return a===b||(a.length>=5&&b.includes(a));
}));

 return [...fromResults,...calendarOnly];
}

export const CHUO_COMPETITIONS=combineChuoSchedule(CHUO_OFFICIAL_CALENDAR).map(meet=>{
 const report=CHUO_RACE_REPORTS[meet.id];
 if(!report)return meet;
 const {entrySource,resultSource,entries}=report;
 return {...meet,resultMeet:meet.resultMeet||meet.title,entrySource,resultSource,
   entries,entryStatus:entrySource?'entriesAnnounced':undefined};
});
