import {CHUO_ATHLETES} from '../data/chuo.js';
import {ROSTER} from '../data/roster.js';
import {OFFICIAL_CLUB_ROSTER} from '../data/official-club-roster.js';
import {athleteKey} from './athlete-names.js';

const originalPaths={
 '柴田 大地':'/athletes/history/shibata-daichi/',
 '岡田 開成':'/athletes/history/okada-kaisei/',
 '藤田 大智':'/athletes/history/fujita-daichi/'
};

const profiles=new Map();
for(const [team,roster] of [['waseda',[...ROSTER,...OFFICIAL_CLUB_ROSTER]],['chuo',CHUO_ATHLETES]]){
 for(const {name} of roster){
  const key=team+':'+athleteKey(name);
  if(profiles.has(key))continue;
  const path=(team==='chuo'&&originalPaths[name])||`/athletes/history/${team}/${encodeURIComponent(name)}/`;
  profiles.set(key,{head:'athletes',team,name,path});
 }
}

export const publicHistoryProfiles=[...profiles.values()];
const profilesByPath=new Map(publicHistoryProfiles.map(profile=>[profile.path,profile]));

const renderedProfiles=new Set(typeof __ATLAS_HISTORY_PROFILES__==='undefined'?[]:__ATLAS_HISTORY_PROFILES__);

export function athleteHistoryPath(team,name){
 const path=profiles.get(team+':'+athleteKey(name))?.path;
 return renderedProfiles.has(path)?path:undefined;
}
export function seasonHistoryPath(head,team,year){
 return `/${head}/history/${team}/${year?year+'/':''}`;
}
export function historyPageAt(pathname){
 let path=String(pathname||'').replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
 try{path=path.split('/').map(part=>encodeURIComponent(decodeURIComponent(part))).join('/');}catch{return;}
 const profile=profilesByPath.get(path);
 if(profile)return profile;
 const match=/^\/(archive|results)\/history\/(waseda|chuo)\/(?:(\d{4})\/)?$/.exec(path);
 if(match){
  const [,head,team,year]=match;
  return {head,team,year,path};
 }
}
