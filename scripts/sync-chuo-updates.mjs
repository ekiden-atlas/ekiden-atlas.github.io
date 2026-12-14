import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {CHUO_ATHLETES} from '../data/chuo.js';
import {CHUO_CLUB_BLOG,CHUO_CLUB_DIARIES} from '../data/chuo-club-diaries.js';
import {CHUO_OFFICIAL_CALENDAR} from '../data/chuo-official-calendar.js';
import {CHUO_RACE_REPORTS} from '../data/chuo-race-reports.js';
import {combineChuoSchedule} from '../data/chuo-schedule.js';
import {syncChuoRaceReports} from './lib/chuo-race-reports.mjs';

const run=promisify(execFile);
const calendarUrl='https://chuo-tf.com/schedule/';
const calendarStart='2026-12-01';
const diaryStart='2026-11-30';
const compact=value=>value.normalize('NFKC').replace(/\s+/gu,'');
const text=html=>html.replace(/<[^>]*>/g,'').replace(/&(?:nbsp|amp|quot|lt|gt|#039);/g,value=>({
 '&nbsp;':' ','&amp;':'&','&quot;':'"','&lt;':'<','&gt;':'>','&#039;':"'"
})[value]).trim();

function dateString(year,month,day){
 const date=[year,month,day].map(value=>String(value).padStart(2,'0')).join('-');
 const value=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(value.getTime())||value.toISOString().slice(0,10)!==date)throw new Error('Invalid Chuo date: '+date);
 return date;
}

function diaryPostUrl(value){
 if(!/^https:\/\/chuoekiden\.blogspot\.com\/\d{4}\/\d{2}\/[a-z0-9_-]+\.html(?:[?#].*)?$/i.test(value||''))return '';
 return value.split(/[?#]/)[0];
}

export function mergeChuoDiaries(feed,known=CHUO_CLUB_DIARIES,roster=CHUO_ATHLETES){
 if(!Array.isArray(feed?.entry)||!feed.entry.length)throw new Error('Official Chuo blog feed is empty or malformed.');
 const rows=new Map(known.map(row=>[diaryPostUrl(row[2]),row]));
 for(const post of feed.entry){
  const title=text(post.title?.$t||'').normalize('NFKC');
  if(!/(?:\bFinal Lap\b|^\d{4}年\s*vol\.\s*\d+)/i.test(title))continue;
  const url=diaryPostUrl(post.link?.find(link=>link.rel==='alternate')?.href);
  const published=post.published?.$t;
  if(!url||!Number.isFinite(Date.parse(published)))continue;
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo'}).format(new Date(published));
  if(date<diaryStart||rows.has(url))continue;
  const author=title.replace(/^.*?\bFinal Lap\b\s*|^\d{4}年\s*vol\.\s*\d+\s*/i,'').replace(/^[~〜～\s]+|[~〜～\s]+$/gu,'');
  const matches=roster.filter(member=>member.block==='長距離'&&compact(member.name)===compact(author));
  if(matches.length===1)rows.set(url,[date,matches[0].name,url]);
 }
 return [...rows.values()].sort((a,b)=>b[0].localeCompare(a[0])||a[2].localeCompare(b[2]));
}

export function parseChuoCalendar(html){
 const heading=html.match(/<h2\b[^>]*id="(tablepress-\d+)-name"[^>]*>\s*(\d{4})年度大会スケジュール\s*<\/h2>/u);
 const table=heading&&html.match(new RegExp('<table\\b[^>]*id="'+heading[1]+'"[^>]*>([\\s\\S]*?)<\\/table>'));
 if(!table)throw new Error('Official Chuo calendar table is missing.');
 const fiscalYear=Number(heading[2]);
 const dateInYear=(month,day)=>dateString(fiscalYear+Number(month<4),month,day);
 let month;
 const rows=new Map();
 for(const [,line] of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)){
  const cells=new Map([...line.matchAll(/<td\b[^>]*class="column-(\d)"[^>]*>([\s\S]*?)<\/td>/g)].map(([,column,content])=>[column,text(content)]));
  if(!cells.size)continue;
  if(cells.has('1'))month=Number(cells.get('1').normalize('NFKC'));
  const title=cells.get('3');
  const day=cells.get('2')?.normalize('NFKC');
  if(!title||!day||!month||month>12)throw new Error('Incomplete Chuo calendar row.');
  if(day==='未定'||day==='中止')continue;
  const span=/^(\d{1,2})(?:\([^)]*\))?(?:\s*[~〜～–－-]\s*(?:(\d{1,2})月)?(\d{1,2})(?:\([^)]*\))?)?$/u.exec(day);
  if(!span)throw new Error('Unrecognized Chuo calendar date: '+day);
  const start=dateInYear(month,Number(span[1]));
  if(start<calendarStart)continue;
  const end=span[3]?dateInYear(Number(span[2]||(Number(span[3])<Number(span[1])?month%12+1:month)),Number(span[3])):undefined;
  if(end&&end<start)throw new Error('Chuo calendar range runs backwards.');
  const key=start+':'+compact(title);
  const id=title==='関東10マイル'&&start==='2026-12-20'?'chuo-kanto-10mile-2026':
   title==='早稲田大記録会'&&start==='2026-12-27'?'chuo-waseda-meet-2026':
   'chuo-official-'+createHash('sha256').update(key).digest('hex').slice(0,14);
  const race=title==='箱根駅伝'?'hak':undefined;
  rows.set(key,{id,title,start,end,venue:cells.get('4')||undefined,source:calendarUrl,race});
 }
 if(!rows.size)throw new Error('No dated Chuo calendar events since the sync started.');
 return {fiscalYear,rows:[...rows.values()]};
}

async function get(url){
 const {stdout}=await run('curl',['--fail','--silent','--show-error','--max-time','25',url],{maxBuffer:8*1024*1024});
 return stdout;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [feed,html]=await Promise.all([get(CHUO_CLUB_BLOG+'feeds/posts/default?alt=json&max-results=100'),get(calendarUrl)]);
 const blog=JSON.parse(feed).feed;
 const diaries=mergeChuoDiaries(blog);
 const {fiscalYear,rows}=parseChuoCalendar(html);
 const calendar=[...CHUO_OFFICIAL_CALENDAR.filter(row=>row.start<fiscalYear+'-04-01'),...rows];
 const reports=syncChuoRaceReports(blog.entry,combineChuoSchedule(calendar),CHUO_RACE_REPORTS);
 console.log('中央大学官方赛事公告已对应 '+Object.keys(reports).length+' 项。');
 console.log('中央大学长距离组日志新增 '+(diaries.length-CHUO_CLUB_DIARIES.length)+' 篇，官方日历 '+calendar.length+' 项。');
 if(process.argv.includes('--apply')){
  await writeFile(new URL('../data/chuo-race-reports.js',import.meta.url),
   '// Generated by scripts/sync-chuo-updates.mjs from the official long-distance blog.\nexport const CHUO_RACE_REPORTS='+JSON.stringify(reports,null,2)+';\n');
  const files=[
   ['chuo-club-diaries.js','// Date, author, and original post from the official long-distance team blog.\nexport const CHUO_CLUB_BLOG='+JSON.stringify(CHUO_CLUB_BLOG)+';\n','CHUO_CLUB_DIARIES',diaries],
   ['chuo-official-calendar.js','// Generated from the public Chuo athletics schedule by scripts/sync-chuo-updates.mjs.\n','CHUO_OFFICIAL_CALENDAR',calendar]
  ];
  for(const [file,header,variable,entries] of files){
   const lines=entries.map(entry=>'  '+JSON.stringify(entry)+',\n').join('');
   await writeFile(new URL('../data/'+file,import.meta.url),header+'export const '+variable+'=[\n'+lines+'];\n');
  }
 }
}
