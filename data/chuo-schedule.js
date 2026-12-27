import {decemberMeetEntries,decemberMeetTitle} from './waseda-december-meet.js';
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
    id:title===decemberMeetTitle?'chuo-waseda-meet-2026':'chuo-2026:'+title,
    title,start,end:resultDates.length>1?resultDates.at(-1):undefined,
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
  if(meet.id===result.id||meet.race&&meet.race===result.race)return true;
  const a=calendarTitle(meet.title);
  const b=calendarTitle(result.title);
  return a===b||(a.length>=5&&b.includes(a));
}));

 return [...fromResults,...calendarOnly];
}

// Organizer team registrations, prior to race-day leg assignments.
const relayRegistrations={
 'chuo-2026:izu':{
  entryStatus:'entriesAnnounced',
  title:'scheduleTeamEntry',
  published:'2026-09-24',
  source:'https://www.izumo-ekiden.jp/assets/pdf/orderlist-sokuhou.pdf',
  athletes:[
   '藤田 大智','佐藤 蓮','柴田 大地','岡田 開成','佐藤 大介',
   '並川 颯太','濵口 大和','三宅 悠斗','簡 子傑','栗村 凌'
  ]
 },
 'chuo-2026:zen':{
  entryStatus:'entriesFinal',
  title:'scheduleTeamEntry',
  published:'2026-10-08',
  source:'https://daigaku-ekiden.com/news/files/e946626ecacbe9848c78c329dd03f3e6ee38b071.pdf',
  athletes:[
   '伊藤 春輝','佐藤 蓮','柴田 大地','藤田 大智','本間 颯',
   '池田 慶次郎','岡田 開成','佐藤 大介','並川 颯太','原田 望睦',
   '濵口 大和','三宅 悠斗','簡 子傑','栗村 凌','末田 唯久海','德山 博貴'
  ]
 }
};

// The team's pre-race section announcements may differ from race-day results.
const relaySectionEntries={
 'chuo-2026:izu':{
  title:'scheduleMemberEntry',published:'2026-10-09',orderedLegs:true,
  source:'https://chuoekiden.blogspot.com/2026/10/38.html',
  athletes:['藤田 大智','岡田 開成','三宅 悠斗','濵口 大和','柴田 大地','栗村 凌'],
  reserves:['佐藤 蓮','並川 颯太']
 },
 'chuo-2026:zen':{
  title:'scheduleMemberEntry',published:'2026-10-30',orderedLegs:true,
  source:'https://chuoekiden.blogspot.com/2026/10/58_01460760654.html',
  athletes:['簡 子傑','栗村 凌','佐藤 大介','柴田 大地','濵口 大和','並川 颯太','岡田 開成','原田 望睦'],
  reserves:['佐藤 蓮','藤田 大智','本間 颯','三宅 悠斗','末田 唯久海']
 }
};

export const CHUO_COMPETITIONS=combineChuoSchedule(CHUO_OFFICIAL_CALENDAR).map(meet=>{
 const report=CHUO_RACE_REPORTS[meet.id];
 const registration=relayRegistrations[meet.id];
 if(meet.id==='chuo-waseda-meet-2026'&&!report?.entries?.length){
  return {...meet,...decemberMeetEntries('chuo'),venue:'早稲田大学織田幹雄記念陸上競技場',
   source:'https://waseda-ac.jp/wasedagames/detail/7',resultMeet:meet.title,resultSource:report?.resultSource};
 }
 if(!report&&!registration)return meet;
 const {entrySource,resultSource,entries}=report||{};
 if(registration){
  const {entryStatus,...entry}=registration;
  return {...meet,entryHeading:'scheduleRelayEntries',entryStatus,entrySource:entry.source,entries:[entry,relaySectionEntries[meet.id]],resultSource};
 }
 return {...meet,resultMeet:meet.resultMeet||meet.title,entrySource,resultSource,
   entries,entryStatus:entrySource?'entriesAnnounced':undefined};
});
