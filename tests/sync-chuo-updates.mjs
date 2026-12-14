import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mergeChuoDiaries,parseChuoCalendar} from '../scripts/sync-chuo-updates.mjs';
import {syncChuoRaceReports} from "../scripts/lib/chuo-race-reports.mjs";

test('only known long-distance diary authors are recorded, once per canonical URL',()=>{
 const post=(title,path)=>({title:{$t:title},published:{$t:'2026-12-13T18:48:00+09:00'},link:[{rel:'alternate',href:path}]});
 const url='https://chuoekiden.blogspot.com/2026/12/example.html';
 const roster=[{name:'佐藤 蓮',block:'長距離'},{name:'別の 選手',block:'短距離'}];
 const feed={entry:[
  post('感謝 Final Lap 佐藤蓮',url+'?m=1'),
  post('2026年 vol.53〜佐藤蓮〜',url),
  post('Final Lap 別の選手',url.replace('example','sprinter')),
  post('Final Lap 不明',url.replace('example','unknown')),
  post('大会結果 佐藤蓮',url.replace('example','result')),
  post('Final Lap 佐藤蓮','https://example.com/2026/12/example.html')
 ]};
 assert.deepEqual(mergeChuoDiaries(feed,[],roster),[['2026-12-13','佐藤 蓮',url]]);
 assert.deepEqual(mergeChuoDiaries(feed,[['2026-12-13','佐藤 蓮',url]],roster),[['2026-12-13','佐藤 蓮',url]]);
});

test('calendar uses fiscal-year rollover, month carry and skips undated events',()=>{
 const row=(month,day,title)=>'<tr>'+(month?'<td rowspan="2" class="column-1">'+month+'</td>':'')+
  '<td class="column-2">'+day+'</td><td class="column-3">'+title+'</td><td class="column-4">東京</td></tr>';
 const html='<h2 id="tablepress-24-name">2026年度大会スケジュール</h2><table id="tablepress-24">'+
  row(12,'20(日)','関東10マイル')+row(0,'27(日)','早稲田大記録会')+
  row(1,'2(土)~3(日)','箱根駅伝')+row(0,'未定','クロカン')+'</table>';
 const {fiscalYear,rows}=parseChuoCalendar(html);
 assert.equal(fiscalYear,2026);
 assert.deepEqual(rows.map(({start,end})=>[start,end]),[
  ['2026-12-20',undefined],['2026-12-27',undefined],['2027-01-02','2027-01-03']
 ]);
 assert.throws(()=>parseChuoCalendar(html.replace('2(土)~3(日)','32(土)')));
 assert.throws(()=>parseChuoCalendar('<table></table>'));
});

test('matches announcements by race and date, deduplicates and keeps provisional posts out',()=>{
 const meet={id:'test-meet',title:'早稲田大記録会',start:'2026-12-27'};
 const other={id:'other-meet',title:'関東10マイル',start:'2026-12-27'};
 const post=(title,stamp,slug,lines)=>({
  title:{$t:title},published:{$t:stamp},
  link:[{rel:'alternate',href:'https://chuoekiden.blogspot.com/2026/12/'+slug+'.html'}],
  content:{$t:lines.map(line=>'<div>'+line+'</div>').join('')}
 });
 const entry=post('大会エントリー','2026-12-26T12:00:00+09:00','entry',[
  '大会名：早稲田大学記録会','期日：12月27日(日)','【5000m】','栗村 凌(1)','栗村凌(1)','PM 三宅 悠斗(2)','不明 選手(1)'
 ]);
 const marks=['大会名：早稲田大学記録会','期日：12月27日(日)','【5000m】','2組 16:00スタート',
  '3着　栗村 凌(1)　13\'45"12　PB','(選手コメント)','4着  三宅 悠斗(2)  14\'00"99'];
 const final=post('大会結果','2026-12-27T17:30:00+09:00','result',marks);
 const provisional=post('大会結果速報','2026-12-27T20:00:00+09:00','preview',marks);
 const reports=syncChuoRaceReports([provisional,final,entry],[meet,other]);
 assert.deepEqual(Object.keys(reports),['test-meet']);
 assert.deepEqual(reports[meet.id].entries[0].athletes,['栗村 凌']);
 assert.equal(reports[meet.id].marks.length,1);
 assert.equal(reports[meet.id].marks[0].time,'13:45.12');
 assert.equal(reports[meet.id].marks[0].rank,3);
 assert.match(reports[meet.id].resultSource,/result\.html$/);
 assert.deepEqual(syncChuoRaceReports([entry,final],[meet,other],reports),reports);
 const revision=post('大会結果','2026-12-27T20:00:00+09:00','corrected',marks.map(line=>line.replace('45"12','45"13')));
 const revised=syncChuoRaceReports([revision],[meet,other],reports);
 assert.equal(revised[meet.id].marks.length,1);
 assert.equal(revised[meet.id].marks[0].time,'13:45.13');
});
