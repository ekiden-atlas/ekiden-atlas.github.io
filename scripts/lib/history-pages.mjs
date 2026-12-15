import {readFile} from 'node:fs/promises';
import {athleteKey} from '../../js/athlete-names.js';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../../js/config.js';
import {ensureCatalog,historicalRowsForBuild,state} from '../../js/data.js';
import {publicHistoryProfiles,seasonHistoryPath} from '../../js/history-pages.js';
import {meetLabel,recordLabel} from '../../js/record-names.js';

const teams=['waseda','chuo'];
const https=value=>typeof value==='string'&&value.startsWith('https://');
const latestYear=new Date().getUTCFullYear();

async function readEditedKeys(table,fields,filter){
 const url=new URL('/rest/v1/'+table,SUPABASE_URL);
 const signal=AbortSignal.timeout(7000);
 const edits=[];
 for(let offset=0;;offset+=500){
  url.search=new URLSearchParams({select:fields,order:'id.asc',limit:'500',offset:String(offset),...filter});
  const response=await fetch(url,{headers:{apikey:SUPABASE_PUBLISHABLE_KEY},signal});
  if(!response.ok)throw new Error('Public edit keys unavailable');
  const rows=await response.json();
  edits.push(...rows.map(row=>({...row,is_deleted:true})));
  if(rows.length<500)return edits;
 }
}

export async function collectHistoryPages(officialFile){
 state.official=JSON.parse(await readFile(officialFile,'utf8'));
 await ensureCatalog('all');
 const initial=Object.fromEntries(teams.map(team=>[team,historicalRowsForBuild(team)]));
 let managed,legacy;
 try{
  [managed,legacy]=await Promise.all([
   readEditedKeys('wsd_public_content','kind,record_key',{kind:'in.(result,ekiden)'}),
   readEditedKeys('wsd_open_archive_edits','entity_type,record_key',{entity_type:'in.(ob_result,ekiden)'})
  ]);
 }catch{
  console.warn('History pages: using dynamic views while public edit keys are unavailable.');
 }
 const pages=[];
 for(const team of teams){
  const chuo=team==='chuo';
  state.managed=(managed||[]).filter(row=>row.record_key.startsWith('chuo:')===chuo);
  state.legacyEdits=chuo?[]:legacy||[];
  const source=managed&&legacy?historicalRowsForBuild(team):{results:[],archive:[]};
  const results=deduplicateResults(source.results.filter(row=>row.verification==='primary'&&https(row.source)&&historic(row)));
  const byAthlete=Map.groupBy(results,row=>athleteKey(row.name));
  for(const profile of publicHistoryProfiles.filter(profile=>profile.team===team)){
   pages.push({...profile,rows:byAthlete.get(athleteKey(profile.name))||[]});
  }
  for(const [head,rows] of [['results',results],['archive',source.archive.filter(row=>historic(row)&&https(row.source))]]){
   const years=[...new Set(initial[team][head].filter(historic).map(row=>Number(row.year)))].sort((a,b)=>b-a);
   const grouped=Map.groupBy(rows,row=>Number(row.year));
   pages.push({head,team,years,path:seasonHistoryPath(head,team)});
   for(const year of years){
    pages.push({head,team,year,rows:grouped.get(year)||[],path:seasonHistoryPath(head,team,year)});
   }
  }
 }
 return pages;
}

function historic(row){
 const year=Number(row.year);
 return Number.isInteger(year)&&year>=1900&&year<latestYear;
}

function deduplicateResults(rows){
 const seen=new Set();
 return rows.filter(row=>{
  const key=[athleteKey(row.name),row.date||row.year,meetLabel(row.meet),recordLabel(row.event),row.stage||'',row.time].join('|');
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 });
}
