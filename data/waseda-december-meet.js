// Organizer's 2026-12-20 heat sheet. Entries are ordered by bib draw within each heat.
// The sheet lists 簡 子傑 as CHIEN TZU-CHIEH and 井上 優人 in two events.
const sheet='https://s3-ap-northeast-1.amazonaws.com/cs-park/files/waseda-ac/froala/bWFzdGVy-1-6b2756736605c.pdf';
const heats=[
 {event:'男子10000m · 1組',start:'09:40',
  waseda:['桑原 マテウス大地','鈴木 翔瑛','安食 光翔'],
  chuo:['田中 伶央','井上 優人','髙好 陽之心','家光 応輔','德山 博貴','生江 倫太郎','石川 蒼大']},
 {event:'男子10000m · 2組',start:'10:20',
  chuo:['杉本 憲亮','松尾 翼','七枝 直','鈴木 耕太郎','蒲生 悠','簡 子傑','門間 蒼大']},
 {event:'男子5000m · 1組',start:'11:10',
  waseda:['神先 強志','立迫 大徳','鈴木 勇飛','宮本 優希','辻 陽介','安江 悠登','髙久 拓己','武田 知典']},
 {event:'男子5000m · 2組',start:'11:30',
  waseda:['佐々木 哲','高橋 優喜','水出 依寿','高舘 友杜','和田 寛'],
  chuo:['井上 優人']}
];
export function decemberMeetEntries(team){
 return {entrySource:sheet,entryStatus:'entriesAnnounced',
  entries:heats.filter(heat=>heat[team]).map(heat=>({event:heat.event,start:heat.start,athletes:heat[team]}))};
}
