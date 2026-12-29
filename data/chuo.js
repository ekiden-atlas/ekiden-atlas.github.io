import {chuoDecemberResults} from './waseda-december-meet.js';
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

// Editorial main events based on documented championship appearances and school records.
const schoolRecordsSource='https://chuo-tf.com/chuo-univ-records/';
const collegiateChampionships='https://chuoekiden.blogspot.com/2026/05/52124_0207354431.html';
const japaneseChampionships='https://chuoekiden.blogspot.com/2026/06/61214_01809935606.html';
const mainEvents={
  '23_Shibata_Daichi':['3000m障害',schoolRecordsSource],
  '23_Yamasaki_Sota':['3000m障害','https://www.chuo-u.ac.jp/hakumon_chuo/athlete/2026/09/87956/'],
  '26_Sueta_Ikumi':['3000m障害',collegiateChampionships],
  '26_Tokuyama_Hiroki':['3000m障害',collegiateChampionships],
  '23_Fujita_Daichi':['5000m',japaneseChampionships],
  '24_Okada_Kaisei':['5000m',schoolRecordsSource],
  '25_Miyake_Yuto':['5000m',japaneseChampionships],
  '26_Kurimura_Ryo':['5000m','https://www.chuo-u.ac.jp/activities/club/sports/news/2026/08/87684/'],
  '26_Tzu_Chieh_Chien':['1500m','https://chuoekiden.blogspot.com/2026/09/92628_01594588724.html'],
  '24_Sato_Daisuke':['ハーフマラソン',schoolRecordsSource],
};

// Verified basic profile fields from official Chuo grade rosters and the Hakone 2027 guide.
const gradeSources={
  4:'https://chuo-tf.com/member-long/4th-grade/',
  3:'https://chuo-tf.com/member-long/3rd-grade/',
  2:'https://chuo-tf.com/member-long/2nd-grade/',
  1:'https://chuo-tf.com/member-long/1st-grade/',
};
const hakoneGuideSource='https://www.rikujyokyogi.co.jp/archives/222754';
const waSteepleSource='https://worldathletics.org/world-rankings/3000msc/men?rankDate=2026-12-08&regionType=area&page=1&region=asia';
// [affiliation (学部・学科), birthday (YYYY-MM-DD), reading (ふりがな), optional birthdaySource]
const basicProfiles={
  '23_Fujita_Daichi':['文学部・人文社会学科-東洋史学専攻','2004-07-12','ふじた だいち'],
  '23_Goto_Ryutaro':['文学部・人文社会学科-国文学専攻','2004-04-15','ごとう りゅうたろう'],
  '23_Honma_Hayate':['経済学部・経済学科','2004-09-15','ほんま はやて'],
  '23_Ito_Haruki':['法学部・政治学科','2005-02-02','いとう はるき'],
  '23_Sato_Ren':['法学部・法律学科','2005-02-09','さとう れん'],
  '23_Shibata_Daichi':['文学部・人文社会学科-日本史学専攻','2004-11-02','しばた だいち'],
  '23_Suzuki_Kotaro':['法学部・法律学科','2004-06-03','すずき こうたろう'],
  '23_Yamasaki_Sota':['文学部・人文社会学科-学びのパスポートプログラム','2004-10-19','',waSteepleSource],
  '24_Aichi_Kazumu':['理工学部・情報工学科'],
  '24_Harada_Nozomu':['文学部・人文社会学科-日本史学専攻','2005-10-24','はらだ のぞむ'],
  '24_Ikeda_Keijiro':['経済学部・経済学科','2005-05-11','いけだ けいじろう'],
  '24_Miura_Shota':['文学部・人文社会学科-フランス語文学文化専攻'],
  '24_Namikawa_Sota':['法学部・法律学科','2005-04-11','なみかわ そうた'],
  '24_Nanatsue_Nao':['法学部・法律学科','2006-03-17','ななつえ なお'],
  '24_Okada_Kaisei':['法学部・法律学科','2005-08-30','おかだ かいせい'],
  '24_Sato_Daisuke':['文学部・人文社会学科-日本史学専攻','2005-04-30','さとう だいすけ'],
  '24_Tahara_Kotaro':['文学部・人文社会学科-学びのパスポートプログラム','2005-05-25','たはら こたろう'],
  '24_Takayoshi_Harunoshin':['経済学部・経済学科'],
  '24_Tanaka_Reo':['文学部・人文社会学科-学びのパスポートプログラム','2006-01-30','たなか れお'],
  '25_Ando_Kaito':['文学部・人文社会学科-社会情報学専攻'],
  '25_Hamaguchi_Yamato':['法学部・法律学科','2006-05-03','はまぐち やまと'],
  '25_Hasegawa_Hiroto':['文学部・人文社会学科-日本史学専攻','2006-09-22','はせがわ ひろと'],
  '25_Inoue_Yuto':['法学部・法律学科'],
  '25_Ishikawa_Ao':['文学部・人文社会学科-学びのパスポートプログラム'],
  '25_Miyake_Yuto':['文学部・人文社会学科-学びのパスポートプログラム','2006-12-11','みやけ ゆうと'],
  '25_Namae_Rintaro':['法学部・法律学科'],
  '25_Sugimoto_Kensuke':['文学部・人文社会学科-学びのパスポートプログラム','2006-10-05','すぎもと けんすけ'],
  '25_Tsuji_Homare':['文学部・人文社会学科-学びのパスポートプログラム'],
  '26_Iemitsu_Osuke':['文学部・人文社会学科-社会情報学専攻'],
  '26_Kaihara_Yuri':['法学部・政治学科'],
  '26_Kamo_Yu':['法学部・法律学科','2007-04-17','かもう ゆう'],
  '26_Kurimura_Ryo':['法学部・法律学科','2007-07-04','くりむら りょう'],
  '26_Matsuo_Tsubasa':['文学部・人文社会学科-学びのパスポートプログラム'],
  '26_Monma_Sodai':['法学部・法律学科','2007-04-13','もんま そうだい'],
  '26_Sakai_Shuji':['文学部・人文社会学科-学びのパスポートプログラム'],
  '26_Sueta_Ikumi':['法学部・政治学科','2008-03-02','すえだ いくみ'],
  '26_Tokuyama_Hiroki':['法学部・法律学科','2007-07-03','とくやま ひろき'],
  '26_Tzu_Chieh_Chien':['文学部・人文社会学科-英語文学文化専攻','2007-04-05','かん しけつ'],
};

const students = profiles.map(([id,name,grade,high_school,...marks])=>{
  const source=CHUO_SOURCE+'player/?p_name='+id;
  const profile={id:'chuo:'+id,name,grade,high_school,gender:'男',block:'長距離',
    clubSource:source,source_url:source,_profileSources:{high_school:CHUO_ROSTER_SOURCE},_pbSources:{}};
  if(basicProfiles[id]){
    const [affiliation,birthday,reading,birthdaySource]=basicProfiles[id];
    if(affiliation){
      profile.affiliation=affiliation;
      profile._profileSources.affiliation=gradeSources[grade];
    }
    if(birthday){
      profile.birthday=birthday;
      profile._profileSources.birthday=birthdaySource||hakoneGuideSource;
    }
    if(reading)profile.reading=reading;
  }
  if(mainEvents[id]){
    const [event,eventSource]=mainEvents[id];
    profile.mainEvent=event;
    profile._profileSources.mainEvent=eventSource;
  }
  const fields=['pb5000','pb10000','pbHalf','pb1500'];
  fields.forEach((field,index)=>{
    if(!marks[index])return;
    profile[field]=marks[index];
    profile._pbSources[field]=CHUO_ROSTER_SOURCE;
  });
  const best=chuoDecemberResults.find(row=>row.name===name&&(row.pb||row.debut));
  if(best&&(!profile.pb10000||best.time<profile.pb10000)){
    profile.pb10000=best.time;
    profile._pbSources.pb10000=best.source;
  }
  profile.specialtyPbs=['3000m障害','3000m'].flatMap((event,index)=>{
    const time=marks[fields.length+index];
    return time?[{event,time,source:CHUO_ROSTER_SOURCE}]:[];
  });
  return profile;
});

const chuoHakone102Entry='https://www.kgrr.org/files/upload/202512/102teamentry.pdf';
const chuoGraduation2026='https://www.chuo-u.ac.jp/activities/sportspromotion/news/2025/12/83748/';
const jaaf202610000='https://www.jaaf.or.jp/files/competition/document/2031-7.pdf';
// 2026 graduating class (Hakone 102 4th-year entries) matching Waseda's 2026 alumni schema.
const alumni2026=[
  ['22_Tameike_Ita','溜池 一太','洛南','SGH','2003-09-23','ためいけ いった','13:25.11','27:52.18','1:03:18','',jaaf202610000,'https://www.hakone-ekiden.jp/record/person.php?rid=7490'],
  ['22_Yoshii_Shunsuke','吉居 駿恭','仙台育英学園','法学部','2003-04-08','よしい しゅんすけ','13:22.01','27:44.48','1:03:45',''],
  ['22_Yoshinaka_Yuta','吉中 祐太','豊浦','文学部','2003-10-30','よしなか ゆうた','13:31.73','28:23.21','1:00:45',''],
  ['22_Shirakawa_Hinata','白川 陽大','大塚','文学部','2004-01-26','しらかわ ひなた','13:52.70','28:45.07','1:01:34',''],
  ['22_Orii_Kosei','折居 幸成','横須賀（神奈川）','法学部','2003-10-13','おりい こうせい','14:19.20','29:40.12','1:02:45',''],
].map(([id,name,high_school,affiliation,birthday,reading,pb5000,pb10000,pbHalf,pb1500,affSource,clubSource])=>{
  const profile={
    id:'chuo:'+id,name,grade:null,high_school,gender:'男',block:'長距離',
    affiliation,birthday,reading,
    graduation_year:2026,graduation_source:chuoGraduation2026,
    source_url:clubSource||chuoGraduation2026,
    ...(clubSource?{clubSource}:{}),
    _profileSources:{high_school:chuoHakone102Entry,affiliation:affSource||chuoGraduation2026,birthday:chuoGraduation2026},
    _pbSources:{},
    specialtyPbs:[],
  };
  [['pb5000',pb5000],['pb10000',pb10000],['pbHalf',pbHalf],['pb1500',pb1500]].forEach(([field,val])=>{
    if(!val)return;
    profile[field]=val;
    profile._pbSources[field]=chuoHakone102Entry;
  });
  return profile;
});

export const CHUO_ATHLETES = [...students, ...alumni2026];

const athleteById=new Map(students.map(athlete=>[athlete.id.slice(5),athlete]));

export const CHUO_LEADERSHIP_SOURCE = 'https://chuo-tf.com/member-long/4th-grade/';
export const CHUO_LEADERSHIP = [
  [athleteById.get('23_Fujita_Daichi').name,'profileEkidenCaptain'],
  [athleteById.get('23_Yamasaki_Sota').name,'profileEkidenManager'],
];

// Official チームエントリー published 2026-12-10. Keep this list beside the later section sheet.
export const CHUO_HAKONE_TEAM_ENTRY = {
  title:'scheduleTeamEntry',
  published:'2026-12-10',
  source:'https://www.hakone-ekiden.jp/_assets/2026/68fa4648555752ea477a8b3387d2a1dd30f01441.pdf#page=5',
  athletes:[
    '後藤 琉太朗','佐藤 蓮','柴田 大地','藤田 大智','本間 颯',
    '池田 慶次郎','岡田 開成','佐藤 大介','田原 琥太郎','並川 颯太','原田 望睦',
    '長谷川 大翔','濵口 大和','三宅 悠斗',
    '栗村 凌','末田 唯久海'
  ]
};

// Official 区間エントリー published 2026-12-29, before race-day member changes.
// 藤田 大智 is marked 駅伝主将 on that sheet.
export const CHUO_HAKONE_SECTION_ENTRY = {
  title:'scheduleMemberEntry',
  published:'2026-12-29',
  orderedLegs:true,
  source:'https://www.hakone-ekiden.jp/_assets/2026/c5e67c2046e30bb4a762f49d9874b6cb912503a1.pdf#page=5',
  athletes:[
    '濵口 大和','池田 慶次郎','本間 颯','岡田 開成','長谷川 大翔',
    '並川 颯太','田原 琥太郎','栗村 凌','佐藤 大介','原田 望睦'
  ],
  reserves:['後藤 琉太朗','佐藤 蓮','柴田 大地','藤田 大智','三宅 悠斗','末田 唯久海']
};
