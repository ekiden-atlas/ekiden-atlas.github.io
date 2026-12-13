import {historyPageAt} from './history-pages.js';
export function detectTeam(loc=globalThis.location){
 const params=new URLSearchParams(loc?.search);
 const returningToChuo=params.get('atlas-submissions')==='1'&&globalThis.sessionStorage?.getItem('atlas-submission-team')==='chuo';
 return historyPageAt(loc?.pathname)?.team||(params.get('team')==='chuo'||returningToChuo?'chuo':'waseda');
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
