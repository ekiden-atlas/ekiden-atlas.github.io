// Public university announcements only. Keep this feature separate from active
// rosters, athlete histories and university rankings. Times retain source precision.
export const FRESHMEN_2027={
 waseda:{
  published:'2026-12-20',
  source:'https://waseda-ac.jp/news/detail/1065',
  athletes:[
   {name:'梅田 大陸',school:'須磨学園',pref:'兵庫',mark:'13:51.62',shortMarks:[['1500 m','3:45.69'],['3000 m','8:03.94']],leg:1,time:'29:54',rank:28},
   {name:'大熊 寛和',school:'専修大松戸',pref:'千葉',mark:'14:20.14'},
   {name:'藤井 雄大',school:'宮崎日大',pref:'宮崎',mark:'13:47.07',shortMarks:[['1500 m','3:42.73'],['3000 m','8:11.33']],leg:1,time:'29:44',rank:23},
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

// JAAF document ID, PDF page, event (numeric = relay leg), time, place.
// For timed finals only use an overall place when published as such.
export const FRESHMEN_HIGHLIGHTS={
 '梅田 大陸':[[2065,21,'5000 m','13:51.62',3],[2052,24,'1500 m','3:45.69',5],[1993,18,4,'24:07',27]],
 '大熊 寛和':[[2052,25,'5000 m','14:20.14',15]],
 '藤井 雄大':[[2065,21,'5000 m','13:50.52',2],[2052,26,'5000 m','14:00.64',5],[1999,5,1,'19:47',5],[1993,18,4,'23:06',2]],
 '宮川 大樹':[[1993,17,3,'24:20',14]],
 '米永 侑悟':[[2065,21,'5000 m','13:53.74',5],[2052,26,'5000 m','13:39.86',3],[1999,9,5,'24:39',4]],
 '足立 昌汰':[[1993,16,2,'8:23',21]],
 '吉田 星':[[2052,24,'1500 m','3:44.31',1],[2052,26,'5000 m','13:36.34',2],[1999,5,1,'19:49',6],[1993,15,1,'29:35',12]],
 '赤坂 直人':[[2065,11,'3000 m SC','8:45.23',7],[2052,33,'3000 m SC','8:56.14',4],[1993,18,4,'23:40',13]],
 '大沼 光琉':[[2065,21,'5000 m','14:04.43',7],[2052,25,'5000 m','14:15.98'],[1999,5,1,'20:08',17],[1993,15,1,'30:10',30]],
 '市川 太羅':[[2062,9,'1500 m','3:58.86',1]],
 '久保 和寛':[[2065,21,'5000 m','14:12.64',8],[2052,25,'5000 m','14:23.39']],
 '出口 幸汰':[[2052,25,'5000 m','14:48.87'],[1993,21,7,'14:31',12]],
 '柳本 直輝':[[1993,17,3,'24:58',43]]
};
