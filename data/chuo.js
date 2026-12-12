export const CHUO_SOURCE = 'https://chuo-ldt.net/';
export const CHUO_ROSTER_SOURCE = CHUO_SOURCE+'personal-list/';

// 2026 roster from the independent Chuo long-distance directory, checked 2026-12-13.
// High-school marks (asterisked by the club) and empty placeholders are omitted.
const profiles = [
  ["23_Fujita_Daichi", "藤田 大智", 4, "西脇工業", "13:28.68", "27:40.50", "1:02:01", "3:46.14", "", "8:19.39"],
  ["23_Goto_Ryutaro", "後藤 琉太朗", 4, "東海大学附属札幌", "13:52.95", "28:50.77", "1:06:36", "3:45.74", "", "8:04.69"],
  ["23_Honma_Hayate", "本間 颯", 4, "埼玉栄", "13:32.77", "27:45.05", "1:02:45", "", "", "7:58.64"],
  ["23_Ito_Haruki", "伊藤 春輝", 4, "川崎市立橘", "13:49.98", "28:58.66", "1:06:37", "", "", ""],
  ["23_Sakurai_hitoka", "櫻井 一夏", 4, "洛南", "", "", "", "", "", ""],
  ["23_Sato_Ren", "佐藤 蓮", 4, "仙台育英学園", "13:40.96", "28:38.27", "1:02:04", "3:44.81", "", "8:03.36"],
  ["23_Shibata_Daichi", "柴田 大地", 4, "洛南", "13:43.77", "28:15.98", "1:01:00", "3:44.96", "8:24.68", "7:56.32"],
  ["23_Suzuki_Kotaro", "鈴木 耕太郎", 4, "國學院大學久我山", "13:47.38", "28:37.51", "1:02:28", "", "", ""],
  ["23_Yamasaki_Sota", "山﨑 草太", 4, "西京", "", "29:46.48", "1:09:39", "", "8:40.71", ""],
  ["24_Aichi_Kazumu", "相地 一夢", 3, "豊川", "14:09.59", "29:42.95", "1:04:40", "", "", "8:20.67"],
  ["24_Harada_Nozomu", "原田 望睦", 3, "東京農大二", "", "29:18.45", "1:01:59", "", "", ""],
  ["24_Ikeda_Keijiro", "池田 慶次郎", 3, "山形南", "14:15.50", "30:12.04", "1:02:15", "", "", "8:37.84"],
  ["24_Kinoshita_Michiteru", "木下 道晴", 3, "鯖江", "", "30:20.91", "", "", "", ""],
  ["24_Miura_Shota", "三浦 彰太", 3, "須磨学園", "", "29:27.62", "1:06:08", "", "", "8:22.13"],
  ["24_Namikawa_Sota", "並川 颯太", 3, "洛南", "13:48.65", "28:06.90", "1:01:38", "3:48.74", "", "8:01.41"],
  ["24_Nanatsue_Nao", "七枝 直", 3, "関西大学北陽", "13:30.35", "28:15.58", "1:03:17", "3:45.14", "", "7:59.72"],
  ["24_Okada_Kaisei", "岡田 開成", 3, "洛南", "13:19.44", "27:37.06", "1:01:11", "3:40.96", "", "7:51.81"],
  ["24_Sato_Daisuke", "佐藤 大介", 3, "埼玉栄", "13:34.57", "28:10.82", "1:00:40", "3:50.14", "", "7:59.99"],
  ["24_Tahara_Kotaro", "田原 琥太郎", 3, "西条農業", "", "28:28.11", "1:01:57", "", "", "8:03.81"],
  ["24_Takayoshi_Harunoshin", "髙好 陽之心", 3, "鎌倉学園", "14:25.64", "30:06.67", "1:05:38", "3:58.27", "", "8:33.92"],
  ["24_Tanaka_Reo", "田中 伶央", 3, "笛吹", "13:59.36", "28:45.80", "1:03:50", "", "", "8:16.79"],
  ["25_Ando_Kaito", "安東 海音", 2, "和歌山北", "", "", "1:08:15", "", "", ""],
  ["25_Hamaguchi_Yamato", "濵口 大和", 2, "佐久長聖", "13:26.23", "27:53.85", "1:01:32", "3:40.65", "", "7:55.25"],
  ["25_Hasegawa_Hiroto", "長谷川 大翔", 2, "須磨学園", "14:05.18", "28:45.22", "", "3:56.08", "", "8:15.24"],
  ["25_Inoue_Yuto", "井上 優人", 2, "洛南", "14:19.62", "30:18.50", "", "3:54.24", "8:58.48", "8:14.28"],
  ["25_Ishikawa_Ao", "石川 蒼大", 2, "鳥栖工業", "", "29:35.22", "1:04:33", "", "", ""],
  ["25_Miyake_Yuto", "三宅 悠斗", 2, "洛南", "13:28.66", "27:44.45", "1:01:11", "3:41.27", "", "7:53.87"],
  ["25_Namae_Rintaro", "生江 倫太郎", 2, "学法石川", "", "29:51.33", "1:04:20", "", "", "8:27.25"],
  ["25_Sugimoto_Kensuke", "杉本 憲亮", 2, "高田", "14:12.38", "29:30.22", "1:02:08", "", "", "8:07.21"],
  ["25_Tsuji_Homare", "辻 誉", 2, "福岡第一", "", "28:43.39", "1:03:52", "3:56.99", "", ""],
  ["26_Iemitsu_Osuke", "家光 応輔", 1, "美方", "", "29:45.40", "", "", "", ""],
  ["26_Kaihara_Yuri", "貝原 悠里", 1, "洛南", "", "29:52.62", "", "", "", ""],
  ["26_Kamo_Yu", "蒲生 悠", 1, "宮崎日大", "", "29:29.29", "1:03:15", "", "", "8:09.72"],
  ["26_Kurimura_Ryo", "栗村 凌", 1, "学法石川", "13:21.99", "28:37.19", "", "3:44.33", "", ""],
  ["26_Matsuo_Tsubasa", "松尾 翼", 1, "飯塚", "13:51.93", "", "", "", "", ""],
  ["26_Monma_Sodai", "門間 蒼大", 1, "九州学院", "", "", "1:04:31", "", "", "8:11.42"],
  ["26_Sakai_Shuji", "酒井 崇史", 1, "佐久長聖", "", "", "", "", "", ""],
  ["26_Sueta_Ikumi", "末田 唯久海", 1, "学法石川", "13:59.76", "29:03.14", "1:02:24", "", "8:56.37", "8:14.75"],
  ["26_Tokuyama_Hiroki", "德山 博貴", 1, "市立西宮", "14:14.98", "30:08.56", "1:04:29", "", "", "8:07.80"],
  ["26_Tzu_Chieh_Chien", "簡 子傑", 1, "仙台育英学園", "13:39.61", "", "1:03:22", "3:39.00", "", "7:51.18"],
];

export const CHUO_ATHLETES = profiles.map(([id,name,grade,high_school,...marks])=>{
  const source=CHUO_SOURCE+'player/?p_name='+id;
  const profile={id:'chuo:'+id,name,grade,high_school,gender:'男',block:'長距離',
    clubSource:source,source_url:source,_profileSources:{high_school:CHUO_ROSTER_SOURCE},_pbSources:{}};
  const fields=['pb5000','pb10000','pbHalf','pb1500'];
  fields.forEach((field,index)=>{
    if(!marks[index])return;
    profile[field]=marks[index];
    profile._pbSources[field]=CHUO_ROSTER_SOURCE;
  });
  profile.specialtyPbs=['3000m障害','3000m'].flatMap((event,index)=>{
    const time=marks[fields.length+index];
    return time?[{event,time,source:CHUO_ROSTER_SOURCE}]:[];
  });
  return profile;
});

const athleteById=new Map(CHUO_ATHLETES.map(athlete=>[athlete.id.slice(5),athlete]));

export const CHUO_LEADERSHIP_SOURCE = 'https://chuo-tf.com/member-long/4th-grade/';
export const CHUO_LEADERSHIP = [
  [athleteById.get('23_Fujita_Daichi').name,'profileEkidenCaptain'],
  [athleteById.get('23_Yamasaki_Sota').name,'profileEkidenManager'],
];

// Team registration only. The organizer has yet to announce section assignments.
export const CHUO_HAKONE_TEAM_ENTRY = {
  title:'scheduleTeamEntry',
  published:'2026-12-10',
  source:'https://www.kgrr.org/files/competition/148/40/103hakoneteamentry1211.pdf',
  athletes:[
    '後藤 琉太朗','佐藤 蓮','柴田 大地','藤田 大智','本間 颯',
    '池田 慶次郎','岡田 開成','佐藤 大介','田原 琥太郎','並川 颯太','原田 望睦',
    '長谷川 大翔','濵口 大和','三宅 悠斗',
    '栗村 凌','末田 唯久海'
  ]
};

export const CHUO_EKIDEN = [{
  race:'zen',year:2026,edition:58,rank:5,total:'5:11:29',date:'2026-11-01',
  source:CHUO_SOURCE+'2026/11/01/261101result_zenkoku/',
  legs:[
    [1,'26_Tzu_Chieh_Chien','27:49',4],[2,'26_Kurimura_Ryo','32:42',13],
    [3,'24_Sato_Daisuke','33:45',3],[4,'23_Shibata_Daichi','34:12',9],
    [5,'25_Miyake_Yuto','35:41',5],[6,'24_Namikawa_Sota','36:54',2],
    [7,'24_Okada_Kaisei','51:44',5],[8,'23_Fujita_Daichi','58:42',9],
  ].map(([leg,athleteId,time,rank])=>({leg,name:athleteById.get(athleteId).name,time,rank})),
}];

export const CHUO_RESULTS = [
  ['23_Fujita_Daichi','1:02:01',2,true],['25_Miyake_Yuto','1:02:28',3],['24_Okada_Kaisei','1:03:19',4],
  ['24_Sato_Daisuke','1:03:19',5],['26_Tzu_Chieh_Chien','1:03:22',6,true],['23_Shibata_Daichi','1:03:26',9],
].map(([athleteId,time,rank,pb=false])=>{
  const {id,name,grade}=athleteById.get(athleteId);
  return {id:'chuo:arakawa-20261129:'+id.slice(5),athleteId:id,name,year:2026,date:'2026-11-29',
    status:'student',gradeAtRace:grade,unit:'中央大学',gender:'男',
    meet:'The Challenge Race ARAKAWA 42',event:'ハーフマラソン',time,rank,pb,
    verification:'primary',source:CHUO_SOURCE+'2026/11/29/261128result_nssu334/'};
});
