// Public university announcements only. Keep this feature separate from active
// rosters, athlete histories and university rankings. Times retain source precision.
export const FRESHMEN_2027={
 waseda:{
  published:'2026-12-20',
  source:'https://waseda-ac.jp/news/detail/1065',
  athletes:[
   {name:'梅田 大陸',school:'須磨学園',pref:'兵庫',mark:'13:51.62',leg:1,time:'29:54',rank:28},
   {name:'大熊 寛和',school:'専修大松戸',pref:'千葉',mark:'14:20.14'},
   {name:'藤井 雄大',school:'宮崎日大',pref:'宮崎',mark:'13:47.07',leg:1,time:'29:44',rank:23},
   {name:'宮川 大樹',school:'八千代松陰',pref:'千葉',mark:'13:58.77',leg:3,time:'24:06',rank:8},
   {name:'米永 侑悟',school:'鹿児島工業',pref:'鹿児島',mark:'13:39.86'},
   {name:'野中 志貴',school:'浜松工業',pref:'静岡',mark:'14:27.1'},
   {name:'足立 昌汰',school:'須磨学園',pref:'兵庫',mark:'14:28.84',leg:6,time:'14:30',rank:5}
  ]
 },
 chuo:{
  published:'2026-12-14',
  source:'https://chuo-tf.com/rikujobu/wp-content/uploads/2026/12/cc073ab003bad5b022261f148e4e9090.pdf',
  athletes:[
   {name:'吉田 星',school:'東海大札幌',pref:'北海道',mark:'13:34.92',leg:1,time:'28:34',rank:1},
   {name:'赤坂 直人',school:'佐久長聖',pref:'長野',mark:'13:56.92',leg:7,time:'13:53',rank:1,record:true},
   {name:'大沼 光琉',school:'豊川',pref:'愛知',mark:'14:01.96',leg:1,time:'29:29',rank:16},
   {name:'市川 太羅',school:'仙台育英',pref:'宮城',mark:'14:10.99',reserve:true},
   {name:'久保 和寛',school:'九州学院',pref:'熊本',mark:'14:12.64',leg:3,time:'24:09',rank:10},
   {name:'出口 幸汰',school:'宮崎日大',pref:'宮崎',mark:'14:28.10',leg:3,time:'24:28',rank:22},
   {name:'柳本 直輝',school:'埼玉栄',pref:'埼玉',mark:'14:31.90',leg:6,time:'14:15',rank:1},
   {name:'須古星 駿太',school:'洛南',pref:'京都',mark:'14:34.60',reserve:true},
   {name:'宮﨑 空',school:'洛南',pref:'京都',mark:'14:34.71'}
  ]
 }
};

// JAAF men's results, pp. 11–14 (awards and team totals), pp. 15–21 (individual legs).
export const MIYAKOOJI_2026={
 date:'2026-12-20',
 entries:'https://www.jaaf.or.jp/files/competition/document/2079-4.pdf#page=2',
 results:'https://www.jaaf.or.jp/files/competition/document/2079-7.pdf',
 km:{1:10,2:3,3:8.1075,4:8.0875,5:3,6:5,7:5},
 teams:{
  '埼玉栄':{rank:1,time:'2:01:27'},
  '佐久長聖':{rank:2,time:'2:01:30'},
  '九州学院':{rank:4,time:'2:02:04'},
  '八千代松陰':{rank:9,time:'2:02:54'},
  '豊川':{rank:10,time:'2:03:09'},
  '須磨学園':{rank:21,time:'2:04:20'},
  '東海大札幌':{rank:26,time:'2:05:28'},
  '宮崎日大':{rank:32,time:'2:05:53'}
 }
};
