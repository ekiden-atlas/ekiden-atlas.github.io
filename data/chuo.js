export const CHUO_SOURCE = 'https://chuo-ldt.net/';

const profiles = [
  ['26_Tzu_Chieh_Chien','簡 子傑',1,'13:39.61','29:22.21','1:03:22'],
  ['26_Kurimura_Ryo','栗村 凌',1,'13:21.99','28:37.19'],
  ['24_Sato_Daisuke','佐藤 大介',3,'13:34.57','28:10.82','1:00:40'],
  ['23_Shibata_Daichi','柴田 大地',4,'13:43.77','28:15.98','1:01:00'],
  ['25_Miyake_Yuto','三宅 悠斗',2,'13:28.66','27:44.45','1:01:11'],
  ['24_Namikawa_Sota','並川 颯太',3,'13:48.65','28:06.90','1:01:38'],
  ['24_Okada_Kaisei','岡田 開成',3,'13:19.44','27:37.06','1:01:11'],
  ['23_Fujita_Daichi','藤田 大智',4,'13:28.68','27:40.50','1:02:01'],
];

export const CHUO_ATHLETES = profiles.map(([id,name,grade,pb5000,pb10000,pbHalf])=>{
  const source=CHUO_SOURCE+'player/?p_name='+id;
  return {id:'chuo:'+id,name,grade,pb5000,pb10000,pbHalf,gender:'男',block:'長距離',
    clubSource:source,source_url:source,_pbSources:{pb5000:source,pb10000:source,...(pbHalf?{pbHalf:source}:{})}};
});

export const CHUO_EKIDEN = [{
  race:'zen',year:2026,edition:58,rank:5,total:'5:11:29',date:'2026-11-01',
  source:CHUO_SOURCE+'2026/11/01/261101result_zenkoku/',
  legs:[
    [1,'27:49',4],[2,'32:42',13],[3,'33:45',3],[4,'34:12',9],
    [5,'35:41',5],[6,'36:54',2],[7,'51:44',5],[8,'58:42',9],
  ].map(([leg,time,rank])=>({leg,name:CHUO_ATHLETES[leg-1].name,time,rank})),
}];

export const CHUO_RESULTS = [
  [7,'1:02:01',2,true],[4,'1:02:28',3],[6,'1:03:19',4],
  [2,'1:03:19',5],[0,'1:03:22',6,true],[3,'1:03:26',9],
].map(([index,time,rank,pb=false])=>{
  const {id,name,grade}=CHUO_ATHLETES[index];
  return {id:'chuo:arakawa-20261129:'+id.slice(5),athleteId:id,name,year:2026,date:'2026-11-29',
    status:'student',gradeAtRace:grade,unit:'中央大学',gender:'男',
    meet:'The Challenge Race ARAKAWA 42',event:'ハーフマラソン',time,rank,pb,
    verification:'primary',source:CHUO_SOURCE+'2026/11/29/261128result_nssu334/'};
});
