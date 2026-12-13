const params=new URLSearchParams(globalThis.location?.search);
const returningToChuo=params.get('atlas-submissions')==='1'&&globalThis.sessionStorage?.getItem('atlas-submission-team')==='chuo';
export const activeTeam=params.get('team')==='chuo'||returningToChuo?'chuo':'waseda';
export const isChuo = activeTeam === 'chuo';
