// Organizer's 2026-12-22 heat sheet. Entries are ordered by bib draw within each heat.
// The sheet lists 簡 子傑 as CHIEN TZU-CHIEH and 井上 優人 in two events.
const sheet='https://s3-ap-northeast-1.amazonaws.com/cs-park/files/waseda-ac/froala/bWFzdGVy-1-6b2a497f74941.pdf';
// Organizer's official heat result sheets on X. Times are electronic, ranks within each heat.
const host='https://x.com/Waseda_Kyoso/status/';
const ten1=host+'2136999335921688747',ten2=host+'2137006955915055218';
const five1=host+'2137015844807041254',five2=host+'2137019746210164737';
export const decemberMeetTitle='第6回早稲田大学競技会・2026年漢祭り';
const heats=[
 {event:'男子10000m · 1組',start:'09:40',
  waseda:['桑原 マテウス大地','鈴木 翔瑛','安食 光翔'],
  chuo:['田中 伶央','井上 優人','髙好 陽之心','家光 応輔','德山 博貴','生江 倫太郎','石川 蒼大']},
 {event:'男子10000m · 2組',start:'10:20',
  nonFinish:{'杉本 憲亮':['DNS',ten2]},
  chuo:['杉本 憲亮','松尾 翼','七枝 直','鈴木 耕太郎','蒲生 悠','簡 子傑','門間 蒼大']},
 {event:'男子5000m · 1組',start:'11:10',
  nonFinish:{'立迫 大徳':['DNF',five1]},
  waseda:['神先 強志','立迫 大徳','鈴木 勇飛','宮本 優希','辻 陽介','安江 悠登','髙久 拓己','武田 知典']},
 {event:'男子5000m · 2組',start:'11:30',
  waseda:['佐々木 哲','高橋 優喜','水出 依寿','高舘 友杜','和田 寛'],
  nonFinish:{'井上 優人':['DNS',five2]},
  chuo:['井上 優人']}
];
export function decemberMeetEntries(team){
 return {entrySource:sheet,entryStatus:'entriesAnnounced',
  entries:heats.filter(heat=>heat[team]).map(heat=>({event:heat.event,start:heat.start,athletes:heat[team],nonFinish:heat.nonFinish}))};
}

// Team PB/debut announcements are used only for the flags, never for stopwatch times.
// https://x.com/chuo_tf/status/2136994480402428252
// https://x.com/chuo_tf/status/2137004214090158424
// Waseda confirmed 高橋's PB alongside the 5000m heat 2 sheet.
function results(team,event,heat,source,rows){
 const chuo=team==='chuo';
 return rows.map(([bib,name,gradeAtRace,rank,time,note])=>({
  id:team+':20261227:'+event+':'+bib,name,gradeAtRace,year:2026,date:'2026-12-27',
  status:'student',unit:chuo?'中央大学':'早稲田大学',gender:'男',
  meet:decemberMeetTitle,event,stage:heat+'組',rank,time,
  source,verification:'primary',...(note==='PB'?{pb:true}:note==='初'?{debut:true}:{})
 }));
}
export const wasedaDecemberResults=[
 ...results('waseda','10000m',1,ten1,[
  [290,'鈴木 翔瑛',3,24,'30:33.62'],
  [265,'桑原 マテウス大地',2,25,'30:41.31'],
  [272,'安食 光翔',2,26,'31:21.70']
 ]),
 ...results('waseda','5000m',1,five1,[
  [311,'武田 知典',4,2,'14:32.45'],
  [304,'辻 陽介',3,3,'14:35.86'],
  [325,'宮本 優希',4,6,'14:43.63'],
  [252,'鈴木 勇飛',1,8,'14:56.46'],
  [262,'神先 強志',2,10,'14:58.54'],
  [258,'髙久 拓己',1,11,'15:00.65'],
  [319,'安江 悠登',4,15,'15:31.35']
 ]),
 ...results('waseda','5000m',2,five2,[
  [326,'高橋 優喜',4,2,'14:22.52','PB'],
  [251,'高舘 友杜',1,5,'14:30.81'],
  [264,'佐々木 哲',2,6,'14:33.92'],
  [249,'和田 寛',1,10,'14:43.89'],
  [254,'水出 依寿',1,12,'15:07.05']
 ])
];
export const chuoDecemberResults=[
 ...results('chuo','10000m',1,ten1,[
  [51,'田中 伶央',3,1,'29:02.95'],
  [15,'井上 優人',2,4,'29:18.49','PB'],
  [52,'髙好 陽之心',3,5,'29:21.12','PB'],
  [54,'德山 博貴',1,15,'29:41.97','PB'],
  [56,'石川 蒼大',2,16,'29:45.94'],
  [55,'生江 倫太郎',2,19,'30:07.64'],
  [53,'家光 応輔',1,21,'30:12.92']
 ]),
 ...results('chuo','10000m',2,ten2,[
  [62,'簡 子傑',1,1,'28:40.90','PB'],
  [60,'鈴木 耕太郎',4,2,'28:42.13'],
  [59,'七枝 直',3,3,'28:46.86'],
  [61,'蒲生 悠',1,5,'28:56.80','PB'],
  [63,'門間 蒼大',1,7,'29:03.29','初'],
  [58,'松尾 翼',1,8,'29:10.75','初']
 ])
];
