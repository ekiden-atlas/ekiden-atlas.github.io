import {athleteHistoryAt} from './athlete-history-pilot.js';
const params=new URLSearchParams(globalThis.location?.search);
const returningToChuo=params.get('atlas-submissions')==='1'&&globalThis.sessionStorage?.getItem('atlas-submission-team')==='chuo';
export const activeTeam=params.get('team')==='chuo'||returningToChuo||athleteHistoryAt(globalThis.location?.pathname)?'chuo':'waseda';
export const isChuo = activeTeam === 'chuo';
