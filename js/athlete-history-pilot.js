// Only these public Chuo profiles have a historical results snapshot.
export const ATHLETE_HISTORY_PILOT=[
 {name:'柴田 大地',path:'/athletes/history/shibata-daichi/'},
 {name:'岡田 開成',path:'/athletes/history/okada-kaisei/'},
 {name:'藤田 大智',path:'/athletes/history/fujita-daichi/'}
];

export function athleteHistoryAt(pathname){
 const path=String(pathname||'').replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
 return ATHLETE_HISTORY_PILOT.find(athlete=>athlete.path===path);
}
