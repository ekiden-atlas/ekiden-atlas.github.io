import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mergeChuoDiaries,parseChuoCalendar} from '../scripts/sync-chuo-updates.mjs';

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
