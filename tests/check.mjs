import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
const dir=resolve(import.meta.dirname,'..');
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
globalThis.document={documentElement:{lang:'zh-CN'}};
const {ROSTER,FEATURED}=await import('../data/roster.js');
const {RECENT_EKIDEN}=await import('../data/recent-ekiden.js');
const {t,language,setLanguage,loadLanguage}=await import('../js/i18n.js');
// zh-Hant copy is a lazy chunk; until it loads, setLanguage('zh-Hant') is a no-op.
setLanguage('zh-Hant');
assert.equal(language(),'ja');
await loadLanguage('zh-Hant');
const {footerMailAddresses}=await import('../js/footer-contact.js');
assert.deepEqual(footerMailAddresses(),['yileshi25@gmail.com','Eileen00705@163.com']);
const {staticCourse,courseText,streetViewPanoUrl,streetViewEmbedUrl,formatPace:formatCoursePace,computeKmGradients,localGradientAt}=await import('../js/ekiden-course.js');
assert.equal(formatCoursePace('1:00:28',21.3),'2:50/km');
assert.equal(formatCoursePace('',21.3),'');
{
 const grad=computeKmGradients([[0,10],[1,60],[2,30],[2.5,35]],2.5);
 assert.equal(grad.segments.length,3);
 assert.equal(grad.segments[0].grade,5);
 assert.equal(grad.segments[1].grade,-3);
 assert.equal(grad.steepestUp.grade,5);
 assert.equal(grad.steepestDown.grade,-3);
 assert.equal(localGradientAt([{x:0,e:10},{x:1,e:60}],0.5),5);
}
const {gradePaceFactor,buildGapTimeline,sampleTimeline,formatClock,formatPaceSec}=await import('../js/ekiden-3d.js');
const {followBearing,advanceTime,playbackDelta}=await import("../js/ekiden-3d.js");
assert.equal(playbackDelta(0,3000),0);
assert.equal(playbackDelta(1000,1016),0.016);
assert.equal(playbackDelta(1000,2000),0.1);
assert.equal(advanceTime(0,0.5,40,100),20);
assert.equal(advanceTime(99,1,40,100),100);
assert.ok(followBearing(359,1,0.1)>359);
assert.ok(followBearing(0,120,0.1)<=1.201);
{
 const {EKIDEN_LANDMARKS}=await import("../data/ekiden-landmarks.js");
 const course=JSON.parse(readFileSync(new URL("../data/ekiden-course-hak.json",import.meta.url)));
 for(const leg of [5,6]){
  const peak=course.legs[leg-1].profile.reduce((a,b)=>a[1]>b[1]?a:b);
  assert.ok(Math.abs(EKIDEN_LANDMARKS.hak[leg].find(l=>l.art==="hakone_peak_torii.webp").km-peak[0])<0.05);
 }
}
{
  const {advanceShot,buildCommentary,buildCourse,directorTarget,profileAt,slopeBand}=await import('../js/ekiden-director.js');
  const {EKIDEN_LANDMARKS}=await import('../data/ekiden-landmarks.js');
  assert.deepEqual([-1,-0.9,0.9,1,3,6].map(g=>slopeBand(g).key),
    ['ec3dDown','ec3dFlat','ec3dFlat','ec3dGentle','ec3dClimb','ec3dSteep']);
  // A tight switchback must keep the original tip for the runner while
  // both follow cameras take a gentler turn. Extra vertices have no weight.
  const corner=[[35,139],[35.01,139],[35,139]];
  const line={totalKm:2,nodes:[{d:0,grade:0},{d:2,grade:0}]};
  const simple=buildCourse(corner,line,[]);
  const dense=buildCourse([corner[0],[35.0099,139],...corner.slice(1)],line,[]);
  assert.deepEqual(simple.position(1).coord,[139,35.01]);
  for(const directed of [true,false]){
    const middle=simple.center(1,13.6,directed);
    assert.ok(middle[1]<35.01&&middle[1]>35.009);
    assert.ok(simple.center(1,17,directed)[1]>middle[1]);
    assert.ok(Math.abs(dense.center(1,13.6,directed)[1]-middle[1])<1e-10);
  }
  const initial={bearing:359,pitch:48,offset:0};
  const limited=advanceShot(initial,{bearing:377,pitch:35,offset:0.8},1);
  assert.deepEqual([limited.bearing,limited.pitch],[360,46.75]);
  assert.ok(limited.offset<=0.071);
  const records=await import("../data/ekiden-official-history.js");
  for(const [rows,unit] of [[records.HAKONE_SECTION_RECORDS.filter(r=>r.scope==="school"),"早稲田大学"],[records.CHUO_HAKONE_SCHOOL_RECORDS,"中央大学"]]){
    assert.deepEqual(rows.map(r=>r.leg),[1,2,3,4,5,6,7,8,9,10]);
    assert.ok(rows.every(r=>r.unit===unit&&r.scope==="school"&&r.source==="https://www.hakone-ekiden.jp/record/university-sections.php"));
  }
  assert.equal(records.CHUO_HAKONE_SCHOOL_RECORDS[7].year,2005);
  for(const id of ['hak','zen','izu']){
    const {legs}=JSON.parse(readFileSync(new URL(`../data/ekiden-course-${id}.json`,import.meta.url)));
    for(const leg of legs){
      const fallback=staticCourse(leg,t);
      assert.match(fallback,/<polyline points="/);
      assert.match(fallback,/data-3d-reload/);
      assert.doesNotMatch(fallback,/NaN|undefined|Infinity|https?:|ec3dStatic/);
    }
    for(const leg of legs){
      const landmarks=EKIDEN_LANDMARKS[id][leg.leg];
      const tl=buildGapTimeline(leg.profile,leg.km);
      const course=buildCourse(leg.path,tl,landmarks);
      // Measure frame-to-frame changes in camera velocity across the
      // entire leg. A steady pan has zero second difference.
      for(const directed of [false,true]){
        assert.deepEqual(course.center(0,13.6,directed),course.position(0).coord);
        assert.deepEqual(course.center(leg.km,13.6,directed),course.position(leg.km).coord);
        const secondDiff=(a,b,c)=>Math.hypot(a[0]+c[0]-2*b[0],a[1]+c[1]-2*b[1]);
        let raw=0,filtered=0,prev,last;
        for(let d=0;d<leg.km;d+=0.01){
          const road=course.position(d).coord;
          const center=course.center(d,13.6,directed);
          assert.ok(Math.hypot(road[0]-center[0],road[1]-center[1])<0.00085);
          if(prev){
            raw+=secondDiff(prev.road,last.road,road)**2;
            filtered+=secondDiff(prev.center,last.center,center)**2;
          }
          prev=last;
          last={road,center};
        }
        assert.ok(filtered<raw,`${id} leg ${leg.leg} should smooth camera motion`);
      }
      const runs=course.colors.features;
      assert.equal(runs[0].properties.start,0);
      assert.equal(runs.at(-1).properties.end,leg.km);
      runs.forEach(({properties,geometry},index)=>{
        const {start,end,color}=properties;
        assert.ok(end>start);
        assert.equal(color,slopeBand(profileAt(tl.nodes,(start+end)/2).grade).color);
        if(index)assert.deepEqual(geometry.coordinates[0],runs[index-1].geometry.coordinates.at(-1));
      });
      for(const node of tl.nodes){
        const target=directorTarget(course,node,359);
        assert.ok(Math.abs(target.bearing-359)<=18&&target.pitch>=35&&target.pitch<=57);
        assert.ok(target.offset>=-0.851&&target.offset<=0.801);
        assert.ok(Math.abs(profileAt(tl.nodes,node.d).t-node.t)<1e-6);
      }
      for(const lm of course.bridges){
        assert.ok(directorTarget(course,{d:lm.km,grade:0},0).offset<0);
      }
      assert.ok(directorTarget(course,tl.nodes.at(-1),0).offset>0.7);
      for(const lang of ['ja','zh','zh-Hant']){
        setLanguage(lang);
        const local=landmarks.map(lm=>({km:lm.km,label:lm.label[lang],note:lm.note[lang]}));
        const finish=leg.leg===legs.length||(id==='hak'&&leg.leg===5);
        const chapters=buildCommentary(course,local,leg,finish,t);
        assert.equal(chapters[0].start,0);
        assert.equal(chapters.at(-2).start,leg.km-0.5);
        assert.equal(chapters.at(-1).body,t(finish?'ec3dFinished':'ec3dExchanged'));
        chapters.forEach(({start,end,title,body},i)=>{
          if(i<chapters.length-1)assert.ok(end-start>=0.399);
          if(i)assert.equal(chapters[i-1].end,start);
          assert.ok(title&&body&&!/ec3d|undefined|\{/.test(title+body));
        });
        for(const landmark of local){
          assert.equal(chapters.findLast(c=>c.start<=landmark.km).body,landmark.note);
        }
      }
    }
  }
  setLanguage('ja');
}
assert.ok(gradePaceFactor(8)>gradePaceFactor(0)&&gradePaceFactor(0)>gradePaceFactor(-5));
{
 const tl=buildGapTimeline([[0,35,35.24,139.12],[1,115,35.23,139.10],[2,85,35.22,139.08]],2,360);
 assert.equal(Math.round(tl.nodes.at(-1).t),360);
 const mid=sampleTimeline(tl,180);
 assert.ok(mid.d>0&&mid.d<2&&mid.pace>0);
 assert.equal(formatClock(3628),'1:00:28');
 assert.equal(formatPaceSec(170),'2:50/km');
}
assert.equal(language(),'ja');
const {parseTime,formatPace}=await import('../js/data.js');
assert.equal(ROSTER.length,51);
const {COMPETITIONS}=await import('../data/competition-schedule.js');
const {athleteKey}=await import('../js/athlete-names.js');
const {OFFICIAL_CLUB_ROSTER}=await import('../data/official-club-roster.js');
const rosterKeys=new Set(OFFICIAL_CLUB_ROSTER.filter(row=>row.block==='長距離').map(row=>athleteKey(row.name)));
{
 const {CHUO_COMPETITIONS}=await import('../data/chuo-schedule.js');
 const {CHUO_RESULTS}=await import('../data/chuo-2026-results.js');
 const {CHUO_ATHLETES}=await import('../data/chuo.js');
 const {ADDITIONAL_RESULTS_2026}=await import('../data/race-date-audit-2026.js');
 for(const [list,unique,starts] of [[COMPETITIONS,16,16],[CHUO_COMPETITIONS,14,15]]){
  const meets=list.filter(row=>row.start==='2026-12-27'&&row.title.includes('早稲田'));
  assert.equal(meets.length,1);
  const {entries,entrySource}=meets[0];
  const chuo=list===CHUO_COMPETITIONS;
  const results=(chuo?CHUO_RESULTS:ADDITIONAL_RESULTS_2026).filter(row=>row.date===meets[0].start&&row.meet===meets[0].resultMeet);
  const roster=chuo?CHUO_ATHLETES:OFFICIAL_CLUB_ROSTER;
  assert.equal(results.length,chuo?13:15);
  assert.equal(new Set(results.map(row=>row.id)).size,results.length);
  assert.equal(new Set(results.map(row=>row.name)).size,results.length);
  assert.equal(results.filter(row=>row.pb).length,chuo?5:1);
  for(const row of results){
   const profile=roster.find(a=>athleteKey(a.name)===athleteKey(row.name));
   assert.equal(profile.grade,row.gradeAtRace);
   if(chuo)assert.equal(profile.id,row.athleteId);
   assert.match(row.source,/^https:\/\/x\.com\/Waseda_Kyoso\/status\/\d+$/);
   assert.ok(row.rank>0&&parseTime(row.time)>0);
   if(row.pb||row.debut)assert.equal((chuo?profile:ROSTER.find(a=>a.name===row.name))['pb'+parseInt(row.event)],row.time);
  }
  if(!entrySource.endsWith('6b2a497f74941.pdf'))continue; // later announcements may revise entries
  for(const entry of entries)for(const name of entry.athletes){
   const mark=results.filter(row=>row.name===name&&entry.event==='男子'+row.event+' · '+row.stage);
   const status=entry.nonFinish?.[name]?.[0];
   assert.equal(mark.length,status?0:1);
   if(status)assert.equal(status,chuo?'DNS':'DNF');
  }
  const names=entries.flatMap(e=>e.athletes);
  assert.equal(names.length,starts);
  assert.equal(new Set(names).size,unique);
  assert.equal(new Set(entries.flatMap(e=>e.athletes.map(n=>e.event+n))).size,starts);
 }
}
const hakoneEntry=COMPETITIONS.find(meet=>meet.id==='hakone-2027');
const hakoneAthletes=[
 '工藤 慎作','小平 敦之','山﨑 一吹',
 '大和田 春','瀬間 元輔','山口 竣平','吉倉 ナヤブ直希',
 '鈴木 琉胤','多田 真','堀野 正太','山田 晃央',
 '上杉 敦史','新妻 遼己','本田 桜二郎','増子 陽太','若狭 奏汰'
];
assert.equal(hakoneEntry.entryStatus,'entriesAnnounced');
assert.equal(hakoneEntry.entryHeading,'scheduleRelayEntries');
assert.equal(hakoneEntry.entrySource,'https://www.hakone-ekiden.jp/topics/bfa6ff6ccc5fbed411e4d5f8f04a8d45e32d7653.html');
assert.equal(hakoneEntry.entries.length,2);
assert.equal(hakoneEntry.entries[0].title,'scheduleTeamEntry');
assert.equal(hakoneEntry.entries[0].published,'2026-12-10');
assert.equal(hakoneEntry.entries[0].source,'https://www.hakone-ekiden.jp/_assets/2026/68fa4648555752ea477a8b3387d2a1dd30f01441.pdf');
assert.deepEqual(hakoneEntry.entries[0].athletes,hakoneAthletes);
assert.ok(hakoneAthletes.every(name=>rosterKeys.has(athleteKey(name))));
assert.equal(hakoneAthletes[2].codePointAt(1),0xFA11);
const hakoneSectionAthletes=[
 '本田 桜二郎','鈴木 琉胤','多田 真','増子 陽太','工藤 慎作',
 '山﨑 一吹','山田 晃央','若狭 奏汰','小平 敦之','瀬間 元輔'
];
const hakoneSectionReserves=['大和田 春','山口 竣平','吉倉 ナヤブ直希','堀野 正太','上杉 敦史','新妻 遼己'];
assert.equal(hakoneEntry.entries[1].title,'scheduleMemberEntry');
assert.equal(hakoneEntry.entries[1].published,'2026-12-29');
assert.equal(hakoneEntry.entries[1].orderedLegs,true);
assert.equal(hakoneEntry.entries[1].source,'https://www.hakone-ekiden.jp/_assets/2026/c5e67c2046e30bb4a762f49d9874b6cb912503a1.pdf#page=4');
assert.deepEqual(hakoneEntry.entries[1].athletes,hakoneSectionAthletes);
assert.deepEqual(hakoneEntry.entries[1].reserves,hakoneSectionReserves);
assert.deepEqual([...hakoneSectionAthletes,...hakoneSectionReserves].sort(),[...hakoneAthletes].sort());
assert.equal(hakoneSectionAthletes[5].codePointAt(1),0xFA11);
{
 const {CHUO_ATHLETES,CHUO_HAKONE_TEAM_ENTRY,CHUO_HAKONE_SECTION_ENTRY}=await import('../data/chuo.js');
 const chuoHakoneAthletes=[
  '後藤 琉太朗','佐藤 蓮','柴田 大地','藤田 大智','本間 颯',
  '池田 慶次郎','岡田 開成','佐藤 大介','田原 琥太郎','並川 颯太','原田 望睦',
  '長谷川 大翔','濵口 大和','三宅 悠斗',
  '栗村 凌','末田 唯久海'
 ];
 const chuoSectionAthletes=[
  '濵口 大和','池田 慶次郎','本間 颯','岡田 開成','長谷川 大翔',
  '並川 颯太','田原 琥太郎','栗村 凌','佐藤 大介','原田 望睦'
 ];
 const chuoSectionReserves=['後藤 琉太朗','佐藤 蓮','柴田 大地','藤田 大智','三宅 悠斗','末田 唯久海'];
 const chuoByKey=new Map(CHUO_ATHLETES.map(row=>[athleteKey(row.name),row]));
 assert.equal(CHUO_HAKONE_TEAM_ENTRY.title,'scheduleTeamEntry');
 assert.equal(CHUO_HAKONE_TEAM_ENTRY.published,'2026-12-10');
 assert.deepEqual(CHUO_HAKONE_TEAM_ENTRY.athletes,chuoHakoneAthletes);
 assert.equal(CHUO_HAKONE_SECTION_ENTRY.title,'scheduleMemberEntry');
 assert.equal(CHUO_HAKONE_SECTION_ENTRY.published,'2026-12-29');
 assert.equal(CHUO_HAKONE_SECTION_ENTRY.orderedLegs,true);
 assert.equal(CHUO_HAKONE_SECTION_ENTRY.source,'https://www.hakone-ekiden.jp/_assets/2026/c5e67c2046e30bb4a762f49d9874b6cb912503a1.pdf#page=5');
 assert.deepEqual(CHUO_HAKONE_SECTION_ENTRY.athletes,chuoSectionAthletes);
 assert.deepEqual(CHUO_HAKONE_SECTION_ENTRY.reserves,chuoSectionReserves);
 assert.deepEqual([...chuoSectionAthletes,...chuoSectionReserves].sort(),[...chuoHakoneAthletes].sort());
 for(const name of [...chuoSectionAthletes,...chuoSectionReserves]){
  const grade=chuoByKey.get(athleteKey(name))?.grade;
  assert.ok([1,2,3,4].includes(grade),`chuo hakone ${name} grade ${grade}`);
 }
}
const hakoneGrades=new Map([
 ['工藤 慎作',4],['小平 敦之',4],['山﨑 一吹',4],
 ['大和田 春',3],['瀬間 元輔',3],['山口 竣平',3],['吉倉 ナヤブ直希',3],
 ['鈴木 琉胤',2],['多田 真',2],['堀野 正太',2],['山田 晃央',2],
 ['上杉 敦史',1],['新妻 遼己',1],['本田 桜二郎',1],['増子 陽太',1],['若狭 奏汰',1]
]);
const rosterByKey=new Map(OFFICIAL_CLUB_ROSTER.map(row=>[athleteKey(row.name),row]));
for(const [name,grade] of hakoneGrades)assert.equal(rosterByKey.get(athleteKey(name))?.grade,grade,name);
for(const meet of COMPETITIONS){
 for(const entry of meet.entries||[]){
  for(const name of [...entry.athletes,...(entry.reserves||[])]){
   const grade=rosterByKey.get(athleteKey(name))?.grade;
   assert.ok([1,2,3,4].includes(grade),`${meet.id} ${name} grade ${grade}`);
  }
 }
}
for(const lang of ['ja','zh','zh-Hant']){
 setLanguage(lang);
 for(const year of [1,2,3,4])assert.equal(t('scheduleEntryYear',{year}),`${year}年`,lang);
}
setLanguage('ja');
assert.equal(t('first'),'1年');
setLanguage('zh');
assert.equal(t('first'),'一年级');
assert.equal(t('fourth'),'四年级');
setLanguage('zh-Hant');
assert.equal(t('first'),'一年級');
assert.equal(t('fourth'),'四年級');
setLanguage('ja');
assert.equal(new Set(ROSTER.map(x=>x.name)).size,ROSTER.length);
assert.equal(FEATURED.length,6);
assert.ok(FEATURED.every(x=>ROSTER.some(a=>a.name===x)));
assert.ok(RECENT_EKIDEN.length>=6);
assert.ok(RECENT_EKIDEN.every(r=>r.source.startsWith('https://')&&r.legs.every(l=>l.leg&&l.name&&l.time)));
assert.equal(parseTime('13:17.19'),797.19);
assert.equal(formatPace('13:20.00',5),'2:40/km');
const keys=['navHome','navAthletes','navSchedule','navResults','athleteResults','groupResults','navArchive','archiveDesc','resultCount','sectionRecords','adminTypeComparison','navEkiden','navHistory','navGuide','navAdmin','independent','adminMigration','adminTabImports','adminImportHelp','adminImportEmpty','adminSyncNotice','worldRank','adminNoAccess','adminDelete','historyFailed','notRanked','metaDescription','metaAthletesDescription','metaAthleteDescription','metaAdminDescription','supabaseUnavailable','ecOpenCourse','ecTitle','ecLead','ecApprox','ecBack','ecFull','ecStartE','ecEndE','ecClose','ecStreetView','ecStreetViewOpen','homeCourseHeading','homeCourseIzu','homeCourseZen','homeCourseHak','homeCourseLink','footerAboutBefore','footerFeedbackLink','footerAboutOr','footerAboutMid','footerCiteBefore','footerCiteAfter','footerCredit','footerUpdated','footerContact'];
const forumKeys=['forumTitle','forumIntro','forumOpen','forumAll','forumCatHak','forumCatIzu','forumCatZen','forumCatAthletes','forumCatChat','forumSortLatest','forumSortPopular','forumCompose','forumRateLimit','forumNotReady','forumNew','forumNewReply','forumPinned','forumAdminLog','forumReport','forumLike','forumDeleteBlocked','forumEditExpired','forumAlreadyReported','forumReplyRequired','forumThreadMissing','forumLogSnapshot','forumAutoHideReason'];
for(const lang of ['zh','ja','zh-Hant']){setLanguage(lang);for(const key of [...keys,...forumKeys])assert.notEqual(t(key),key,`${key} absent: ${lang}`);}
setLanguage('zh');
assert.equal(t('forumTitle'),'交流区');
assert.match(t('forumRateLimit'),/频繁/);
assert.match(t('forumNotReady'),/尚未开放/);
setLanguage('ja');
assert.equal(t('submissionTitle'),'投稿');
assert.equal(t('footerAboutOr'),'または');
assert.equal(t('footerFeedbackLink'),'フィードバックフォーム');
assert.equal(t('footerAboutMid'),'からお知らせください。');
assert.match(t('footerCiteBefore'),/引用の際は、EKIDEN ATLAS、該当ページへのリンク、元の出典を明記してください。データをまとめて引用・利用する場合は、事前にメールでご連絡ください。詳しくは /);
setLanguage('zh');
assert.equal(t('submissionTitle'),'投稿');
assert.equal(t('footerAboutOr'),'或');
assert.equal(t('footerFeedbackLink'),'反馈表单');
assert.equal(t('footerAboutMid'),'联系。');
assert.equal(t('footerCiteBefore'),'引用请注明 EKIDEN ATLAS、对应页面链接及原始出处。批量引用或使用数据，请先发邮件联系。详情请参阅 ');
setLanguage('zh-Hant');
assert.equal(t('submissionTitle'),'投稿');
assert.equal(t('footerAboutOr'),'或');
assert.equal(t('footerFeedbackLink'),'回饋表單');
assert.equal(t('footerAboutMid'),'聯絡。');
assert.equal(t('footerCiteBefore'),'引用請註明 EKIDEN ATLAS、對應頁面連結及原始出處。批次引用或使用資料，請先以電子郵件聯絡。詳情請參閱 ');
setLanguage('ja');
assert.equal(t('footerCredit'),'サイト制作・運営');
assert.match(t('footerUpdated'),/最終更新 2026-12-05/);
assert.equal(t('forumTitle'),'交流スペース');
assert.match(t('forumRateLimit'),/しばらく/);
assert.match(t('forumNotReady'),/まだ公開/);
setLanguage('zh-Hant');
assert.equal(t('forumTitle'),'交流區');
assert.match(t('forumRateLimit'),/頻繁/);
assert.match(t('forumNotReady'),/尚未開放/);
const {forumErrorKey,isForumMissing}=await import('../js/forum.js');
assert.equal(forumErrorKey({code:'54000',message:'Too many requests, please wait'}),'forumRateLimit');
assert.equal(forumErrorKey({code:'23505',message:'Already reported'}),'forumAlreadyReported');
assert.equal(forumErrorKey({code:'22023',message:'Edit window has expired'}),'forumEditExpired');
assert.equal(forumErrorKey({code:'22023',message:'Thread has replies from other people'}),'forumDeleteBlocked');
assert.equal(forumErrorKey({code:'22023',message:'Reply has replies from other people'}),'forumDeleteBlocked');
assert.equal(forumErrorKey({code:'42501',message:'not authorized'}),'forumNotAllowed');
assert.equal(forumErrorKey({code:'PGRST205',message:"Could not find the table 'public.wsd_atlas_forum_threads' in the schema cache"}),'forumNotReady');
assert.equal(isForumMissing({code:'PGRST202',message:'Could not find the function public.wsd_atlas_submit_forum_thread'}),true);
assert.equal(forumErrorKey({message:'Failed to fetch'}),'forumUnavailable');
const courseSample={zh:'箱根驿传',ja:'箱根駅伝','zh-Hant':'箱根驛傳'};
setLanguage('ja');
assert.equal(courseText(courseSample),'箱根駅伝');
assert.equal(courseText({zh:'仅中文'}),'仅中文');
setLanguage('zh-Hant');
assert.equal(courseText(courseSample),'箱根驛傳');
setLanguage('zh');
assert.equal(courseText(courseSample),'箱根驿传');
assert.equal(courseText('路线为近似'),'路线为近似');
setLanguage('zh');
assert.equal(t('homeCourseHeading'),'三大驿传路线地图');
assert.equal(t('homeCourseLink',{race:'出云驿传'}),'查看出云驿传的路线与海拔');
setLanguage('ja');
assert.equal(t('homeCourseHeading'),'三大駅伝コースマップ');
assert.equal(t('homeCourseLink',{race:'出雲駅伝'}),'出雲駅伝のコースと高低差');
setLanguage('zh-Hant');
assert.equal(t('homeCourseHeading'),'三大驛傳路線地圖');
assert.equal(t('homeCourseLink',{race:'出雲驛傳'}),'查看出雲驛傳的路線與海拔');
setLanguage('zh');
assert.equal(t('ecFull'),'全程');
assert.equal(t('ecStartE'),'起点海拔');
assert.equal(t('ecEndE'),'终点海拔');
assert.equal(t('ecClose'),'关闭');
assert.equal(t('ecStreetView'),'街景');
assert.equal(t('ecStreetViewOpen'),'在 Google 地图中打开');
setLanguage('ja');
assert.equal(t('ecFull'),'全区間');
assert.equal(t('ecStartE'),'始点標高');
assert.equal(t('ecEndE'),'終点標高');
assert.equal(t('ecClose'),'閉じる');
assert.equal(t('ecStreetView'),'ストリートビュー');
assert.equal(t('ecStreetViewOpen'),'Google マップで開く');
setLanguage('zh-Hant');
assert.equal(t('ecFull'),'全程');
assert.equal(t('ecStartE'),'起點海拔');
assert.equal(t('ecEndE'),'終點海拔');
assert.equal(t('ecClose'),'關閉');
assert.equal(t('ecStreetView'),'街景');
assert.equal(t('ecStreetViewOpen'),'在 Google 地圖中開啟');
const panoSample={lat:35.21727,lng:139.0384,heading:204};
assert.equal(streetViewPanoUrl(panoSample),'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.217270,139.038400&heading=204');
assert.equal(streetViewEmbedUrl(panoSample,''),'');
assert.equal(streetViewEmbedUrl(panoSample),'');
assert.equal(streetViewEmbedUrl(panoSample,'test-key'),'https://www.google.com/maps/embed/v1/streetview?key=test-key&location=35.217270,139.038400&heading=204&pitch=0&fov=90');
const panoNearMarker={...panoSample,viewpoint:[35.21731,139.03845]};
assert.equal(new URL(streetViewPanoUrl(panoNearMarker)).searchParams.get('viewpoint'),'35.217310,139.038450');
assert.equal(new URL(streetViewEmbedUrl(panoNearMarker,'test-key')).searchParams.get('location'),'35.217310,139.038450');
const appSource=readFileSync(join(dir,'js/app.js'),'utf8');
assert.match(appSource,/function renderHomeCourseEntry/);
assert.match(appSource,/schedule-athlete-grade/);
assert.match(appSource,/function entryAthleteGradeLabel\(name\)\{[\s\S]*?return t\('scheduleEntryYear',\{year:grade\}\);\n\}/);
assert.match(appSource,/entryAthleteItem\(name,entry\.orderedLegs/);
assert.match(appSource,/2026-12-10.*第103回箱根駅伝のチームエントリー/);
assert.match(appSource,/hakone-ekiden\.jp\/topics\/bfa6ff6ccc5fbed411e4d5f8f04a8d45e32d7653\.html/);
assert.match(appSource,/2026-12-29.*第103回箱根駅伝の区間エントリー/);
assert.match(appSource,/hakone-ekiden\.jp\/topics\/8088d66ade9a634baf8e9139992d112002d33fcb\.html/);
assert.match(appSource,/entries:\[CHUO_HAKONE_TEAM_ENTRY,CHUO_HAKONE_SECTION_ENTRY\]/);
assert.match(appSource,/function recentUpdateVisible\(entry\)\{/);
assert.match(appSource,/entry\.kind==='siteUpdate'/);
assert.match(appSource,/entry\.kind==='officialImport'\)return !isChuo&&entry\.count>0/);
assert.doesNotMatch(appSource,/function renderRecentUpdates\(\)\{\n if\(isChuo\)return '';/);
for(const [lang,expected] of [['zh','已刊登第103届箱根驿传的区间名单'],['zh-Hant','已刊登第103屆箱根驛傳的區間名單'],['ja','第103回箱根駅伝の区間エントリーを掲載']]){
 setLanguage(lang);
 assert.equal(t('recentUpdatesHakoneSectionEntry'),expected,lang);
 assert.doesNotMatch(t('recentUpdatesHakoneSectionEntry'),/早稲田|早稻田|Waseda|中央大学|中央大學|Chuo/i);
}
assert.match(appSource,/cancelForumRender/);
assert.match(appSource,/current==='forum'/);
assert.doesNotMatch(appSource,/fan-board\.js/);
assert.doesNotMatch(readFileSync(join(dir,'js/i18n.js'),'utf8'),/粉丝留言板|ファン掲示板/);
assert.doesNotMatch(readFileSync(join(dir,'js/i18n-zh-hant.js'),'utf8'),/粉絲留言板/);
const forumSource=readFileSync(join(dir,'js/forum.js'),'utf8');
for(const name of ['wsd_atlas_submit_forum_thread','wsd_atlas_submit_forum_reply','wsd_atlas_toggle_forum_like','wsd_atlas_forum_liked_ids','wsd_atlas_submit_forum_report','wsd_atlas_edit_forum_thread','wsd_atlas_edit_forum_reply','wsd_atlas_delete_forum_thread','wsd_atlas_delete_forum_reply','wsd_atlas_moderate_forum_thread','wsd_atlas_moderate_forum_reply','wsd_atlas_admin_delete_forum_thread','wsd_atlas_admin_delete_forum_reply','wsd_atlas_admin_list_forum_moderation_log','wsd_atlas_admin_list_forum_reports','guest_token']){
 assert.match(forumSource,new RegExp(name));
}
assert.match(appSource,/beginner\?`<div class="wrap">\$\{renderEkidenIntro\(\)\}<\/div>`:''/);
assert.match(appSource,/from '\.\.\/data\/hakone-basics-zh\.js'/);
assert.match(appSource,/function renderHakoneBasicsZh\(\)\{\n if\(language\(\)==='zh'\)\{/);
assert.match(appSource,/\$\{race==='hak'&&language\(\)==='zh'\?renderHakoneBasicsZh\(\):''\}/);
{
 const {HAKONE_BASICS_ZH}=await import('../data/hakone-basics-zh.js');
 assert.equal(HAKONE_BASICS_ZH.topics.length,11);
 assert.deepEqual(HAKONE_BASICS_ZH.topics.map(topic=>topic.num),['01','02','03','04','05','06','07','08','09','10','11']);
 const basicsText=JSON.stringify(HAKONE_BASICS_ZH);
 for(const fact of ['东京箱根间往复大学驿传竞走','关东学生陆上竞技联盟','1920','1 月 2 日','1 月 3 日','上午 8 点','107.5','109.6','217.1','21 队','鹤见','户冢','平冢','小田原','繰り上げ出发','10 分钟','15 分钟','20 分钟','黄白条纹','第 5 区','第 10 区','选手变更规则','中途弃权处理','合计 6 人以内','4 人','正选选手之间不可互换区间','第 102 届大会竞赛注意事项','公开参加','斜挂','腋下','本人捡起','禁止','并跑','前 10 名','时速大约 20 公里','无人机','自拍杆','脚凳']){
  assert.ok(basicsText.includes(fact),`Hakone zh basics missing ${fact}`);
 }
 assert.equal(HAKONE_BASICS_ZH.topics[5].table.caption,'选手变更规则');
 assert.equal(HAKONE_BASICS_ZH.topics[6].table.caption,'中途弃权处理');
 assert.ok(HAKONE_BASICS_ZH.sources.some(([,url])=>url==='https://www.hakone-ekiden.jp/about/'));
 assert.equal(HAKONE_BASICS_ZH.legsTitle,'1–10区各区简介与区间纪录');
 assert.equal(HAKONE_BASICS_ZH.recordLabel,'区间纪录');
 assert.deepEqual(HAKONE_BASICS_ZH.legGroups.map(group=>group.title),['往路（1–5区）','复路（6–10区）']);
 const hakoneLegs=HAKONE_BASICS_ZH.legGroups.flatMap(group=>group.legs);
 assert.equal(hakoneLegs.length,10);
 assert.deepEqual(hakoneLegs.map(leg=>leg.num),[1,2,3,4,5,6,7,8,9,10]);
 assert.deepEqual(hakoneLegs.map(leg=>[leg.route,leg.km]),[
  ['大手町～鹤见','21.3km'],
  ['鹤见～户冢','23.1km'],
  ['户冢～平冢','21.4km'],
  ['平冢～小田原','20.9km'],
  ['小田原～箱根・芦之湖','20.8km'],
  ['箱根・芦之湖～小田原','20.8km'],
  ['小田原～平冢','21.3km'],
  ['平冢～户冢','21.4km'],
  ['户冢～鹤见','23.1km'],
  ['鹤见～大手町','23.0km']
 ]);
 assert.deepEqual(hakoneLegs.map(leg=>[leg.record.time,leg.record.runner,leg.record.school,leg.record.year,leg.record.edition]),[
  ['1:00:28','青木瑠郁','国学院大学',2026,'第102回'],
  ['1:05:09','ヴィクター・キムタイ（Victor Kimutai）','城西大学',2026,'第102回'],
  ['59:25','イェゴン・ヴィンセント（Vincent Yegon）','东京国际大学',2020,'第96回'],
  ['1:00:00','イェゴン・ヴィンセント（Vincent Yegon）','东京国际大学',2023,'第99回'],
  ['1:07:16','黑田朝日','青山学院大学',2026,'第102回'],
  ['56:47','野村昭梦','青山学院大学',2025,'第101回'],
  ['1:00:43','佐藤圭汰','驹泽大学',2025,'第101回'],
  ['1:03:45','盐出翔太','青山学院大学',2026,'第102回'],
  ['1:07:15','中村唯翔','青山学院大学',2022,'第98回'],
  ['1:07:31','佐藤圭汰','驹泽大学',2026,'第102回']
 ]);
 for(const fact of ['六乡桥','权太坂','国道134号','相模湾','富士山','海拔约874米','芦之湖','游行寺坂','中央通','日本桥','花之2区','牛蒡拔','山上','山下']){
  assert.ok(basicsText.includes(fact),`Hakone zh legs missing ${fact}`);
 }
 assert.ok(HAKONE_BASICS_ZH.sources.some(([,url])=>url==='https://www.hakone-ekiden.jp/course/'));
 assert.ok(HAKONE_BASICS_ZH.sources.some(([,url])=>url==='https://www.ntv.co.jp/hakone/record/'));
 assert.match(appSource,/guide\.legGroups\.map/);
 assert.match(appSource,/ekiden-basics-legs/);
 assert.match(appSource,/ekiden-leg-card/);
 assert.match(appSource,/ekiden-leg-record/);
 assert.match(appSource,/ekiden-leg-when/);
 assert.match(readFileSync(join(dir,'style.css'),'utf8'),/\.ekiden-leg-card/);
 assert.match(readFileSync(join(dir,'style.css'),'utf8'),/\.ekiden-leg-record/);
 assert.doesNotMatch(readFileSync(join(dir,'js/i18n.js'),'utf8'),/箱根驿传基础知识与规则|东京箱根间往复大学驿传竞走|1–10区各区简介与区间纪录/);
 assert.doesNotMatch(readFileSync(join(dir,'js/i18n-zh-hant.js'),'utf8'),/箱根驿传基础知识与规则|东京箱根间往复大学驿传竞走|1–10区各区简介与区间纪录/);
}
setLanguage('zh');
assert.equal(t('introHakDesc'),'始于1920年的新年国民大赛：10名大学生接力传递同一条襷，两天往返东京大手町与箱根芦之湖。从平地王牌对决到海拔800多米的上山下山，一棒翻盘、繰り上げ断襷与第10名种子线争夺，每年都有剧情。');
assert.deepEqual(t('introHakSections'),[
 ['花之二区（23.1 km）','各校王牌正面交锋。全程最长、途经权太坂，末段仍有连续起伏，考验跑完长距离后还能不能顶住坡道。'],
 ['第5区上山（20.8 km）','持续爬升逾800米，翻过最高点后还有下坡。擅长爬坡的“山之神”常在这里一口气改写往路排名。'],
 ['第6区下山（20.8 km）','先爬一小段再转入连续高速下坡，弯道控速与护腿同样关键，下坡结束后还得在平路顶住最后几公里。']
]);
assert.equal(t('introHakWatch'),'赛前盯当日换人（往复合计最多换6人），赛中看花之二区与5、6区翻盘；复路时差出发别只看眼前前后，要盯累计用时，以及后半程的断襷和第10名种子线。');
assert.doesNotMatch(readFileSync(join(dir,'js/i18n-zh-hant.js'),'utf8'),/始于1920年的新年国民大赛|赛前盯当日换人/);
assert.doesNotMatch(readFileSync(join(dir,'js/i18n.js'),'utf8').split('ja={')[1]||'',/始于1920年的新年国民大赛|赛前盯当日换人/);
assert.doesNotMatch(appSource,/introWasedaExamples|早稻田出战实例/);
assert.match(appSource,/introSchoolExamples',\{school:introSchool\(\)\}/);
assert.match(appSource,/const introSchool=\(\)=>t\(isChuo\?'ecTeamChuo':'ecTeamWaseda'\)/);
assert.match(appSource,/data-team="\$\{E\(activeTeam\)\}"/);
assert.match(readFileSync(join(dir,'js/ekiden-race-dialog.js'),'utf8'),/dialog\.dataset\.team=/);
assert.match(readFileSync(join(dir,'style.css'),'utf8'),/\.ekiden-race-dialog\[data-team="chuo"\]/);
assert.match(readFileSync(join(dir,'style.css'),'utf8'),/html\[data-team="chuo"\] \.ekiden-leg-record/);
assert.match(readFileSync(join(dir,'style.css'),'utf8'),/html\[data-team="chuo"\] \.ekiden-season \.ekiden-enlarge/);
setLanguage('zh');
assert.equal(t('introSchoolExamples',{school:t('ecTeamWaseda')}),'早稻田出战实例');
assert.equal(t('introSchoolExamples',{school:t('ecTeamChuo')}),'中央大学出战实例');
assert.equal(t('intro',{school:t('ecTeamWaseda')}),'出云、全日本和箱根各有用人重点。先看每场最值得关注的区间，再从早稻田历届战绩查到选手的出战履历。');
assert.equal(t('introIzuArchive',{school:t('ecTeamWaseda')}),'早稻田历届区间成绩、选手已收录的出云出战履历。');
assert.equal(t('introHakArchive',{school:t('ecTeamChuo')}),'中央大学选手历年箱根出战棒次、区间用时和名次。');
assert.doesNotMatch(t('intro',{school:t('ecTeamChuo')}),/早稻田/);
assert.doesNotMatch(t('introZenArchive',{school:t('ecTeamChuo')}),/早稻田/);
setLanguage('ja');
assert.equal(t('introSchoolExamples',{school:t('ecTeamWaseda')}),'早稲田の出走例');
assert.equal(t('introSchoolExamples',{school:t('ecTeamChuo')}),'中央大学の出走例');
setLanguage('zh-Hant');
assert.equal(t('introSchoolExamples',{school:t('ecTeamWaseda')}),'早稻田出戰實例');
assert.equal(t('introSchoolExamples',{school:t('ecTeamChuo')}),'中央大學出戰實例');
setLanguage('ja');
setLanguage('zh-Hant');
assert.equal(t('navResults'),'賽事成績');
assert.equal(document.documentElement.lang,'zh-Hant');
setLanguage('ja');
const paths=[];function walk(p){for(const name of readdirSync(p,{withFileTypes:true})){const q=join(p,name.name);if(name.isDirectory()){if(name.name!=='node_modules')walk(q);}else if(!q.endsWith('package-lock.json'))paths.push(q);}}walk(dir);
const sources=paths.filter(x=>/\.(?:js|html|css|svg|json)$/.test(x)).map(x=>[x,readFileSync(x,'utf8')]);
for(const [f,s] of sources){assert.ok(!/sb_secret_[A-Za-z0-9]{8}|service.role\s*[:=]|SUPABASE_SERVICE_ROLE_KEY|waseda-ac\.jp\/diary\/detail\/\d+/.test(s),`Sensitive or excluded material in ${f}`);}
assert.ok(!readFileSync(join(dir,'index.html'),'utf8').includes('<img '));
assert.match(readFileSync(join(dir,'index.html'),'utf8'), /html,body\{background:#faf8f6/);
assert.match(readFileSync(join(dir,'index.html'),'utf8'), /apple-mobile-web-app-capable/);
assert.match(readFileSync(join(dir,'style.css'),'utf8'), /brand-emblem\.png/);
assert.doesNotMatch(readFileSync(join(dir,'style.css'),'utf8'), /brand-emblem[^}]*apple-touch-icon\.png/);
assert.match(readFileSync(join(dir,'js/ekiden-course.js'),'utf8'), /vendor\/leaflet\/\$\{file\}/);
assert.match(readFileSync(join(dir,'js/ekiden-course.js'),'utf8'), /leafletUrl\('leaflet\.js'\)/);
assert.doesNotMatch(readFileSync(join(dir,'js/ekiden-course.js'),'utf8'), /cdn\.jsdelivr\.net\/npm\/leaflet/);
assert.doesNotMatch(readFileSync(join(dir,'js/ekiden-course.js'),'utf8'), /Promise\.all\(\[loadCourseData/);
assert.match(readFileSync(join(dir,'sw.js'),'utf8'), /official-records\.json/);
assert.match(readFileSync(join(dir,'assets/site.webmanifest'),'utf8'), /"background_color": "#faf8f6"/);
const publicPaths=sources.filter(([f])=>/^(?:index\.html|style\.css|favicon\.svg|(?:js|data|assets)\/)/.test(f.slice(dir.length+1)));
const emailAddress=/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
for(const [file,content] of publicPaths){
 assert.ok(!/mailto:/i.test(content)&&!emailAddress.test(content),`Email address exposed in ${file}`);
}
for(const lang of ['zh','ja','zh-Hant']){
 setLanguage(lang);
 assert.match(t('privacyBody'),/Cloudflare Web Analytics/, `Analytics disclosure missing: ${lang}`);
}
assert.ok(readFileSync(join(dir,'sql/optional-managed-content.sql'),'utf8').includes('ENABLE ROW LEVEL SECURITY'));
const indexHtml=readFileSync(join(dir,'index.html'),'utf8');
setLanguage('ja');
assert.equal([...indexHtml.matchAll(/<meta name="description" content="([^"]*)">/g)][0][1], t('metaDescription'));
assert.match(indexHtml, /rel="canonical" href="https:\/\/ekiden-atlas\.org\/"/);
assert.match(indexHtml, /property="og:title"/);
assert.match(indexHtml, /property="og:description"/);
assert.match(indexHtml, /property="og:url"/);
assert.match(indexHtml, /name="twitter:card" content="summary"/);
assert.doesNotMatch(indexHtml, /<div id="app"[^>]*aria-live/);
assert.match(indexHtml, /id="route-status"[^>]*aria-live="polite"/);
function navLinks(id){
 const block=indexHtml.match(new RegExp(`<nav\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?</nav>`));
 assert.ok(block, id);
 return [...block[0].matchAll(/<a\b([^>]*)>/g)].map(match=>{
  const attrs=match[1];
  return {href:/href="([^"]*)"/.exec(attrs)?.[1]||'', nav:/data-nav="([^"]*)"/.exec(attrs)?.[1]||''};
 });
}
const desktopNav=navLinks('desktop-nav');
const mobileNav=navLinks('mobile-nav');
assert.ok(desktopNav.length>=6);
for(const link of desktopNav){
 assert.equal(link.nav, link.href.replace('#',''), link.href);
 const mobile=mobileNav.find(item=>item.href===link.href);
 assert.ok(mobile, `mobile nav missing ${link.href}`);
 assert.equal(mobile.nav, link.nav);
}
assert.ok(mobileNav.some(link=>link.href==='#schedule'&&link.nav==='schedule'));
assert.ok(desktopNav.some(link=>link.href==='#forum'&&link.nav==='forum'));
assert.ok(mobileNav.some(link=>link.href==='#forum'&&link.nav==='forum'));
assert.equal(mobileNav.find(link=>link.href==='#submissions')?.nav, 'submissions');
const disclaimer=indexHtml.match(/<p class="disclaimer">[\s\S]*?<\/p>/)[0];
assert.match(disclaimer, /href="#submissions"/);
assert.match(disclaimer, /href="#feedback-form"/);
assert.match(disclaimer, /フィードバックフォーム/);
assert.doesNotMatch(disclaimer, /またはメール/);
assert.match(readFileSync(join(dir,'style.css'),'utf8'), /\.site-footer \.footer-cite[^{]*\{[^}]*font-weight:\s*700/);
const dataSource=readFileSync(join(dir,'js/data.js'),'utf8');
assert.match(dataSource, /import\(\s*['"]\.\/data-catalog\.js['"]\s*\)/);
assert.doesNotMatch(dataSource, /roster-race-audit\.js|earlier-athlete-results\.js/);
const sri='sha384-'+createHash('sha384').update(readFileSync(join(dir,'js/vendor/supabase.js'))).digest('base64');
assert.match(readFileSync(join(dir,'js/config.js'),'utf8'), new RegExp(sri.replace(/[+/]/g,'\\$&')));
const built=spawnSync(process.execPath,['scripts/build-site.mjs'],{cwd:dir,encoding:'utf8'});
assert.equal(built.status,0,built.stderr||built.stdout);
const distIndex=readFileSync(join(dir,'dist/index.html'),'utf8');
const version=/js\/app\.js\?v=([0-9a-f]{12})/.exec(distIndex);
assert.ok(version, distIndex.slice(0,500));
// Every cache key is the file's own content hash, not one global build id.
const fileKey=file=>createHash('sha256').update(readFileSync(join(dir,'dist',file))).digest('hex').slice(0,12);
assert.equal(version[1],fileKey('js/app.js'));
assert.match(distIndex,new RegExp(`src="js/ekiden-race-dialog\\.js\\?v=${fileKey('js/ekiden-race-dialog.js')}"`));
assert.match(distIndex,new RegExp(`href="style\\.css\\?v=${fileKey('style.css')}"`));
assert.match(distIndex, /rel="modulepreload"/);
assert.match(distIndex, /data-home-prerender/);
assert.match(distIndex, /name="atlas-build" content="[0-9a-f]{12}"/);
assert.match(readFileSync(join(dir,'dist/sw.js'),'utf8'), /CACHE_VERSION='[0-9a-f]{12}'/);
assert.doesNotMatch(readFileSync(join(dir,'dist/sw.js'),'utf8'), /__ATLAS_/);
assert.match(readFileSync(join(dir,'dist/ekiden/hak/index.html'),'utf8'), /js\/vendor\/leaflet\/leaflet\.js\?v=/);
for(const id of ['hak','zen','izu']){
 const html=readFileSync(join(dir,`dist/ekiden/${id}/index.html`),'utf8');
 const embedded=html.split(`id="course-data-${id}">`)[1]?.split('</script>')[0];
 assert.deepEqual(JSON.parse(embedded),JSON.parse(readFileSync(join(dir,`data/ekiden-course-${id}.json`),'utf8')));
}
assert.match(readFileSync(join(dir,'dist/athletes/index.html'),'utf8'), /js\/data-catalog-[A-Z0-9]+\.js/);
assert.match(readFileSync(join(dir,'dist/forum/index.html'),'utf8'), /js\/forum-[A-Z0-9]+\.js/);
assert.doesNotMatch(readdirSync(join(dir,'dist/js')).filter(name=>name.startsWith('ekiden-course-')).map(name=>readFileSync(join(dir,'dist/js',name),'utf8')).join('\n'), /cdn\.jsdelivr\.net\/npm\/leaflet/);
assert.match(readFileSync(join(dir,'dist/style.css'),'utf8'),new RegExp(`allura-liene\\.woff2\\?v=${fileKey('assets/fonts/allura-liene.woff2')}`));
// JS is bundled and minified; lazy features are separate chunks.
const distJs=readdirSync(join(dir,'dist/js')).filter(name=>name.endsWith('.js'));
const chunk=prefix=>{const name=distJs.find(file=>new RegExp(`^${prefix}-[A-Z0-9]+\\.js$`).test(file));assert.ok(name,`missing ${prefix} chunk`);return name;};
for(const file of ['maplibre-gl.js','maplibre-gl.css','LICENSE.txt']){
 assert.ok(readFileSync(join(dir,'dist/js/vendor/maplibre-4.7.1',file)).length);
}
assert.doesNotMatch(readFileSync(join(dir,'js/ekiden-3d.js'),'utf8'),/cdn\.jsdelivr/);
const distApp=readFileSync(join(dir,'dist/js/app.js'),'utf8');
for(const lazy of ['data-catalog','ekiden-course','forum','i18n-zh-hant','ai-assistant'])assert.match(distApp+distJs.filter(name=>name.startsWith('chunk-')).map(name=>readFileSync(join(dir,'dist/js',name),'utf8')).join(''),new RegExp(`import\\(["']\\./${chunk(lazy)}["']\\)`),lazy);
assert.ok(!distJs.includes('route.js')&&!distJs.includes('forum.js')&&!distJs.includes('i18n-zh-hant.js')&&!distJs.includes('ai-assistant.js')&&!distJs.includes('ai-assistant-core.js'),'source modules should be bundled');
assert.doesNotMatch(appSource,/from '\.\/forum\.js'/);
assert.doesNotMatch(appSource,/from '\.\/ai-assistant(?:-core)?\.js'/);
assert.doesNotMatch(readFileSync(join(dir,'js/i18n.js'),'utf8'),/from '\.\/i18n-zh-hant\.js'/);
// data/ modules stay separate files keyed by their own hash, including data-to-data imports.
assert.match(distApp,new RegExp(`\\.\\./data/roster\\.js\\?v=${fileKey('data/roster.js')}`));
assert.match(readFileSync(join(dir,'dist/js',chunk('data-catalog')),'utf8'),new RegExp(`roster-race-audit\\.js\\?v=${fileKey('data/roster-race-audit.js')}`));
assert.match(readFileSync(join(dir,'dist/data/roster.js'),'utf8'),new RegExp(`roster-verified-profiles\\.js\\?v=${fileKey('data/roster-verified-profiles.js')}`));
// Runtime-fetched files (course JSON, archive JSON, vendored SDK) carry their own keys too.
const distAll=distJs.map(name=>readFileSync(join(dir,'dist/js',name),'utf8')).join('\n');
for(const file of ['data/ekiden-course-hak.json','data/ekiden-course-izu.json','data/ekiden-course-zen.json','data/official-records.json','js/vendor/supabase.js'])assert.ok(distAll.includes(`"${file}":"${fileKey(file)}"`),file);
const athletesPage=readFileSync(join(dir,'dist/athletes/index.html'),'utf8');
assert.match(athletesPage, /<base href="\/">/);
assert.match(athletesPage, /rel="canonical" href="https:\/\/ekiden-atlas\.org\/athletes\/"/);
assert.match(athletesPage, /選手一覧 \| EKIDEN ATLAS/);
assert.match(readFileSync(join(dir,'dist/schedule/index.html'),'utf8'), /大会予定 \| EKIDEN ATLAS/);
assert.match(readFileSync(join(dir,'dist/admin/index.html'),'utf8'), /noindex,nofollow/);
const sitemap=readFileSync(join(dir,'dist/sitemap.xml'),'utf8');
assert.match(readFileSync(join(dir,'dist/forum/index.html'),'utf8'), /交流スペース \| EKIDEN ATLAS/);
const hakPage=readFileSync(join(dir,'dist/ekiden/hak/index.html'),'utf8');
assert.match(hakPage, /箱根駅伝：コースと高低差 \| EKIDEN ATLAS/);
assert.match(hakPage, /rel="canonical" href="https:\/\/ekiden-atlas\.org\/ekiden\/hak\/"/);
assert.match(hakPage, /<base href="\/">/);
assert.match(hakPage, /href="style\.css\?v=/);
assert.match(hakPage, /src="js\/app\.js\?v=/);
assert.match(readFileSync(join(dir,'dist/ekiden/izu/index.html'),'utf8'), /出雲駅伝：コースと高低差 \| EKIDEN ATLAS/);
assert.match(readFileSync(join(dir,'dist/ekiden/zen/index.html'),'utf8'), /全日本大学駅伝：コースと高低差 \| EKIDEN ATLAS/);
assert.match(readFileSync(join(dir,'dist/js/app.js'),'utf8'), /base:['"]\.['"]/);
for(const shell of ['results','archive','archive/school','archive/alltime','archive/charts','archive/timemachine','archive/ekiden','guide','submissions','fans','privacy','terms','security','ekiden','history']){
 const html=readFileSync(join(dir,'dist',shell,'index.html'),'utf8');
 assert.match(html, /<base href="\/">/, shell);
 assert.match(html, /src="js\/app\.js\?v=/, shell);
}
assert.match(readFileSync(join(dir,'dist/ekiden/index.html'),'utf8'), /rel="canonical" href="https:\/\/ekiden-atlas\.org\/archive\/"/);
assert.match(readFileSync(join(dir,'dist/history/index.html'),'utf8'), /rel="canonical" href="https:\/\/ekiden-atlas\.org\/archive\/alltime\/"/);
const notFound=readFileSync(join(dir,'dist/404.html'),'utf8');
assert.match(notFound, /<base href="\/">/);
assert.match(notFound, /noindex,nofollow/);
assert.match(notFound, /src="js\/app\.js\?v=/);
assert.doesNotMatch(readFileSync(join(dir,'dist/index.html'),'utf8'), /<base /);
for(const path of ['https://ekiden-atlas.org/','https://ekiden-atlas.org/athletes/','https://ekiden-atlas.org/schedule/','https://ekiden-atlas.org/archive/school/','https://ekiden-atlas.org/privacy/','https://ekiden-atlas.org/forum/','https://ekiden-atlas.org/ekiden/hak/','https://ekiden-atlas.org/ekiden/izu/','https://ekiden-atlas.org/ekiden/zen/']){
 assert.ok(sitemap.includes(`<loc>${path}</loc>`), path);
}
assert.doesNotMatch(sitemap, /\/admin\//);
assert.doesNotMatch(sitemap, /404\.html/);
assert.doesNotMatch(sitemap, /\/history\//);
const listing=readFileSync(join(dir,'pages-artifact-listing.txt'),'utf8');
for(const file of ['404.html','forum/index.html','ekiden/hak/index.html','ekiden/izu/index.html','ekiden/zen/index.html','history/index.html','js/app.js','style.css']){
 assert.match(listing, new RegExp(`OK  ${file.replaceAll('/','\\/')}`), file);
}
const {pathForToken,preferPathUrl,routeHead,routeParams,routeToken}=await import('../js/route.js');
function at(url){
 globalThis.location={pathname:url.pathname||'/',search:url.search||'',hash:url.hash||''};
 globalThis.history={url:null,state:null,replaceState(state,_title,next){this.state=state;this.url=next;}};
}
{
 const {freshmenRoutes,detectTeam}=await import('../js/team.js');
 const {FRESHMEN_2027,MIYAKOOJI_2026:race}=await import('../data/freshmen-2027.js');
 const {renderFreshmen}=await import('../js/freshmen.js');
 const {CHUO_ATHLETES}=await import('../data/chuo.js');
 const key=name=>name.normalize('NFKC').replace(/\s/g,'');
 const existing=new Set([...ROSTER,...CHUO_ATHLETES].map(a=>key(a.name)));
 const names=new Set(),starts=new Set();
 const original=language();
 for(const [team,total,ran,reserves] of [['waseda',7,4,0],['chuo',9,6,2]]){
  const {athletes,source}=FRESHMEN_2027[team];
  assert.equal(athletes.length,total);
  assert.equal(athletes.filter(a=>a.leg).length,ran);
  assert.equal(athletes.filter(a=>a.reserve).length,reserves);
  for(const a of athletes){
   assert.ok(!names.has(key(a.name))&&!existing.has(key(a.name)),a.name);
   names.add(key(a.name));
   assert.match(a.mark,/^\d{2}:\d{2}\.\d{1,2}$/);
   if(!a.leg){assert.ok(!a.time&&!a.rank&&!a.record);continue;}
   assert.ok(!a.reserve&&race.km[a.leg]&&race.teams[a.school]&&a.rank>=1);
   assert.match(a.time,/^\d{2}:\d{2}$/);
   const start=a.school+':'+a.leg;
   assert.ok(!starts.has(start),start);
   starts.add(start);
  }
  const head=freshmenRoutes[team],pathname='/'+head+'/';
  at({pathname});
  assert.equal(routeHead(),head);
  assert.equal(detectTeam({pathname}),team);
  assert.ok(sitemap.includes('<loc>https://ekiden-atlas.org'+pathname+'</loc>'));
  const shell=readFileSync(join(dir,'dist',head,'index.html'),'utf8');
  assert.ok(shell.includes(source)&&shell.includes('data-freshmen="'+team+'-ja"'));
  assert.ok(shell.includes('data-team="'+team+'"')&&shell.includes('data-team-btn="'+team+'" aria-pressed="true"'));
  for(const lang of ['ja','zh','zh-Hant']){
   setLanguage(lang);
   const html=renderFreshmen(team,{t,E:String,lang,sourceLink:(url,label)=>url+label});
   assert.equal((html.match(/<article /g)||[]).length,total);
   assert.equal((html.match(/class="freshmen-kyoto"/g)||[]).length,ran);
   assert.equal((html.match(/class="freshmen-status"/g)||[]).length,total);
   assert.equal((html.match(/class="result-card"/g)||[]).length,total);
   for(const a of athletes.filter(a=>a.leg)){
    const card=html.split('<article ').find(block=>block.includes(a.name));
    assert.ok(card.includes(a.time)&&card.includes(race.results+'#page='+(14+a.leg)));
   }
   assert.ok(html.includes(race.results+'#page=15')&&html.includes(race.entries));
   assert.doesNotMatch(html,/undefined|freshmen[A-Z]|\{(leg|rank|ran|total)\}/);
   for(const a of athletes)assert.ok(shell.includes(a.name)&&html.includes(a.name));
  }
 }
 setLanguage(original);
 assert.equal(starts.size,10);
 const chuo=FRESHMEN_2027.chuo.athletes;
 assert.equal(chuo.filter(a=>a.rank===1).length,3);
 assert.ok(chuo.some(a=>a.leg===7&&a.record&&a.time==='13:53'&&a.rank===1));
}
at({hash:'#forum'});
assert.equal(routeToken(),'forum');
assert.equal(pathForToken('forum'),'/forum/');
preferPathUrl();
assert.equal(history.url,null);
at({pathname:'/ekiden/hak/',hash:'#forum'});
assert.equal(routeToken(),'forum');
preferPathUrl();
assert.equal(history.url,'/forum/');
at({pathname:'/athletes/',hash:'#forum/11111111-2222-4333-8444-555555555555'});
preferPathUrl();
assert.equal(history.url,'/forum/11111111-2222-4333-8444-555555555555/');
at({pathname:'/forum/11111111-2222-4333-8444-555555555555/'});
assert.equal(routeHead(),'forum/11111111-2222-4333-8444-555555555555');
at({pathname:'/athletes/',search:'?name=%E5%B1%B1%E7%94%B0'});
assert.equal(routeParams().get('name'),'山田');
at({pathname:'/ekiden/hak/',hash:'#ekiden/izu?leg=2'});
preferPathUrl();
assert.equal(history.url,'/ekiden/izu/?leg=2');
at({pathname:'/history/'});
assert.equal(routeToken(),'history');
assert.equal(pathForToken('history'),'/archive/alltime/');
at({pathname:'/ekiden/'});
assert.equal(routeToken(),'ekiden');
assert.equal(pathForToken('ekiden'),'/archive/');
at({pathname:'/archive/ekiden/'});
assert.equal(routeToken(),'archive/ekiden');
at({pathname:'/no-such-page/'});
assert.equal(routeToken(),'home');
at({pathname:'/forum/',hash:'#home'});
preferPathUrl();
assert.equal(history.url,'/');
const robots=readFileSync(join(dir,'dist/robots.txt'),'utf8');
assert.match(robots, /Disallow: \/admin\//);
assert.match(robots, /Sitemap: https:\/\/ekiden-atlas\.org\/sitemap\.xml/);
console.log('PASS: roster, races, bilingual essentials, time parsing, no secrets or copied media, RLS migration present.');
{const r=spawnSync(process.execPath,['tests/recent-updates.mjs'],{cwd:dir,encoding:'utf8'});assert.equal(r.status,0,r.stderr||r.stdout);}
{
 const feed=readFileSync(join(dir,'dist/data/recent-updates.js'),'utf8');
 assert.match(feed,/hakone-2027-section-entry-2026-12-29/);
 assert.match(feed,/kind:"siteUpdate"/);
 assert.match(feed,/#schedule\?meet=hakone-2027/);
 assert.match(feed,/8088d66ade9a634baf8e9139992d112002d33fcb\.html/);
 assert.doesNotMatch(feed,/run-20261207T084309863Z-1mj6dc-zipsu1/);
}
{const r=spawnSync(process.execPath,['tests/ai-assistant.mjs'],{cwd:dir,encoding:'utf8'});assert.equal(r.status,0,r.stderr||r.stdout);}

