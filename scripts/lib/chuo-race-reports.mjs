import {createHash} from 'node:crypto';
import {CHUO_ATHLETES} from '../../data/chuo.js';
import {CHUO_RESULTS} from '../../data/chuo-2026-results.js';
import {calendarTitle} from '../../data/chuo-schedule.js';
import {recordLabel} from '../../js/record-names.js';

const roster=new Map(CHUO_ATHLETES.map(athlete=>[key(athlete.name),athlete]));
function key(name){return name.normalize('NFKC').replace(/\s/gu,'');}

const raceResultIdentity=row=>[row.date,key(row.name),recordLabel(row.event),row.time].join('|');
const existingMarks=new Set(CHUO_RESULTS.map(raceResultIdentity));
const dayMs=86400000;

function officialDates(line,published){
 const year=Number(published.slice(0,4));
 return [...line.matchAll(/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日/gu)].map(([,y,m,d])=>{
  const dates=(y?[Number(y)]:[year-1,year,year+1]).map(n=>new Date(Date.UTC(n,Number(m)-1,Number(d))));
  const best=dates.sort((a,b)=>Math.abs(a-Date.parse(published))-Math.abs(b-Date.parse(published)))[0];
  if(best.getUTCMonth()+1!==Number(m)||best.getUTCDate()!==Number(d)||Math.abs(best-Date.parse(published))>60*dayMs)return '';
  return best.toISOString().slice(0,10);
 }).filter(Boolean);
}

function sourceInfo(post){
 const title=(post.title?.$t||'').normalize('NFKC');
 const kind=/エントリー|出場選手/u.test(title)?'entry':/結果/u.test(title)?'result':'';
 const url=post.link?.find(link=>link.rel==='alternate')?.href?.split(/[?#]/)[0];
 if(!kind||/フォト|速報|暫定/u.test(title)||!/^https:\/\/chuoekiden\.blogspot\.com\/\d{4}\/\d{2}\/[\w-]+\.html$/i.test(url||''))return;
 if(!Number.isFinite(Date.parse(post.published?.$t)))return;
 const published=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo'}).format(new Date(post.published.$t));
 const body=(post.content?.$t||'').replace(/<\/?(?:div|p|br|li|tr)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').normalize('NFKC');
 return {kind,url,published,at:new Date(post.published.$t).toISOString(),body};
}

function clock(minute,second,fraction){
 const m=Number(minute);
 const s=String(second).padStart(2,'0');
 const base=m<60?m+':'+s:Math.floor(m/60)+':'+String(m%60).padStart(2,'0')+':'+s;
 return base+(fraction?'.'+fraction.padEnd(2,'0'):'');
}

function rowsFromBlock(lines,meet,dates,source){
 const groups=new Map();
 const marks=[];
 let event=source.kind==='entry'&&meet.race==='hak'?meet.title:'';
 let stage='';
 let date=dates.length===1&&meet.start===(meet.end||meet.start)?dates[0]:'';
 let inComment=false;
 for(const line of lines){
  if(/コメント|(?:応援|ご声援)(?:よろしく|ありがとうございました)/.test(line))inComment=true;
  if(inComment)continue;
  if(/^\d{1,2}月\d{1,2}日(?:\([^)]*\))?$/.test(line)){
   date=officialDates(line,source.published)[0]||'';
   continue;
  }
  const header=/^【\s*(\d{3,5}m(?:SC|障害)?|ハーフマラソン|マラソン|(?:\d+(?:\.\d+)?)km)\s*】$/iu.exec(line);
  if(header){event=recordLabel(header[1]);stage='';continue;}
  const group=/^(?:(\d+組)(?:\s+\d{1,2}:\d{2}スタート)?|[〈<]([^〉>]+組)[〉>])$/.exec(line);
  if(group){stage=group[1]||group[2];continue;}
  if(!event)continue;
  const entry=/^([\p{L}\s々]+)\(([1-4])\)$/u.exec(line);
  if(source.kind==='entry'&&entry){
   const athlete=roster.get(key(entry[1]));
   if(!athlete)continue;
   if(!groups.has(event))groups.set(event,new Set());
   groups.get(event).add(athlete.name);
   continue;
  }
  if(source.kind!=='result'||meet.race||!date||date<meet.start||date>(meet.end||meet.start)||date>source.published)continue;
  const result=/^(\d+)(?:着|位)\s+([\p{L}\s々]+)\(([1-4])\)\s+(\d{1,3})['’](\d{2})(?:["”]|['’]{2})(\d{1,2})?(?:\s+(PB|SB|初))?$/u.exec(line);
  if(!result||Number(result[5])>59)continue;
  const athlete=roster.get(key(result[2]));
  if(!athlete)continue;
  const row={name:athlete.name,date,year:Number(date.slice(0,4)),gradeAtRace:Number(result[3]),
   status:'student',gender:'男',unit:'中央大学',athleteId:athlete.id,meet:meet.title,event,time:clock(result[4],result[5],result[6]),
   rank:Number(result[1]),stage:stage||undefined,pb:result[7]==='PB'||undefined,source:source.url,verification:'primary'};
  if(existingMarks.has(raceResultIdentity(row)))continue;
  row.id='chuo:'+row.year+':official-'+createHash('sha256').update([meet.id,row.date,athlete.id,row.event,row.stage].join('|')).digest('hex').slice(0,16);
  marks.push(row);
 }
 return {entries:[...groups].map(([event,athletes])=>({event,athletes:[...athletes],published:source.published,source:source.url})),marks};
}

export function syncChuoRaceReports(posts,meets,existing={}){
 const reports=structuredClone(existing);
 const sorted=[...posts].map(sourceInfo).filter(Boolean).sort((a,b)=>a.at.localeCompare(b.at));
 for(const source of sorted){
  for(const block of source.body.split(/(?:^|\n)\s*大会名\s*:/u).slice(1)){
   const [title,...lines]=block.split('\n').map(line=>line.trim()).filter(Boolean);
   const dates=officialDates(lines.find(line=>/^(?:期日|日程|日時)\s*:/.test(line))||'',source.published);
   if(!dates.length)continue;
   const name=calendarTitle(title);
   const candidates=meets.filter(meet=>dates.some(date=>date>=meet.start&&date<=(meet.end||meet.start)))
    .filter(meet=>{const short=calendarTitle(meet.title);return name===short||(short.length>=5&&name.includes(short))||(meet.race==='hak'&&name.includes('箱根間往復大駅伝'));});
   if(candidates.length!==1)continue;
   const meet=candidates[0];
   if(source.kind==='result'&&dates.every(date=>date>source.published))continue;
   const report=reports[meet.id]??={};
   const field=source.kind+'Source';
   const dateField=source.kind+'PublishedAt';
   if(report[dateField]>source.at)continue;
   const {entries,marks}=rowsFromBlock(lines,meet,dates,source);
   report[field]=source.url;
   report[dateField]=source.at;
   if(source.kind==='entry')report.entries=entries;
   if(source.kind==='result'&&marks.length){
    const known=new Map((report.marks||[]).map(row=>[row.id,row]));
    for(const row of marks)known.set(row.id,row);
    report.marks=[...known.values()];
   }
  }
 }
 return Object.fromEntries(Object.entries(reports).sort(([a],[b])=>a.localeCompare(b)));
}
