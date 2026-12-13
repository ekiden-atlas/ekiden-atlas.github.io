import {CHUO_RESULTS} from './chuo-2026-results.js';
import {CHUO_EKIDEN} from './chuo-ekiden-history.js';
import {meetLabel} from '../js/record-names.js';

const clubSchedule='https://chuo-tf.com/schedule/';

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
    source,resultMeet:meetLabel(title),resultDates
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

export const CHUO_COMPETITIONS=[
  ...individualMeets,...relayMeets,
  {id:'chuo-kanto-10mile-2026',title:'関東10マイル',start:'2026-12-20',venue:'成田（千葉）',source:clubSchedule},
  {id:'chuo-waseda-meet-2026',title:'早稲田大学記録会',start:'2026-12-27',venue:'所沢（埼玉）',source:clubSchedule}
];
