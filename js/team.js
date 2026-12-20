import {historyPageAt} from './history-pages.js';
export const freshmenRoutes={waseda:'freshmen/2027/waseda',chuo:'freshmen/2027/chuo'};
export function freshmenTeamAt(pathname){
 const head=String(pathname||'').replace(/^\//,'').replace(/\/(index\.html)?$/,'');
 return Object.keys(freshmenRoutes).find(team=>freshmenRoutes[team]===head);
}
const TEAM_KEY='ekidenAtlasTeam';
export function getSavedTeam(){
 try{const v=globalThis.localStorage?.getItem(TEAM_KEY);return v==='chuo'||v==='waseda'?v:null;}catch{return null;}
}
export function saveTeam(team){
 try{if(team==='chuo'||team==='waseda')globalThis.localStorage?.setItem(TEAM_KEY,team);}catch{}
}
export function detectTeam(loc=globalThis.location){
 const params=new URLSearchParams(loc?.search);
 const explicit=params.get('team');
 const returningToChuo=params.get('atlas-submissions')==='1'&&globalThis.sessionStorage?.getItem('atlas-submission-team')==='chuo';
 const hist=freshmenTeamAt(loc?.pathname)||historyPageAt(loc?.pathname)?.team;
 if(hist)return hist;
 if(explicit==='chuo'||returningToChuo)return 'chuo';
 if(explicit==='waseda')return 'waseda';
 const path=String(loc?.pathname||'/').replace(/\/index\.html$/,'/');
 if(path==='/'&&(!loc?.hash||loc.hash==='#home')){
  const saved=getSavedTeam();
  if(saved)return saved;
 }
 return 'waseda';
}
export let activeTeam=detectTeam();
export let isChuo=activeTeam==='chuo';
export function setTeam(team){
 const next=team==='chuo'?'chuo':'waseda';
 if(next===activeTeam)return false;
 activeTeam=next;
 isChuo=next==='chuo';
 return true;
}
