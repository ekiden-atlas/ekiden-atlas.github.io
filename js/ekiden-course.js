import {HAKONE_SECTION_RECORDS,CHUO_HAKONE_SCHOOL_RECORDS} from '../data/ekiden-official-history.js';
import {mountEkiden3D,destroyEkiden3D,prefetchEkiden3D} from './ekiden-3d.js';
import {isChuo} from './team.js';
import {chuoCatalog,ensureCatalog,parseTime} from './data.js';
import {GMAPS_EMBED_KEY} from './config.js';
import {language} from './i18n.js';
import {versionedUrl} from './asset-version.js';
import {canonicalAthleteName} from './athlete-names.js';
import {EKIDEN_LANDMARKS} from '../data/ekiden-landmarks.js';
// Ekiden course page module (vanilla ESM). Renders {hak|izu|zen} from data/ekiden-course-<id>.json.
// Usage: const m=await import('./ekiden-course.js'); await m.renderEkidenCourse(el,{id:'hak',t,lang,base:'.'}); ... m.destroyEkidenCourse();
// Deepened macaron palette (深马卡龙色) shared across leg chips, Leaflet map routes, and watercolor elevation cards
const SKETCH_COLORS=[
  {stroke:'#c95b68',wash:'#df8590'}, // 1区 深草莓
  {stroke:'#d4824a',wash:'#e6a373'}, // 2区 深杏桃
  {stroke:'#c79b3b',wash:'#ddba66'}, // 3区 深蜂蜜黄
  {stroke:'#4f9c76',wash:'#7bc09d'}, // 4区 深薄荷绿
  {stroke:'#438fa8',wash:'#6fb5cc'}, // 5区 深海盐蓝
  {stroke:'#6972c4',wash:'#929ae0'}, // 6区 深薰衣草蓝
  {stroke:'#9a68b8',wash:'#bc90d4'}, // 7区 深香芋紫
  {stroke:'#c46386',wash:'#de8eab'}, // 8区 深覆盆子粉
  {stroke:'#a17456',wash:'#c49b7e'}, // 9区 深焦糖可可
  {stroke:'#5578a3',wash:'#7fa1c9'}  // 10区 深蓝莓蓝
];
const COLORS=SKETCH_COLORS.map(c=>c.stroke);
const STATION_ZH={
  '大手町':'大手町','鶴見':'鹤见','戸塚':'户塚','平塚':'平塚','小田原':'小田原','芦ノ湖':'芦之湖',
  '出雲大社正面鳥居前':'出云大社正门鸟居前',
  '出雲市役所・JAしまね前':'出云市政府、JA 岛根前',
  'ゆめタウン斐川前':'Youme Town 斐川购物中心前',
  'JAラピタひらた店前':'JA Lapita 平田店前',
  '鳶巣コミュニティセンター前':'鸢巢社区中心前',
  '島根ワイナリー前':'岛根葡萄酒庄前',
  '出雲ドーム前':'出云巨蛋前',
  '熱田神宮西門前':'热田神宫西门前',
  'ファーストカーゴ前':'First Cargo 前',
  'BLUEGRASS ゴルフアカデミー前':'BLUEGRASS 高尔夫学院前',
  '霞ケ浦緑地前':'霞浦绿地前',
  'ファミリーマート鈴鹿林崎町店前':'全家便利店铃鹿林崎町店前',
  'ザ・ビッグエクストラ津河芸店前':'The Big Extra 津河艺店前',
  'ベイスクエア津ラッツ':'津 LATS 购物中心',
  'JAみえなか前':'JA Mienaka 前',
  '伊勢神宮内宮宇治橋前':'伊势神宫内宫宇治桥前',
};
function leafletUrl(file){
  const url=new URL(`./vendor/leaflet/${file}`,import.meta.url);
  return versionedUrl(url,`js/vendor/leaflet/${file}`,import.meta.url).href;
}
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function courseText(value, lang){
  if(typeof value==='string'||value==null)return value??'';
  const key=lang||language();
  return value[key]||value.zh||'';
}
function streetViewCoordinates(point){
  return (point.viewpoint??[point.lat,point.lng]).map(coordinate=>Number(coordinate).toFixed(6)).join(',');
}
export function streetViewPanoUrl(point){
  const heading=Math.round(Number(point.heading))%360;
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${streetViewCoordinates(point)}&heading=${heading}`;
}
export function streetViewEmbedUrl(point,key=GMAPS_EMBED_KEY){
  if(!key)return '';
  const heading=Math.round(Number(point.heading))%360;
  return `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(key)}&location=${streetViewCoordinates(point)}&heading=${heading}&pitch=0&fov=90`;
}
export function formatPace(timeStr,km){
  const sec=parseTime(timeStr);
  if(!Number.isFinite(sec)||sec<=0||!Number.isFinite(km)||km<=0)return '';
  const perKm=Math.round(sec/km);
  const m=Math.floor(perKm/60),s=perKm%60;
  return `${m}:${String(s).padStart(2,'0')}/km`;
}
function profileElevAt(profile,km){
  if(!Array.isArray(profile)||!profile.length)return 0;
  if(km<=profile[0][0])return profile[0][1];
  const last=profile[profile.length-1];
  if(km>=last[0])return last[1];
  let lo=0,hi=profile.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;profile[mid][0]<km?lo=mid:hi=mid;}
  const a=profile[lo],b=profile[hi],f=b[0]>a[0]?(km-a[0])/(b[0]-a[0]):0;
  return a[1]+(b[1]-a[1])*f;
}
export function computeKmGradients(profile,totalKm){
  if(!Array.isArray(profile)||profile.length<2||!Number.isFinite(totalKm)||totalKm<=0)return {segments:[],steepestUp:null,steepestDown:null};
  const segments=[];
  let start=0;
  while(start<totalKm-1e-6){
    const end=Math.min(totalKm,Math.floor(start)+1);
    const len=end-start;
    if(len<0.15&&segments.length){
      const prev=segments[segments.length-1];
      const e0=profileElevAt(profile,prev.from),e1=profileElevAt(profile,totalKm);
      const totalLen=totalKm-prev.from;
      prev.to=Math.round(totalKm*10)/10;
      prev.deltaM=Math.round((e1-e0)*10)/10;
      prev.grade=Math.round(((e1-e0)/(totalLen*1000))*1000)/10;
      prev.mid=Math.round(((prev.from+totalKm)/2)*100)/100;
      break;
    }
    const e0=profileElevAt(profile,start),e1=profileElevAt(profile,end);
    const grade=Math.round(((e1-e0)/(len*1000))*1000)/10;
    segments.push({
      from:Math.round(start*10)/10,
      to:Math.round(end*10)/10,
      mid:Math.round(((start+end)/2)*100)/100,
      deltaM:Math.round((e1-e0)*10)/10,
      grade
    });
    start=end;
  }
  let steepestUp=null,steepestDown=null;
  for(const seg of segments){
    if(seg.grade>0&&(!steepestUp||seg.grade>steepestUp.grade))steepestUp=seg;
    if(seg.grade<0&&(!steepestDown||seg.grade<steepestDown.grade))steepestDown=seg;
  }
  return {segments,steepestUp,steepestDown};
}
export function localGradientAt(pts,km){
  if(!Array.isArray(pts)||pts.length<2)return null;
  const maxX=pts[pts.length-1].x;
  const w=0.15;
  const x0=Math.max(pts[0].x,km-w),x1=Math.min(maxX,km+w);
  if(x1-x0<0.02)return null;
  const atX=x=>{
    if(x<=pts[0].x)return pts[0].e;
    if(x>=maxX)return pts[pts.length-1].e;
    let lo=0,hi=pts.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;pts[mid].x<x?lo=mid:hi=mid;}
    const a=pts[lo],b=pts[hi],f=b.x>a.x?(x-a.x)/(b.x-a.x):0;
    return a.e+(b.e-a.e)*f;
  };
  return Math.round(((atX(x1)-atX(x0))/((x1-x0)*1000))*1000)/10;
}
function courseDataUrl(id, base='.'){
  const root=new URL('../', import.meta.url);
  const url=new URL(`${base}/data/ekiden-course-${id}.json`, root);
  return versionedUrl(url,`data/ekiden-course-${id}.json`,import.meta.url).href;
}
function landmarkAssetUrl(file, base='.'){
  const root=new URL('../', import.meta.url);
  const url=new URL(`${base}/assets/landmarks/${file}`, root);
  return versionedUrl(url,`assets/landmarks/${file}`,import.meta.url).href;
}
const courseCache=new Map();
function preconnect(origin){
  if(typeof document==='undefined'||document.querySelector(`link[rel="preconnect"][href="${origin}"]`))return;
  const l=document.createElement('link');l.rel='preconnect';l.href=origin;l.crossOrigin='';document.head.append(l);
}
async function loadCourseData(id,base='.',signal){
  const key=`${base}:${id}`;
  if(courseCache.has(key))return courseCache.get(key);
  // Dedicated pages ship only their own course. Hash routes still use fetch.
  const inline=document.getElementById('course-data-'+id);
  if(inline){
    try{
      const data=JSON.parse(inline.textContent);
      if(Array.isArray(data?.legs)&&data.legs.length&&Number.isFinite(data.totalKm)){
        courseCache.set(key,data);
        return data;
      }
    }catch{/* Fall back to the standalone file. */}
  }
  // Prefetch is best effort. A foreground request gets one cache-busting retry.
  for(let attempt=0;attempt<2;attempt++){
    if(signal?.aborted)throw signal.reason;
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    const timeout=setTimeout(cancel,12000);
    try{
      const url=new URL(courseDataUrl(id,base));
      if(attempt)url.searchParams.set('retry','1');
      const response=await fetch(url,{signal:controller.signal});
      if(!response.ok)throw new Error(String(response.status));
      const data=await response.json();
      if(!Array.isArray(data?.legs)||!data.legs.length||!Number.isFinite(data.totalKm))throw new Error('Invalid course');
      courseCache.set(key,data);
      return data;
    }catch(error){
      if(!signal||signal.aborted||attempt)throw error;
    }finally{
      clearTimeout(timeout);
      signal?.removeEventListener('abort',cancel);
    }
    await new Promise(resolve=>setTimeout(resolve,450));
  }
}
export function prefetchCourse(id,base='.'){
  loadLeaflet().catch(()=>{});
  if(id)loadCourseData(id,base).catch(()=>{});
}
let leafletPromise=null;
export function loadLeaflet(){
  if(window.L&&document.querySelector(`link[href="${leafletUrl('leaflet.css')}"]`)?.sheet)return Promise.resolve(window.L);
  if(leafletPromise)return leafletPromise;
  preconnect('https://tile.openstreetmap.org');
  preconnect('https://cyberjapandata.gsi.go.jp');
  const cssHref=leafletUrl('leaflet.css');
  const jsHref=leafletUrl('leaflet.js');
  const cssReady=new Promise(res=>{
    let l=document.querySelector(`link[href="${cssHref}"]`);
    if(l){if(l.sheet)return res();l.addEventListener('load',()=>res(),{once:true});l.addEventListener('error',()=>res(),{once:true});return;}
    l=document.createElement('link');l.rel='stylesheet';l.href=cssHref;
    l.onload=()=>res();l.onerror=()=>res();
    document.head.append(l);
  });
  const jsReady=window.L?Promise.resolve(window.L):new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=jsHref;
    s.onload=()=>res(window.L);
    s.onerror=()=>rej(new Error('leaflet'));
    document.head.append(s);
  });
  leafletPromise=Promise.all([cssReady,jsReady]).then(([,L])=>L).catch(err=>{leafletPromise=null;throw err;});
  return leafletPromise;
}
let current=null;
export function destroyEkidenCourse(){
  if(!current)return;
  const st=current;
  current=null;
  st.abort.abort();
  clearTimeout(st.timer);
  st.close3d?.();
  st.mapResize?.disconnect();
  const map=st.map;
  st.map=null;
  st.pin=null;
  if(map){
    try{
      map._animatingZoom=false;
      if(map._mapPane)map._mapPane.style.transition='none';
      map.stop();
      map.remove();
    }catch{}
  }
  st.root.replaceChildren();
}
// Orthographic relief from the bundled profile samples. No tiles or GPU required.
export function staticCourse(leg,tr){
  const points=leg.profile;
  const [,base,lat,lon]=points[0];
  const cos=Math.cos(lat*Math.PI/180);
  const xy=points.map(([,e,y,x])=>[(x-lon)*cos*111320,(y-lat)*111320,e-base]);
  const [dx,dy]=xy.at(-1);
  const angle=Math.atan2(dy,dx),c=Math.cos(angle),s=Math.sin(angle);
  const rotated=xy.map(([x,y,z])=>[x*c+y*s,(x*s-y*c)*0.47,z]);
  const floor=Math.min(...rotated.map(p=>p[2]));
  const route=rotated.map(([x,y,z])=>[x,y-(z-floor)*3]);
  const xs=route.map(p=>p[0]),ys=route.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  const scale=Math.min(536/Math.max(1,w),184/Math.max(1,h));
  const line=route.map(([x,y])=>[(280+(x-left-w/2)*scale).toFixed(1),(112+(y-top-h/2)*scale).toFixed(1)]);
  const label=leg.from+' → '+leg.to;
  return `<div class="ec3d-static">
    <strong>${E(label)} · ${leg.km} km</strong>
    <svg viewBox="0 0 560 224" role="img" aria-label="${E(label)}">
     <polyline points="${line.join(' ')}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>
     ${[line[0],line.at(-1)].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="8" stroke="currentColor" stroke-width="4" fill="${i?'currentColor':'white'}"/>`).join('')}
    </svg>
    <p>${E(tr('ec3dStatic'))}</p><button type="button" class="btn btn-sm" data-3d-reload>${E(tr('ecRetry'))}</button>
   </div>`;
}

export async function renderEkidenCourse(root,{id,t,base='.',lang,leg}={}){
  destroyEkidenCourse();
  loadLeaflet().catch(()=>{});
  const textLang=lang||language();
  const tx=value=>courseText(value,textLang);
  const abort=new AbortController();const sig={signal:abort.signal};
  const st={root,abort,map:null,timer:0,day:1,sel:null,layers:{},pin:null,stations:null,sv:null,open3d:false,close3d:null};current=st;
  const tr=(k,v={})=>{let s=(t&&t(k,v))||k;if(s===k){const pack=FALLBACK[textLang]||FALLBACK.zh;s=pack[k]||FALLBACK.zh[k]||k}return s.replace(/\{(\w+)\}/g,(_,x)=>v[x]??'')};
  const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let data;
  const chuoReady=ensureCatalog('chuo').catch(()=>{});
  try{
    const pending=loadCourseData(id,base,abort.signal);
    // Start the local engine download behind the course request, without
    // allocating a WebGL context or waiting on it to render the 2D view.
    prefetchEkiden3D();
    data=await pending;
  }catch(err){
    if(abort.signal.aborted||current!==st)return;
    throw err;
  }
  if(current!==st)return;
  const LEGS=data.legs,col=n=>COLORS[(n-1)%10],byLeg=n=>LEGS.find(l=>l.leg===n),hasDays=!!data.days;
  const dayLegs=()=>hasDays?LEGS.filter(l=>l.day===st.day):LEGS;
  const initialLeg=byLeg(Number(leg));
  if(initialLeg){st.sel=initialLeg.leg;if(hasDays&&initialLeg.day)st.day=initialLeg.day;}
  root.innerHTML=`<div class="ec wrap">
   <nav class="ec-crumb" aria-label="${E(tr('ecBreadcrumb'))}"><a href="#home">${E(tr('ecBack'))}</a> › <a href="#home">${E(tr('ecCrumbIntro'))}</a> › <span aria-current="page">${E(tx(data.name))}</span></nav>
   <header class="ec-head"><div class="ec-meta"><span class="season-month">${E(data.edition)}</span><span lang="ja" class="ec-ja">${E(data.nameJa)}</span></div>
   <h1 tabindex="-1">${E(tr('ecTitle',{race:tx(data.name)}))}</h1>
   <p>${E(tr('ecLead',{legs:LEGS.length,km:data.totalKm.toFixed(1)}))}</p></header>
   <div class="ec-controls">${hasDays?`<div class="ec-days" role="group"><button type="button" data-day="1" aria-pressed="${st.day===1?'true':'false'}">${E(tr('ecDay1'))}<small>${E(tr('ecDay1Date'))}</small></button><button type="button" data-day="2" aria-pressed="${st.day===2?'true':'false'}">${E(tr('ecDay2'))}<small>${E(tr('ecDay2Date'))}</small></button></div>`:''}
   <div class="ec-chips" role="group"></div>
   <button type="button" class="ec-3d-btn" aria-pressed="false"><span class="ec-3d-dot" aria-hidden="true">3D</span>${E(tr('ec3dOpen'))}</button></div>
   <section class="ec-3d-host" hidden aria-label="${E(tr('ec3dOpen'))}"></section>
   <div class="ec-grid">
    <section class="ec-mapbox"><div class="ec-map" role="application" aria-label="${E(tx(data.name))}"></div><div class="ec-msg" hidden></div></section>
    <section class="ec-profile"><div class="ec-profile-head"><div class="ec-profile-titles"><h2 class="ec-prof-title"></h2><p class="ec-prof-sub"></p></div><div class="ec-prof-right"><div class="ec-prof-stats" hidden></div><button type="button" class="ec-prof-full" aria-pressed="true">${E(tr('ecFull'))}</button></div></div><div class="ec-svgwrap"><svg class="ec-svg" role="img" preserveAspectRatio="none"></svg><div class="ec-tip" hidden></div></div><div class="ec-grad" hidden></div></section>
   </div>
   <aside class="ec-panel" aria-live="polite"></aside>
   <section class="ec-sources"><h2>${E(tr('ecSources'))}</h2><ul>
    <li><a href="${E(data.official)}" target="_blank" rel="noopener">${E(tr('ecOfficial'))}</a>（${E(data.nameJa)}）</li>
    ${data.caveats.map(c=>`<li>${E(tx(c))}</li>`).join('')}
    <li>© OpenStreetMap contributors · OSRM${data.id==='hak'?'':' · 国土地理院'}</li></ul></section>
   ${data.id==='hak'?'':`<p class="ec-credit">${E(tr('ecCredit'))}</p>`}</div>`;
  const $=s=>root.querySelector(s);
  const svg=$('.ec-svg');
  const host3d=$('.ec-3d-host'),btn3d=$('.ec-3d-btn');
  function default3dLeg(){
    if(st.sel)return st.sel;
    if(data.id==='hak')return st.day===2?6:5;
    if(data.id==='zen')return 8;
    return 1;
  }
  const playbackOptions={};
  let recoveryTimer;
  function clearRecovery(){clearTimeout(recoveryTimer);}
  abort.signal.addEventListener('abort',clearRecovery,{once:true});
  function resumeCourse(){
    if(current!==st)return;
    if(st.open3d&&host3d.querySelector('.ec3d-static'))sync3d();
    else if(!st.open3d)prefetchEkiden3D();
  }
  window.addEventListener('online',resumeCourse,sig);
  async function sync3d(recovery=0){
    clearRecovery();
    if(!st.open3d||!st.sel){
      st.open3d=false;
      st.close3d?.();
      btn3d?.setAttribute('aria-pressed','false');
      return;
    }
    const targetLeg=byLeg(st.sel);
    if(!targetLeg){
      st.open3d=false;
      btn3d?.setAttribute('aria-pressed','false');
      return;
    }
    btn3d?.setAttribute('aria-pressed','true');
    if(host3d.hidden){
      host3d.hidden=false;
      host3d.innerHTML=`<div class="ec3d-shell"><div class="ec3d-loading">${E(tr('ec3dLoading'))}</div></div>`;
      host3d.scrollIntoView({behavior:'smooth',block:'nearest'});
    }
    try{
      if(current!==st||!st.open3d||st.sel!==targetLeg.leg)return;
      st.close3d=destroyEkiden3D;
      await mountEkiden3D(host3d,{
        raceId:data.id,
        raceName:tx(data.name),
        leg:textLang==='zh'?{
          ...targetLeg,
          from:STATION_ZH[targetLeg.from]??targetLeg.from,
          to:STATION_ZH[targetLeg.to]??targetLeg.to
        }:targetLeg,
        options:playbackOptions,
        color:col(targetLeg.leg),
        tr,
        lang:textLang,
        onFailure:showStatic,
        onClose:()=>{st.open3d=false;btn3d?.setAttribute('aria-pressed','false');}
      });
    }catch(error){showStatic(error);}
    function showStatic(error){
      if(current!==st||!st.open3d||st.sel!==targetLeg.leg)return;
      console.warn('3D unavailable',error);
      destroyEkiden3D();
      host3d.hidden=false;
      st.close3d=()=>{clearRecovery();host3d.replaceChildren();host3d.hidden=true;};
      host3d.innerHTML=staticCourse(targetLeg,tr);
      host3d.querySelector('[data-3d-reload]').onclick=()=>sync3d();
      // Retry asset failures only. A device without WebGL should keep its
      // static view instead of repeatedly creating unsupported contexts.
      if(error?.name==='EngineAssetError'&&navigator.onLine!==false&&recovery<2){
        recoveryTimer=setTimeout(()=>{
          if(current===st&&st.open3d&&st.sel===targetLeg.leg&&host3d.querySelector('.ec3d-static')){
            sync3d(recovery+1);
          }
        },recovery===0?1500:4500);
      }
    }
  }
  function msg(s){const m=$('.ec-msg');m.textContent=s;m.hidden=!s}
  function chips(){$('.ec-chips').innerHTML=dayLegs().map(l=>`<button type="button" data-leg="${l.leg}" style="--c:${col(l.leg)}" aria-pressed="${st.sel===l.leg}"><span class="dot"></span>${E(tr('ecLeg',{leg:l.leg}))}</button>`).join('')}
  function setDay(d){st.day=d;if(st.sel&&byLeg(st.sel).day!==d)st.sel=null;root.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.day===d)));refresh()}
  function select(n){st.sel=n;if(n&&hasDays&&byLeg(n).day!==st.day){st.day=byLeg(n).day;root.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.day===st.day)))}refresh()}
  function refresh(){chips();drawMap();drawProfile();panel();fit();if(st.open3d)sync3d();}
  $('.ec-chips').addEventListener('click',e=>{const b=e.target.closest('button');if(b)select(+b.dataset.leg===st.sel?null:+b.dataset.leg)},sig);
  const warm3d=()=>prefetchEkiden3D();
  btn3d.addEventListener('pointerenter',warm3d,{once:true,passive:true,signal:sig.signal});
  btn3d.addEventListener('focus',warm3d,{once:true,passive:true,signal:sig.signal});
  btn3d.addEventListener('click',()=>{
    if(st.open3d){
      st.open3d=false;
      st.close3d?.();
      btn3d.setAttribute('aria-pressed','false');
      return;
    }
    st.open3d=true;
    if(!st.sel)select(default3dLeg());
    else sync3d();
  },sig);
  root.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>setDay(+b.dataset.day),sig));
  function routeLabel(from,to){
    const original=`<div class="route"><strong>${E(from)}</strong><span class="arr">→</span><strong>${E(to)}</strong></div>`;
    if(textLang!=='zh')return original;
    const fromZh=STATION_ZH[from]??from,toZh=STATION_ZH[to]??to;
    if(fromZh===from&&toZh===to)return original;
    return `${original}<p class="ec-route-zh">${E(fromZh)} → ${E(toZh)}</p>`;
  }
  function panel(){
    const p=$('.ec-panel');const ls=dayLegs();
    if(!st.sel){const tot=ls.reduce((a,l)=>a+l.km,0);
      p.innerHTML=`<h2>${E(hasDays?(st.day===1?tr('ecDay1'):tr('ecDay2')):tr('ecOverview'))}</h2>${routeLabel(ls[0].from,ls.at(-1).to)}
      <div class="ec-stats"><div><small>${E(tr('ecTotal'))}</small><strong>${tot.toFixed(1)} km</strong></div><div><small>${E(tr('ecLegs'))}</small><strong>${ls.length}</strong></div><div><small>${E(tr('ecMaxE'))}</small><strong>${Math.max(...ls.map(l=>l.maxE))} m</strong></div></div><p class="hint">${E(tr('ecHint'))}</p>`;return}
    const l=byLeg(st.sel),r=l.record;
    const recPace=r?formatPace(r[3],l.km):'';
    p.innerHTML=`<div class="ec-panel-top"><span class="tag-leg" style="--c:${col(l.leg)}">${E(tr('ecLeg',{leg:l.leg}))}</span><button type="button" class="ec-close">${E(tr('ecClose'))}</button></div><h2>${E(tr('ecLeg',{leg:l.leg}))}</h2>
     <div class="ec-panel-body">
      <div>
       ${routeLabel(l.from,l.to)}
       <div class="ec-stats"><div><small>${E(tr('ecDist'))}</small><strong>${l.km.toFixed(1)} km</strong></div><div><small>${E(tr('ecGain'))}</small><strong>${l.gain} m</strong></div><div><small>${E(tr('ecLoss'))}</small><strong>${l.loss} m</strong></div></div>
       ${l.approximate?`<p class="ec-approx">${E(tr('ecApprox'))}</p>`:''}
       <p class="ec-desc">${E(tx(l.desc))}</p>
       ${streetViewSection(l)}
      </div>
      <div>
       ${r?`<div class="rec"><strong>${E(tr('ecRecord'))}</strong>　<span class="mono">${E(r[3])}</span>${recPace?` <span class="ec-pace">${E(recPace)}</span>`:''}　${E(r[2])}（${E(r[1])}，${E(r[0])}）<br><small>${E(tr('ecRecordSince',{since:r[4]}))}</small></div>`:''}
       ${teamHistory(l)}
      </div>
     </div>`;
    if(GMAPS_EMBED_KEY&&l.streetview?.length)showStreetView(0);
  }
  function runnerLink(mark){
    const runner=E(canonicalAthleteName(mark.name));
    return mark.source?`<a href="${E(mark.source)}" target="_blank" rel="noopener noreferrer">${runner}</a>`:runner;
  }
  function teamHistory(leg){
    const waseda=new Map(leg.waseda.map(row=>[row.year,row]));
    const chuo=new Map((chuoCatalog().CHUO_EKIDEN||[]).filter(row=>row.race===id).flatMap(row=>
      row.legs.filter(mark=>mark.leg===leg.leg).map(mark=>[row.year,{...mark,source:row.source}])));
    const years=[...new Set([...waseda.keys(),...chuo.keys()])].sort((a,b)=>b-a);
    const recent=years.filter(year=>year>=years[0]-4);
    const history=isChuo?chuo:waseda;
    const ownYears=recent.filter(year=>history.has(year));
    const heading=tr(isChuo?'ecChuoHistory':'ecWaseda');
    const historyTable=ownYears.length?`<h3>${E(heading)}</h3><table class="ec-team-history">
      <thead><tr>${['ecYear','ecRunner','ecTime','ecPace','ecRank'].map(key=>`<th scope="col">${E(tr(key))}</th>`).join('')}</tr></thead>
      <tbody>${ownYears.map(year=>{
        const mark=history.get(year);
        const pace=formatPace(mark.time,leg.km)||'—';
        const rank=mark.rank==null?'—':tr('ecRankN',{n:mark.rank});
        return `<tr><th scope="row">${year}</th><td>${runnerLink(mark)}</td><td class="mono">${E(mark.time)}</td><td class="mono ec-pace-cell">${E(pace)}</td><td>${E(rank)}</td></tr>`;
      }).join('')}</tbody></table>`:'';
    const comparison=waseda.size&&chuo.size?`<details class="ec-team-disclosure">
      <summary class="btn btn-sm">${E(tr('ecCompareTeams'))}</summary>
      ${comparisonTable(waseda,chuo,recent,leg.km)}</details>`:'';
    const official=id==='hak'&&(isChuo?CHUO_HAKONE_SCHOOL_RECORDS:HAKONE_SECTION_RECORDS)
      .find(row=>row.scope==='school'&&row.leg===leg.leg);
    const marks=ownYears.map(year=>({...history.get(year),year})).filter(row=>parseTime(row.time)>0);
    const fastest=Math.min(...marks.map(row=>parseTime(row.time)));
    const best=official?[official]:marks.filter(row=>parseTime(row.time)===fastest);
    const unit=isChuo?'中央大学':'早稲田大学';
    const range=marks.length?[...new Set([marks.at(-1).year,marks[0].year])].join('–'):'';
    const school=best.length?`<div class="rec ec-school-best"><strong>${E(unit)} · ${E(tr(official?'ecSchoolRecord':'ecListedBest'))}</strong>
      ${official?'':`<small>（${E(range)}）</small>`}
      ${best.map(row=>`<div><span class="mono">${E(row.time)}</span>　${runnerLink(row)}（${E(row.year)}）</div>`).join('')}</div>`:'';
    return school+historyTable+comparison;
  }
  function comparisonTable(waseda,chuo,recent,km){
    const cell=(mark,missing,advantage)=>{
      if(!mark)return `<td>${E(missing)}</td>`;
      const pace=formatPace(mark.time,km);
      const rank=mark.rank==null?'':` · ${E(tr('ecRankN',{n:mark.rank}))}`;
      const faster=advantage>0?`<small class="ec-team-gap">${E(tr('ecTeamFaster',{seconds:advantage}))}</small>`:'';
      return `<td>${runnerLink(mark)}<br><strong class="mono">${E(mark.time)}</strong>${pace?` <span class="ec-pace">${E(pace)}</span>`:''}${rank}${faster}</td>`;
    };
    return `<h3>${E(tr('ecTeamComparison'))}</h3><table class="ec-team-table">
      <thead><tr><th scope="col">${E(tr('ecYear'))}</th><th scope="col">${E(tr('ecTeamWaseda'))}</th><th scope="col">${E(tr('ecTeamChuo'))}</th></tr></thead>
      <tbody>${recent.map(year=>{
        const first=waseda.get(year),second=chuo.get(year);
        const delta=parseTime(second?.time)-parseTime(first?.time);
        const difference=Number.isFinite(delta)?delta:0;
        const firstMissing=id==='izu'&&year===2022?tr('ecTeamDidNotEnter'):'—';
        return `<tr><th scope="row">${year}</th>${cell(first,firstMissing,difference)}${cell(second,'—',-difference)}</tr>`;
      }).join('')}</tbody></table>`;
  }
  async function initMap(){
    let L;try{L=await loadLeaflet()}catch{if(current===st){msg(tr('ecMapFail'));$('.ec-map').classList.add('ec-map--off')}return}
    if(current!==st)return;
    const map=L.map($('.ec-map'),{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:!RM,markerZoomAnimation:false});st.map=map;map.fitBounds(L.latLngBounds(LEGS.flatMap(l=>l.path)),{animate:false});
    const basemaps=[
      ['https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}],
      ['https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',{maxZoom:18,minNativeZoom:5,attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院</a>'}],
    ];
    function loadBasemap(index){
      if(current!==st||!st.map)return;
      const [url,options]=basemaps[index];
      const tiles=L.tileLayer(url,options);
      let loaded=0,switched=false;
      const onLoading=()=>{
        loaded=0;
        clearTimeout(st.timer);
        st.timer=setTimeout(unavailable,2500);
      };
      const onTileLoad=()=>{loaded++;msg('')};
      function unavailable(){
        clearTimeout(st.timer);
        if(switched||current!==st||!st.map||loaded||!map.hasLayer(tiles))return;
        switched=true;
        tiles.off('loading',onLoading);
        tiles.off('tileload',onTileLoad);
        tiles.off('load',unavailable);
        if(index+1<basemaps.length){
          // Defer switching out of Leaflet's synchronous 'load' callback so GridLayer finishes cleanly.
          setTimeout(()=>{
            if(current!==st||!st.map)return;
            try{if(map.hasLayer(tiles))map.removeLayer(tiles);}catch{}
            loadBasemap(index+1);
          },0);
        }else msg(tr('ecTileFail'));
      }
      tiles.on('loading',onLoading);
      tiles.on('tileload',onTileLoad);
      tiles.on('load',unavailable);
      tiles.addTo(map);
    }
    loadBasemap(0);
    st.stations=L.layerGroup().addTo(map);
    st.sv=L.layerGroup().addTo(map);
    for(const l of LEGS){const pl=L.polyline(l.path,{color:col(l.leg),weight:5,opacity:.9,lineCap:'round'}).addTo(map);const hit=L.polyline(l.path,{weight:22,opacity:0}).addTo(map);
      for(const x of [pl,hit])x.on('click',()=>select(st.sel===l.leg?null:l.leg));pl.bindTooltip(`${tr('ecLeg',{leg:l.leg})} ${l.from}→${l.to} ${l.km.toFixed(1)}km`,{sticky:true});st.layers[l.leg]={pl,hit}}
    st.pin=L.marker(LEGS[0].path[0],{icon:L.divIcon({className:'',html:'<div class="ec-pin"></div>',iconSize:[18,18],iconAnchor:[9,9]}),interactive:false,keyboard:false,opacity:0}).addTo(map);
    drawMap();fit();
    requestAnimationFrame(()=>{if(current===st&&st.map)st.map.invalidateSize({animate:false});});
    // The elevation panel can change the map height when its content reflows.
    st.mapResize=new ResizeObserver(()=>{if(current===st&&st.map)map.invalidateSize({animate:false});});
    st.mapResize.observe(map.getContainer());
  }
  function drawMap(){
    const L=window.L,map=st.map;if(!map||current!==st)return;
    for(const l of LEGS){const {pl,hit}=st.layers[l.leg];const inDay=!hasDays||l.day===st.day,isSel=st.sel===l.leg;
      pl.setStyle({opacity:isSel?1:inDay?(st.sel?.4:.92):.12,weight:isSel?8:inDay?5:3,dashArray:inDay?null:'4 8'});if(isSel)pl.bringToFront();const h=hit.getElement();if(h)h.style.pointerEvents=inDay?'stroke':'none'}
    st.stations.clearLayers();const ls=dayLegs();const pts=[[ls[0].path[0],ls[0].from],...ls.map(l=>[l.path.at(-1),l.to])];
    pts.forEach(([p,name],i)=>L.circleMarker(p,{radius:6,color:'#59162c',weight:3,fillColor:'#fff',fillOpacity:1}).addTo(st.stations).bindTooltip(name,{permanent:true,direction:i%2?'top':'bottom',className:'ec-station',offset:[0,i%2?-6:6]}));
    drawStreetMarkers();
  }
  function drawStreetMarkers(){
    const L=window.L;
    if(!st.sv||!L||current!==st)return;
    st.sv.clearLayers();
    if(!st.sel)return;
    const l=byLeg(st.sel);
    (l.streetview||[]).forEach((p,i)=>{
      const marker=L.circleMarker([p.lat,p.lng],{radius:5,color:'#59162c',weight:2,fillColor:'#d4ad78',fillOpacity:1});
      marker.bindTooltip(tx(p.label),{direction:'top',className:'ec-sv-tip'});
      marker.on('click',ev=>{
        L.DomEvent.stopPropagation(ev);
        if(GMAPS_EMBED_KEY)showStreetView(i);
        else window.open(streetViewPanoUrl(p),'_blank','noopener');
      });
      marker.addTo(st.sv);
    });
  }
  function streetViewSection(l){
    const points=l.streetview;
    if(!Array.isArray(points)||!points.length)return '';
    const chips=points.map((p,i)=>{
      const label=E(tx(p.label));
      if(!GMAPS_EMBED_KEY)return `<a class="ec-sv-chip" href="${E(streetViewPanoUrl(p))}" target="_blank" rel="noopener" title="${E(tr('ecStreetViewOpen'))}">${label}<span aria-hidden="true">↗</span></a>`;
      return `<button type="button" class="ec-sv-chip" data-sv="${i}" aria-pressed="false">${label}</button>`;
    }).join('');
    const view=GMAPS_EMBED_KEY?`<div class="ec-sv-view" hidden><div class="ec-sv-frame"></div><a class="ec-sv-open" target="_blank" rel="noopener">${E(tr('ecStreetViewOpen'))}</a></div>`:'';
    const icon=`<svg class="ec-sv-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M9.2 5.5 10.6 8H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1.4l1.4-2.5h.4zm2.8 4.2a3.8 3.8 0 1 0 3.8 3.8 3.8 3.8 0 0 0-3.8-3.8zm0 1.8a2 2 0 1 1-2 2 2 2 0 0 1 2-2z"/></svg>`;
    return `<section class="ec-sv"><h3 class="ec-sv-title">${icon}${E(tr('ecStreetView'))}</h3><div class="ec-sv-chips" role="group" aria-label="${E(tr('ecStreetView'))}">${chips}</div>${view}</section>`;
  }
  function showStreetView(index){
    const l=byLeg(st.sel),p=l?.streetview?.[index];
    if(!p||current!==st)return;
    const href=streetViewPanoUrl(p);
    if(!GMAPS_EMBED_KEY){window.open(href,'_blank','noopener');return}
    const view=$('.ec-sv-view');
    if(!view)return;
    let frame=view.querySelector('iframe');
    if(!frame){
      frame=document.createElement('iframe');
      frame.loading='lazy';
      frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.allowFullscreen=true;
      frame.setAttribute('allowfullscreen','');
      $('.ec-sv-frame').append(frame);
    }
    frame.title=tx(p.label);
    frame.src=streetViewEmbedUrl(p);
    const open=view.querySelector('.ec-sv-open');
    open.href=href;
    open.textContent=tr('ecStreetViewOpen');
    view.hidden=false;
    root.querySelectorAll('.ec-sv-chip').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.sv===index)));
  }
  function fit(){if(!st.map||current!==st)return;const pts=st.sel?byLeg(st.sel).path:dayLegs().flatMap(l=>l.path);try{st.map.invalidateSize({animate:false});st.map.fitBounds(window.L.latLngBounds(pts),{padding:[28,28],animate:!RM})}catch{}}
  let geo=null;const NS='';
  function sampleLabel(n){const v=Math.round(n*10)/10;return Number.isInteger(v)?String(v):v.toFixed(1)}
  function altLabel(v,step){
    const d=Math.abs(step-Math.round(step))<1e-8?0:Math.abs(step*10-Math.round(step*10))<1e-6?1:2;
    if(!d)return String(Math.round(v));
    return (Math.round(v*10**d)/10**d).toFixed(d).replace(/0+$/,'').replace(/\.$/,'');
  }
  function relief(profile){
    if(!Array.isArray(profile)||profile.length<2)return null;
    let gain=0,loss=0,min=Infinity,max=-Infinity;
    for(let i=0;i<profile.length;i++){
      const e=profile[i][1];
      if(typeof e!=='number'||!Number.isFinite(e))return null;
      if(e<min)min=e;if(e>max)max=e;
      if(!i)continue;
      const dlt=e-profile[i-1][1];
      if(dlt>0)gain+=dlt;else loss-=dlt;
    }
    return {start:profile[0][1],end:profile.at(-1)[1],gain,loss,min,max};
  }
  function axisStep(span){
    const pow=10**Math.floor(Math.log10(Math.max(span,1e-6)/4));
    let best=span/4,score=1e9;
    for(const p of [pow/10,pow,pow*10])for(const b of [1,2,2.5,5,10]){
      const step=b*p;if(!(step>0)||step>=span)continue;
      const n=span/step;if(n<3||n>6)continue;
      const s=Math.abs(n-4)+(b===2.5?1.1:0);
      if(s<score){score=s;best=step}
    }
    return best;
  }
  function axisTicks(lo,hi,step){
    const ticks=[];let t=Math.round(Math.ceil((lo+step*1e-6)/step)*step*1e6)/1e6;
    for(let n=0;n<8&&t<hi-step*1e-4;n++,t=Math.round((t+step)*1e6)/1e6)ticks.push(t);
    return ticks;
  }
  function legDomain(minE,maxE){
    const span=maxE-minE,pad=span>0?span*.08:.5;
    let lo=minE-pad,hi=maxE+pad;
    if(minE>0&&lo<=0)lo=minE-Math.min(pad,minE*.5);
    if(!(lo<minE))lo=minE-(span>0?span*.04:.4);
    return {lo,hi};
  }
  function kmTicks(km){
    const step=km<=8?2:5,end=Math.round(km*10)/10,ticks=[0];
    for(let x=step;x<end-step*.55;x+=step)ticks.push(Math.round(x*10)/10);
    if(ticks.at(-1)!==end)ticks.push(end);
    return ticks;
  }
  function drawProfile(){
    const picked=st.sel?byLeg(st.sel):null,stats=picked?relief(picked.profile):null;
    if(stats)drawLeg(picked,stats);else drawFull();
    $('.ec-prof-full').setAttribute('aria-pressed',stats?'false':'true');
  }
  function drawFull(){
    const ls=dayLegs(),W=1000,H=260,m={l:46,r:14,t:16,b:30};
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    let off=0;const pts=[],bands=[];for(const l of ls){bands.push({leg:l.leg,x0:off,x1:off+l.km});for(const [d,e,lat,lon] of l.profile)pts.push({x:off+d,e,lat,lon,leg:l.leg});off+=l.km}
    const total=off,top=Math.max(...pts.map(p=>p.e)),emax=top>300?Math.ceil(top/100)*100+100:Math.max(40,Math.ceil(top/20)*20+20);
    const sx=x=>m.l+(x/total)*(W-m.l-m.r),sy=e=>H-m.b-(e/emax)*(H-m.t-m.b);geo={pts,total,sx,sy,W,H,m,leg:false};
    const step=emax>300?200:emax>100?50:10;let h='';
    for(let e=0;e<=emax;e+=step)h+=`<line x1="${m.l}" x2="${W-m.r}" y1="${sy(e)}" y2="${sy(e)}" stroke="#e9e0e3"/><text x="${m.l-6}" y="${sy(e)+4}" text-anchor="end" font-size="11" fill="#776a71">${e}m</text>`;
    for(const b of bands){const s=st.sel===b.leg;h+=`<rect x="${sx(b.x0)}" y="${m.t}" width="${sx(b.x1)-sx(b.x0)}" height="${H-m.t-m.b}" fill="${col(b.leg)}" opacity="${s?.16:st.sel?0:.04}"/><text x="${(sx(b.x0)+sx(b.x1))/2}" y="${H-10}" text-anchor="middle" font-size="12" font-weight="700" fill="${col(b.leg)}" opacity="${st.sel&&!s?.45:1}">${b.leg}</text><line x1="${sx(b.x0)}" x2="${sx(b.x0)}" y1="${m.t}" y2="${H-m.b}" stroke="#d9cdd1" stroke-dasharray="3 4"/>`}
    for(const b of bands){const seg=pts.filter(p=>p.leg===b.leg),s=st.sel===b.leg;const d=seg.map((p,i)=>`${i?'L':'M'}${sx(p.x).toFixed(1)},${sy(p.e).toFixed(1)}`).join('');
      h+=`<path d="${d}L${sx(seg.at(-1).x)},${sy(0)}L${sx(seg[0].x)},${sy(0)}Z" fill="${col(b.leg)}" opacity="${s?.38:st.sel?.1:.22}"/><path d="${d}" fill="none" stroke="${col(b.leg)}" stroke-width="${s?3.5:2.2}" opacity="${st.sel&&!s?.5:1}"/>`}
    if(data.id==='hak'&&top>800){const p=pts.find(q=>q.e===top),right=sx(p.x)>W*.6;h+=`<circle cx="${sx(p.x)}" cy="${sy(p.e)}" r="4.5" fill="#d4ad78" stroke="#59162c" stroke-width="2"/><text x="${sx(p.x)+(right?-10:10)}" y="${sy(p.e)+4}" text-anchor="${right?'end':'start'}" font-size="12.5" font-weight="700" fill="#59162c">${E(tr('ecTop',{e:Math.round(top)}))}</text>`}
    h+=`<text x="${W-m.r-4}" y="${m.t+11}" text-anchor="end" font-size="10" font-weight="600" letter-spacing="1.4" fill="#776a71" opacity="0.42" pointer-events="none">EKIDEN ATLAS</text>`;
    h+=`<line class="ec-cur" x1="0" x2="0" y1="${m.t}" y2="${H-m.b}" stroke="#59162c" stroke-width="1.5" visibility="hidden"/><circle class="ec-dot" r="5" fill="#d4ad78" stroke="#59162c" stroke-width="2.5" visibility="hidden"/>`;
    svg.innerHTML=h;svg.dataset.profile='full';delete svg.dataset.lo;delete svg.dataset.hi;
    $('.ec-profile').classList.remove('is-leg');
    const box=$('.ec-prof-stats');box.hidden=true;box.innerHTML='';
    const gradBox=$('.ec-grad');if(gradBox){gradBox.hidden=true;gradBox.innerHTML='';}
    $('.ec-prof-title').textContent=tr('ecProfile')+(hasDays?`（${st.day===1?tr('ecDay1'):tr('ecDay2')}）`:'');
    $('.ec-prof-sub').textContent=`${ls[0].from}→${ls.at(-1).to} · ${total.toFixed(1)}km`;
    svg.setAttribute('aria-label',$('.ec-prof-title').textContent);
  }
  function elevAt(pts,km){
    if(!pts.length)return 0;
    if(km<=pts[0].x)return pts[0].e;
    if(km>=pts.at(-1).x)return pts.at(-1).e;
    let lo=0,hi=pts.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;pts[mid].x<km?lo=mid:hi=mid}
    const a=pts[lo],b=pts[hi],f=b.x>a.x?(km-a.x)/(b.x-a.x):0;
    return a.e+(b.e-a.e)*f;
  }
  function shortStation(name){
    const s=textLang==='zh'?(STATION_ZH[name]??name):name;
    return s.length>15?s.slice(0,14)+'…':s;
  }
  function drawLeg(l,stats){
    const W=1120,H=470,m={l:68,r:48,t:150,b:56};
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const minAxis=stats.min>=0&&stats.min<=Math.max(12,(stats.max-stats.min)*0.35)?0:Math.floor(stats.min-Math.max(0.5,(stats.max-stats.min)*0.1));
    const span=Math.max(stats.max-minAxis,2);
    const hi=stats.max+span*0.14;
    const lo=minAxis;
    const step=axisStep(hi-lo),ticks=[lo,...axisTicks(lo,hi,step)];
    const total=l.km;
    const pts=l.profile.map(([d,e,lat,lon])=>({x:d,e,lat,lon,leg:l.leg}));
    const sx=x=>m.l+(x/total)*(W-m.l-m.r),sy=e=>m.t+(hi-e)/(hi-lo)*(H-m.t-m.b);
    geo={pts,total,sx,sy,W,H,m,leg:true};
    const sc=SKETCH_COLORS[(l.leg-1)%SKETCH_COLORS.length],c=sc.stroke,wCol=sc.wash;
    const xs=kmTicks(total),uid=`${data.id}-${l.leg}`;
    const gradId=`ec-wash-${uid}`,inkId=`ec-ink-${uid}`,wcId=`ec-wc-${uid}`,areaClipId=`ec-area-${uid}`;
    const d=pts.map((p,i)=>`${i?'L':'M'}${sx(p.x).toFixed(1)},${sy(p.e).toFixed(1)}`).join('');
    const peakPt=pts.reduce((best,p)=>p.e>best.e?p:best,pts[0]);
    const startPt=pts[0],endPt=pts.at(-1);
    const areaD=`${d}L${sx(endPt.x).toFixed(1)},${(H-m.b).toFixed(1)}L${sx(startPt.x).toFixed(1)},${(H-m.b).toFixed(1)}Z`;

    let h=`<defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${wCol}" stop-opacity=".36"/>
        <stop offset="52%" stop-color="${wCol}" stop-opacity=".18"/>
        <stop offset="100%" stop-color="${wCol}" stop-opacity=".04"/>
      </linearGradient>
      <filter id="${inkId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        <feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="${l.leg*7+3}" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.45" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="${wcId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="3" seed="${l.leg*13+5}" result="wcNoise"/>
        <feDisplacementMap in="SourceGraphic" in2="wcNoise" scale="4.2" xChannelSelector="R" yChannelSelector="G" result="wcDisp"/>
        <feGaussianBlur in="wcDisp" stdDeviation="0.55"/>
      </filter>
      <clipPath id="${areaClipId}"><path d="${areaD}"/></clipPath>
    </defs>`;

    // Soft hand-sketched paper gridlines
    for(const e of ticks){
      const y=sy(e);
      if(e===lo){
        h+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#7a6860" stroke-width="1.5" filter="url(#${inkId})"/>`;
      }else{
        h+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e3d8cb" stroke-width="1" stroke-dasharray="3 3"/>`;
      }
      h+=`<text x="${m.l-10}" y="${(y+4.5).toFixed(1)}" text-anchor="end" font-size="13.5" font-weight="600" fill="#544448">${altLabel(e,step)}m</text>`;
    }
    for(const x of xs){
      const gx=sx(x);
      if(x>0&&x<total)h+=`<line x1="${gx.toFixed(1)}" x2="${gx.toFixed(1)}" y1="${m.t-14}" y2="${H-m.b}" stroke="#e7ddd0" stroke-width="1" stroke-dasharray="3 4"/>`;
    }
    // Hand-inked Y axis
    h+=`<line x1="${m.l}" x2="${m.l}" y1="${m.t-18}" y2="${H-m.b}" stroke="#7a6860" stroke-width="1.5" filter="url(#${inkId})"/>`;

    // Layered watercolor pigment wash + wet-edge bloom clipped cleanly inside the terrain
    h+=`<g clip-path="url(#${areaClipId})">
      <rect x="${m.l}" y="${m.t-20}" width="${W-m.l-m.r}" height="${H-m.b-m.t+22}" fill="url(#${gradId})"/>
      <path d="${d}" fill="none" stroke="${wCol}" stroke-width="10" opacity=".20" filter="url(#${wcId})"/>
      <path d="${d}" fill="none" stroke="${c}" stroke-width="4.5" opacity=".16" filter="url(#${wcId})" transform="translate(0,3)"/>
    </g>`;
    // Hand-drawn watercolor brush stroke + fine sepia fountain-pen contour line
    h+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round" opacity=".88" filter="url(#${inkId})"/>`;
    h+=`<path d="${d}" fill="none" stroke="#4d373b" stroke-width="0.95" stroke-linejoin="round" stroke-linecap="round" opacity=".46" filter="url(#${inkId})" transform="translate(0,0.7)"/>`;

    // X-axis distance ticks
    xs.forEach((x,i)=>{
      h+=`<text x="${sx(x).toFixed(1)}" y="${H-22}" text-anchor="${i===0?'start':i===xs.length-1?'end':'middle'}" font-size="13.5" font-weight="600" fill="#544448">${sampleLabel(x)}${i===xs.length-1?'km':''}</text>`;
    });

    // Start point (hand-drawn pennant flag only on Leg 1)
    const isFirstLeg=l.leg===1,isLastLeg=l.leg===data.legs.length;
    const stX=sx(startPt.x),stY=sy(startPt.e);
    const stFlagTop=Math.max(m.t+22,Math.min(H-m.b-95,stY-78));
    h+=`<circle cx="${stX.toFixed(1)}" cy="${stY.toFixed(1)}" r="4.6" fill="${c}" stroke="#faf6f0" stroke-width="1.8"/>`;
    if(isFirstLeg){
      h+=`<line x1="${stX.toFixed(1)}" y1="${(stY-5).toFixed(1)}" x2="${(stX+18).toFixed(1)}" y2="${(stFlagTop+4).toFixed(1)}" stroke="#5e4b45" stroke-width="1.5"/>`;
      h+=`<g transform="translate(${(stX+12).toFixed(1)},${(stFlagTop-18).toFixed(1)})">
        <line x1="6" y1="22" x2="1" y2="2" stroke="#59162c" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M1,2 L24,6 L4,16 Z" fill="#8b4d5a" fill-opacity=".82" stroke="#59162c" stroke-width="1.3" stroke-linejoin="round"/>
      </g>`;
    }
    const startWord=textLang==='ja'?'スタート':textLang==='zh'?'起点':'起點';
    const stTextX=isFirstLeg?stX+42:stX+12;
    h+=`<g transform="translate(${stTextX.toFixed(1)},${(stFlagTop-6).toFixed(1)})">
      <text x="0" y="0" font-size="14" font-weight="750" fill="#59162c">${E(startWord)}</text>
      <text x="0" y="16" font-size="11.5" font-weight="600" fill="#3e2d32">${E(shortStation(l.from))}</text>
      <text x="0" y="32" font-size="12.5" font-weight="700" fill="#4f3d42">${sampleLabel(stats.start)}m</text>
    </g>`;

    // Finish point (hand-drawn checkered flag only on the final leg)
    const enX=sx(endPt.x),enY=sy(endPt.e);
    const enFlagTop=Math.max(m.t+24,Math.min(H-m.b-72,enY-54));
    h+=`<circle cx="${enX.toFixed(1)}" cy="${enY.toFixed(1)}" r="4.6" fill="${c}" stroke="#faf6f0" stroke-width="1.8"/>`;
    if(isLastLeg){
      h+=`<g transform="translate(${(enX+3).toFixed(1)},${(enFlagTop+2).toFixed(1)})">
        <line x1="0" y1="44" x2="8" y2="6" stroke="#59162c" stroke-width="1.8" stroke-linecap="round"/>
        <g transform="translate(8,4) rotate(12)">
          <rect x="0" y="0" width="24" height="15" rx="1.5" fill="#faf6f0" stroke="#59162c" stroke-width="1.2"/>
          <rect x="0" y="0" width="6" height="5" fill="#4e3d3a"/><rect x="12" y="0" width="6" height="5" fill="#4e3d3a"/>
          <rect x="6" y="5" width="6" height="5" fill="#4e3d3a"/><rect x="18" y="5" width="6" height="5" fill="#4e3d3a"/>
          <rect x="0" y="10" width="6" height="5" fill="#4e3d3a"/><rect x="12" y="10" width="6" height="5" fill="#4e3d3a"/>
        </g>
      </g>`;
    }
    const endWord=textLang==='ja'?'フィニッシュ':textLang==='zh'?'终点':'終點';
    h+=`<g transform="translate(${(enX-8).toFixed(1)},${(enFlagTop-16).toFixed(1)})" text-anchor="end">
      <text x="0" y="0" font-size="14" font-weight="750" fill="#59162c">${E(endWord)}</text>
      <text x="0" y="16" font-size="11.5" font-weight="600" fill="#3e2d32">${E(shortStation(l.to))}</text>
      <text x="0" y="32" font-size="12.5" font-weight="700" fill="#4f3d42">${sampleLabel(stats.end)}m</text>
    </g>`;

    // Peak callout ("最高点 8.4m"; Hakone 5/6 also notes official Route 1 874m sign)
    const px=sx(peakPt.x),py=sy(peakPt.e);
    const isHakonePeak=data.id==='hak'&&peakPt.e>800;
    const peakLabel=isHakonePeak
      ?(textLang==='ja'?`最高地点 874m（推定 ${sampleLabel(peakPt.e)}m）`:textLang==='zh'?`最高点 874m（采样 ${sampleLabel(peakPt.e)}m）`:`最高點 874m（採樣 ${sampleLabel(peakPt.e)}m）`)
      :(textLang==='ja'?`最高点 ${sampleLabel(peakPt.e)}m`:textLang==='zh'?`最高点 ${sampleLabel(peakPt.e)}m`:`最高點 ${sampleLabel(peakPt.e)}m`);
    const nearStart=px<m.l+140,nearEnd=px>W-m.r-140;
    let peakTextY=Math.max(24,py-26);
    if(nearStart&&peakTextY>stFlagTop-32)peakTextY=Math.max(24,stFlagTop-34);
    if(nearEnd&&peakTextY>enFlagTop-36)peakTextY=Math.max(24,enFlagTop-38);
    const peakAnchor=nearStart?'start':nearEnd?'end':'middle';
    const peakLineEndY=nearStart&&py>stFlagTop-20?stFlagTop-22:nearEnd&&py>enFlagTop-20?enFlagTop-26:py-5;
    if(peakLineEndY>peakTextY+8){
      h+=`<line x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${(peakTextY+6).toFixed(1)}" y2="${peakLineEndY.toFixed(1)}" stroke="#5c4b4f" stroke-width="1.2"/>`;
    }
    h+=`<text x="${px.toFixed(1)}" y="${peakTextY.toFixed(1)}" text-anchor="${peakAnchor}" font-size="14" font-weight="700" fill="#3a252c">${E(peakLabel)}</text>`;

    // Obstacle boxes for 2D collision avoidance
    const startBox={x1:stX,y1:stFlagTop-24,x2:stTextX+170,y2:stFlagTop+40};
    const endBox={x1:enX-210,y1:enFlagTop-34,x2:enX+(isLastLeg?36:8),y2:enFlagTop+44};
    const peakW=Math.max(128,peakLabel.length*13.5);
    const peakBox={
      x1:peakAnchor==='start'?px-4:peakAnchor==='end'?px-peakW:px-peakW/2,
      y1:peakTextY-18,
      x2:peakAnchor==='start'?px+peakW:peakAnchor==='end'?px+4:px+peakW/2,
      y2:peakTextY+12
    };
    const overlaps=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.y1<b.y2&&a.y2>b.y1;
    const windowMaxE=(centerX,halfW)=>{
      let maxE=-Infinity;
      for(const p of pts){
        const x=sx(p.x);
        if(x>=centerX-halfW&&x<=centerX+halfW&&p.e>maxE)maxE=p.e;
      }
      return maxE>-Infinity?maxE:elevAt(pts,total*0.5);
    };

    // Curated Landmarks (hand-drawn watercolor vignettes + trilingual captions)
    const landmarks=EKIDEN_LANDMARKS[data.id]?.[l.leg]||[];
    const imgW=152,imgH=110;
    const placed=[];
    for(const lm of landmarks){
      const rawX=sx(Math.min(total*0.92,Math.max(total*0.08,lm.km)));
      let cx=Math.min(W-m.r-92,Math.max(m.l+112,rawX));
      const labelMain=tx(lm.label);
      const labelSub=lm.sub?tx(lm.sub):'';

      if(lm.art){
        const imgHref=landmarkAssetUrl(lm.art,base);
        const blockH=imgH+(labelSub?38:22);
        const calcTopY=x=>{
          const wCurveY=sy(windowMaxE(x,imgW*0.5+10));
          return Math.max(8,Math.min(wCurveY-blockH-14,m.t-34));
        };
        let topY=calcTopY(cx);
        const boxFor=(x,y)=>({x1:x-imgW*0.48,y1:y-4,x2:x+imgW*0.48,y2:y+blockH+4});
        if(overlaps(boxFor(cx,topY),startBox)){
          cx=Math.max(cx,startBox.x2+imgW*0.5+12);
          topY=calcTopY(cx);
        }
        if(overlaps(boxFor(cx,topY),endBox)){
          cx=Math.min(cx,endBox.x1-imgW*0.5-12);
          topY=calcTopY(cx);
        }
        if(overlaps(boxFor(cx,topY),peakBox)){
          cx=cx>=px?Math.min(W-m.r-92,peakBox.x2+imgW*0.48+10):Math.max(m.l+112,peakBox.x1-imgW*0.48-10);
          topY=calcTopY(cx);
        }
        // Prevent horizontal collisions between neighboring vignettes
        for(const prev of placed){
          if(Math.abs(cx-prev.cx)<174){
            const tryRight=prev.cx+178;
            if(tryRight<=endBox.x1-imgW*0.5-8||!overlaps(boxFor(tryRight,calcTopY(tryRight)),endBox)){
              cx=Math.min(W-m.r-92,tryRight);
            }else{
              cx=Math.max(m.l+112,prev.cx-178);
            }
            topY=calcTopY(cx);
          }
        }
        placed.push({cx,topY});
        if(lm.pointAtPeak&&Math.abs(cx-px)>40){
          const ax1=cx-imgW*0.46,ay1=topY+imgH*0.58;
          const ax2=px+9,ay2=py+8;
          const midX=(ax1+ax2)/2,midY=Math.min(ay1,ay2)-12;
          h+=`<path d="M${ax1.toFixed(1)},${ay1.toFixed(1)} Q${midX.toFixed(1)},${midY.toFixed(1)} ${ax2.toFixed(1)},${ay2.toFixed(1)}" fill="none" stroke="#5a494d" stroke-width="1.3"/>`;
          h+=`<path d="M${(ax2+5).toFixed(1)},${(ay2-4).toFixed(1)} L${ax2.toFixed(1)},${ay2.toFixed(1)} L${(ax2+6).toFixed(1)},${(ay2+3).toFixed(1)}" fill="none" stroke="#5a494d" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        h+=`<g class="ec-landmark">
          <image href="${E(imgHref)}" x="${(cx-imgW/2).toFixed(1)}" y="${topY.toFixed(1)}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid meet"/>
          <text x="${cx.toFixed(1)}" y="${(topY+imgH+16).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#2e1f24">${E(labelMain)}</text>
          ${labelSub?`<text x="${cx.toFixed(1)}" y="${(topY+imgH+33).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#503f44">${E(labelSub)}</text>`:''}
        </g>`;
      }else{
        // Minimal washi-ink landmark pin for legs awaiting bespoke watercolor art
        const curveY=sy(windowMaxE(cx,40));
        let pinY=Math.max(46,Math.min(curveY-30,H-m.b-60));
        const pinBox=x=>({x1:x-72,y1:pinY-18,x2:x+72,y2:pinY+12});
        if(overlaps(pinBox(cx),startBox))cx=Math.max(cx,startBox.x2+76);
        if(overlaps(pinBox(cx),endBox))cx=Math.min(cx,endBox.x1-76);
        for(const prev of placed){
          if(Math.abs(cx-prev.cx)<152)cx=Math.min(W-m.r-92,prev.cx+156);
        }
        placed.push({cx,topY:pinY});
        h+=`<g class="ec-landmark ec-landmark--pin">
          <line x1="${rawX.toFixed(1)}" y1="${(sy(elevAt(pts,lm.km))-4).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(pinY+8).toFixed(1)}" stroke="#8d7870" stroke-width="1.2" stroke-dasharray="3 3"/>
          <circle cx="${rawX.toFixed(1)}" cy="${sy(elevAt(pts,lm.km)).toFixed(1)}" r="3.8" fill="#d4ad78" stroke="#59162c" stroke-width="1.5"/>
          <rect x="${(cx-68).toFixed(1)}" y="${(pinY-15).toFixed(1)}" width="136" height="24" rx="12" fill="#f7f0e6" stroke="#cbbba8" stroke-width="1.1"/>
          <text x="${cx.toFixed(1)}" y="${(pinY+1).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="650" fill="#3a252c">${E(labelMain)}</text>
        </g>`;
      }
    }

    h+=`<text x="${W-m.r-4}" y="${H-8}" text-anchor="end" font-size="10" font-weight="600" letter-spacing="1.4" fill="#776a71" opacity="0.42" pointer-events="none">EKIDEN ATLAS</text>`;
    // Interactive hover cursor & dot (synced with Leaflet map)
    h+=`<line class="ec-cur" x1="0" x2="0" y1="${m.t-18}" y2="${H-m.b}" stroke="#59162c" stroke-width="1.5" visibility="hidden"/><circle class="ec-dot" r="5.5" fill="#d4ad78" stroke="#59162c" stroke-width="2.5" visibility="hidden"/>`;
    svg.innerHTML=h;svg.dataset.profile='leg';svg.dataset.lo=String(lo);svg.dataset.hi=String(hi);
    $('.ec-profile').classList.add('is-leg');

    const raceTitle=tx(data.name);
    const legTitle=tr('ecLeg',{leg:l.leg});
    $('.ec-prof-title').textContent=`${tr('ecProfile')} · ${legTitle}`;
    const fromLabel=textLang==='zh'?(STATION_ZH[l.from]??l.from):l.from;
    const toLabel=textLang==='zh'?(STATION_ZH[l.to]??l.to):l.to;
    $('.ec-prof-sub').textContent=`${fromLabel} → ${toLabel} · ${sampleLabel(l.km)} km`;
    svg.setAttribute('aria-label',`${raceTitle} ${legTitle} ${fromLabel}→${toLabel}`);

    const upLabel=textLang==='ja'?'上り':textLang==='zh'?'爬升':'爬升';
    const downLabel=textLang==='ja'?'下り':textLang==='zh'?'下降':'下降';
    const box=$('.ec-prof-stats');
    box.hidden=false;
    box.innerHTML=`<div class="ec-prof-card">
      <div class="ec-prof-card-mid">${E(upLabel)} ${Math.round(stats.gain)}m / ${E(downLabel)} ${Math.round(stats.loss)}m</div>
      <div class="ec-prof-card-bot"><span>${E(startWord)}: ${E(sampleLabel(stats.start))} m</span><span class="ec-prof-sep" aria-hidden="true">|</span><span>${E(endWord)}: ${E(sampleLabel(stats.end))} m</span></div>
    </div>`;
    renderGradientStrip(l);
  }
  function gradeBand(g){
    if(g>=4)return 'up-steep';
    if(g>=1.5)return 'up';
    if(g<=-4)return 'down-steep';
    if(g<=-1.5)return 'down';
    return 'flat';
  }
  function formatGrade(g){
    if(g==null||!Number.isFinite(g))return '';
    const v=Math.abs(g)<0.05?0:g;
    return `${v>0?'+':''}${v.toFixed(1)}%`;
  }
  function renderGradientStrip(l){
    const gradBox=$('.ec-grad');
    if(!gradBox)return;
    const {segments,steepestUp,steepestDown}=computeKmGradients(l.profile,l.km);
    if(!segments.length){gradBox.hidden=true;gradBox.innerHTML='';return;}
    const badges=[];
    if(steepestUp&&steepestUp.grade>=0.5){
      badges.push(`<span class="ec-grad-badge is-up">${E(tr('ecSteepestUp',{grade:formatGrade(steepestUp.grade),range:`${sampleLabel(steepestUp.from)}–${sampleLabel(steepestUp.to)}km`}))}</span>`);
    }
    if(steepestDown&&steepestDown.grade<=-0.5){
      badges.push(`<span class="ec-grad-badge is-down">${E(tr('ecSteepestDown',{grade:formatGrade(steepestDown.grade),range:`${sampleLabel(steepestDown.from)}–${sampleLabel(steepestDown.to)}km`}))}</span>`);
    }
    const cells=segments.map(seg=>{
      const band=gradeBand(seg.grade);
      const kmLabel=`${sampleLabel(seg.from)}–${sampleLabel(seg.to)}`;
      const gradeStr=formatGrade(seg.grade);
      const aria=`${kmLabel}km ${gradeStr} (${seg.deltaM>0?'+':''}${seg.deltaM}m)`;
      return `<button type="button" class="ec-grad-cell is-${band}" data-km-mid="${seg.mid}" aria-label="${E(aria)}" title="${E(aria)}"><span class="ec-grad-km">${E(sampleLabel(seg.to))}</span><span class="ec-grad-val">${E(gradeStr)}</span></button>`;
    }).join('');
    gradBox.hidden=false;
    gradBox.innerHTML=`<div class="ec-grad-head"><span class="ec-grad-title">${E(tr('ecKmGradient'))}</span><div class="ec-grad-badges">${badges.join('')}</div></div><div class="ec-grad-strip" role="group" aria-label="${E(tr('ecKmGradient'))}">${cells}</div><p class="ec-grad-hint">${E(tr('ecGradientHint'))}</p>`;
  }
  function fitLegLabels(){
    // Leg profiles now use preserveAspectRatio="xMidYMid meet", so labels & illustrations never distort.
  }
  function pointAtKm(x){
    const clamped=Math.min(geo.total,Math.max(0,x));
    let lo=0,hi=geo.pts.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;geo.pts[mid].x<clamped?lo=mid:hi=mid}
    const a=geo.pts[lo],b=geo.pts[hi],f=b.x>a.x?Math.min(1,Math.max(0,(clamped-a.x)/(b.x-a.x))):0;
    return {x:clamped,e:a.e+(b.e-a.e)*f,lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,leg:f>.5?b.leg:a.leg};
  }
  function at(cx){const r=svg.getBoundingClientRect(),vx=(cx-r.left)/r.width*geo.W;const x=(vx-geo.m.l)/(geo.W-geo.m.l-geo.m.r)*geo.total;return {...pointAtKm(x),r}}
  function showPoint(p,r){
    const X=geo.sx(p.x),Y=geo.sy(p.e);
    const c=svg.querySelector('.ec-cur'),d=svg.querySelector('.ec-dot');
    c.setAttribute('x1',X);c.setAttribute('x2',X);c.setAttribute('visibility','visible');
    d.setAttribute('cx',X);d.setAttribute('cy',Y);d.setAttribute('visibility','visible');
    const tip=$('.ec-tip'),scX=r.width/geo.W,scY=r.height/geo.H;
    const g=localGradientAt(geo.pts,p.x);
    const gStr=g!=null?` · ${formatGrade(g)}`:'';
    tip.hidden=false;tip.style.left=X*scX+'px';tip.style.top=Y*scY+'px';
    tip.textContent=`${tr('ecLeg',{leg:p.leg})} · ${p.x.toFixed(1)}km · ${geo.leg?sampleLabel(p.e):Math.round(p.e)}m${gStr}`;
    if(current===st&&st.pin){try{st.pin.setLatLng([p.lat,p.lon]);st.pin.setOpacity(1)}catch{}}
  }
  function hover(cx){const p=at(cx);showPoint(p,p.r)}
  function focusKm(km){if(!geo)return;const r=svg.getBoundingClientRect();showPoint(pointAtKm(km),r)}
  function leave(){svg.querySelector('.ec-cur')?.setAttribute('visibility','hidden');svg.querySelector('.ec-dot')?.setAttribute('visibility','hidden');$('.ec-tip').hidden=true;st.pin?.setOpacity(0)}
  svg.addEventListener('pointermove',e=>hover(e.clientX),sig);
  svg.addEventListener('pointerdown',e=>{hover(e.clientX)},sig);
  svg.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')leave()},sig);
  svg.addEventListener('click',e=>{const p=at(e.clientX);select(st.sel===p.leg?null:p.leg)},sig);
  const gradEl=$('.ec-grad');
  if(gradEl){
    const pickCell=e=>{const btn=e.target.closest('.ec-grad-cell');if(btn)focusKm(+btn.dataset.kmMid)};
    gradEl.addEventListener('pointerover',pickCell,sig);
    gradEl.addEventListener('focusin',pickCell,sig);
    gradEl.addEventListener('click',pickCell,sig);
    gradEl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')leave()},sig);
  }
  $('.ec-panel').addEventListener('click',e=>{
    if(e.target.closest('.ec-close'))select(null);
    const chip=e.target.closest('.ec-sv-chip');
    if(chip&&chip.dataset.sv!=null)showStreetView(+chip.dataset.sv);
  },sig);
  $('.ec-prof-full').addEventListener('click',()=>{if(st.sel)select(null)},sig);
  addEventListener('resize',()=>{st.map?.invalidateSize();fitLegLabels()},sig);
  chips();drawProfile();panel();
  chuoReady.then(()=>{if(current===st)panel();});
  await initMap();
  st.api={select,setDay,hover,leave};return st.api;
}
const FALLBACK={
zh:{ecCrumbIntro:'三大Ekiden赛事介绍',ecTitle:'{race}：全程路线与海拔',ecLead:'共{legs}个区间、全长{km}km。点击地图上的路线或区间按钮，查看距离和当前学校的区间成绩；在海拔图上滑动，地图上的圆点会同步移动。',ecDay1:'往路 第1—5区',ecDay2:'复路 第6—10区',ecDay1Date:'1月2日',ecDay2Date:'1月3日',ecLeg:'第{leg}区',ecTotal:'合计距离',ecLegs:'区间数',ecMaxE:'最高海拔(采样)',ecDist:'距离（官方）',ecGain:'采样累计上升',ecLoss:'采样累计下降',ecRecord:'区间纪录',ecRecordSince:'官方统计范围 {since}',ecWaseda:'早稻田近年成绩',ecYear:'年',ecRunner:'选手',ecTime:'时间',ecPace:'配速',ecRank:'区间名次',ecRankN:'{n}位',ecProfile:'海拔剖面',ecKmGradient:'逐公里坡度',ecSteepestUp:'最陡上坡 {grade}（{range}）',ecSteepestDown:'最陡下坡 {grade}（{range}）',ecGradientHint:'点击或悬停任一公里块，可在上方海拔图与地图同步定位。',ec3dOpen:'实景轨迹模拟',ec3dCamera:'镜头视角',ec3dCamChase:'直升机跟随',ec3dCamPov:'选手视角',ec3dCamOverview:'全景俯瞰',ec3dLayerPhoto:'航拍实景',ec3dLayerTopo:'地形图',ec3dLoading:'正在加载 3D 实景地形…',ec3dLoadFail:'3D 引擎加载失败，请检查网络或使用下方 2D 地图与海拔图。',ec3dHudTime:'模拟用时',ec3dHudDist:'距离',ec3dHudElev:'实时海拔',ec3dHudGrade:'当前坡度',ec3dHudPace:'坡度配速',ec3dPlay:'播放',ec3dPause:'暂停',ec3dProgress:'模拟进度',ec3dSpeed:'倍速',ec3dRefRecord:'基准：区间纪录 {time}',ec3dRefEstimate:'基准：参考配速',ec3dNote:'配速按 Minetti 坡度耗能模型随真实地形自动变速，总时长与基准用时一致；拖动画面可自由旋转缩放。',ecHint:'点击地图上的线段或上方的区间按钮，查看该区间的详细信息。',ecSources:'数据来源与精度',ecMapFail:'地图库（Leaflet）未能加载。请检查网络后刷新；海拔图和区间资料仍可使用。',ecTileFail:'地图底图暂时无法加载。路线仍会显示在空白底图上，海拔图可正常使用。',ecTop:'国道1号最高点 约874m（采样 {e}m）',ecApprox:'路线为近似：线形按道路拟合，长度与官方距离相差超过3%',ecOverview:'全程概览',ecOfficial:'官方网站',ecBack:'返回首页',ecFull:'全程',ecStartE:'起点海拔',ecEndE:'终点海拔',ecClose:'关闭',ecStreetView:'街景',ecStreetViewOpen:'在 Google 地图中打开'},
ja:{ecCrumbIntro:'三大駅伝ガイド',ecTitle:'{race}：コースと高低差',ecLead:'全{legs}区間・{km}km。地図のコースや区間ボタンを押すと距離と選択中の大学の区間成績を表示。高低差グラフをなぞると地図上の点が連動します。',ecDay1:'往路 1〜5区',ecDay2:'復路 6〜10区',ecDay1Date:'1月2日',ecDay2Date:'1月3日',ecLeg:'{leg}区',ecTotal:'合計距離',ecLegs:'区間数',ecMaxE:'最高標高(推定)',ecDist:'距離（公式）',ecGain:'累積上り(推定)',ecLoss:'累積下り(推定)',ecRecord:'区間記録',ecRecordSince:'公式集計 {since}',ecWaseda:'早稲田の近年の成績',ecYear:'年',ecRunner:'選手',ecTime:'記録',ecPace:'ペース',ecRank:'区間順位',ecRankN:'{n}位',ecProfile:'高低差',ecKmGradient:'1kmごとの勾配',ecSteepestUp:'最急上り {grade}（{range}）',ecSteepestDown:'最急下り {grade}（{range}）',ecGradientHint:'各キロ区間をタップ・ホバーすると高低差グラフと地図に連動します。',ec3dOpen:'3Dコース再生',ec3dCamera:'カメラ視点',ec3dCamChase:'ヘリ追尾',ec3dCamPov:'選手目線',ec3dCamOverview:'全体俯瞰',ec3dLayerPhoto:'航空写真',ec3dLayerTopo:'地理院地図',ec3dLoading:'3D地形データを読み込み中…',ec3dLoadFail:'3Dエンジンを読み込めませんでした。2D地図と高低差グラフをご利用ください。',ec3dHudTime:'経過時間',ec3dHudDist:'距離',ec3dHudElev:'標高',ec3dHudGrade:'勾配',ec3dHudPace:'推定ペース',ec3dPlay:'再生',ec3dPause:'一時停止',ec3dProgress:'再生位置',ec3dSpeed:'再生速度',ec3dRefRecord:'基準：区間記録 {time}',ec3dRefEstimate:'基準：参考ペース',ec3dNote:'ペースは勾配に応じたエネルギー消費モデル（Minetti式）で自動加減速し、合計タイムは基準記録に一致します。ドラッグで自由に回転できます。',ecHint:'地図のコースか区間ボタンを押すと詳細を表示します。',ecSources:'データの出典と精度',ecMapFail:'地図ライブラリ（Leaflet）を読み込めませんでした。高低差と区間情報は引き続き利用できます。',ecTileFail:'地図タイルを読み込めません。コースは白地図上に表示され、高低差グラフは利用できます。',ecTop:'国道1号最高地点 約874m（推定 {e}m）',ecApprox:'ルートは近似：道路に沿った線形で、公式距離との差が3%を超えます',ecOverview:'全体',ecOfficial:'公式サイト',ecBack:'トップへ',ecFull:'全区間',ecStartE:'始点標高',ecEndE:'終点標高',ecClose:'閉じる',ecStreetView:'ストリートビュー',ecStreetViewOpen:'Google マップで開く'},
'zh-Hant':{ecCrumbIntro:'三大Ekiden賽事介紹',ecTitle:'{race}：全程路線與海拔',ecLead:'共{legs}個區間、全長{km}km。點擊地圖上的路線或區間按鈕，查看距離和目前所選學校的區間成績；在海拔圖上滑動，地圖上的圓點會同步移動。',ecDay1:'往路 第1—5區',ecDay2:'復路 第6—10區',ecDay1Date:'1月2日',ecDay2Date:'1月3日',ecLeg:'第{leg}區',ecTotal:'合計距離',ecLegs:'區間數',ecMaxE:'最高海拔(採樣)',ecDist:'距離（官方）',ecGain:'採樣累計上升',ecLoss:'採樣累計下降',ecRecord:'區間紀錄',ecRecordSince:'官方統計範圍 {since}',ecWaseda:'早稻田近年成績',ecYear:'年',ecRunner:'選手',ecTime:'時間',ecPace:'配速',ecRank:'區間名次',ecRankN:'{n}位',ecProfile:'海拔剖面',ecKmGradient:'逐公里坡度',ecSteepestUp:'最陡上坡 {grade}（{range}）',ecSteepestDown:'最陡下坡 {grade}（{range}）',ecGradientHint:'點擊或懸停任一公里區塊，可在上方海拔圖與地圖同步定位。',ec3dOpen:'實景軌跡模擬',ec3dCamera:'鏡頭視角',ec3dCamChase:'直升機跟隨',ec3dCamPov:'選手視角',ec3dCamOverview:'全景俯瞰',ec3dLayerPhoto:'航拍實景',ec3dLayerTopo:'地形圖',ec3dLoading:'正在載入 3D 實景地形…',ec3dLoadFail:'3D 引擎載入失敗，請檢查網路或使用下方 2D 地圖與海拔圖。',ec3dHudTime:'模擬用時',ec3dHudDist:'距離',ec3dHudElev:'即時海拔',ec3dHudGrade:'目前坡度',ec3dHudPace:'坡度配速',ec3dPlay:'播放',ec3dPause:'暫停',ec3dProgress:'模擬進度',ec3dSpeed:'倍速',ec3dRefRecord:'基準：區間紀錄 {time}',ec3dRefEstimate:'基準：參考配速',ec3dNote:'配速依 Minetti 坡度耗能模型隨真實地形自動變速，總時長與基準用時一致；拖曳畫面可自由旋轉縮放。',ecHint:'點擊地圖上的線段或上方的區間按鈕，查看該區間的詳細資訊。',ecSources:'資料來源與精度',ecMapFail:'地圖庫（Leaflet）未能載入。請檢查網路後重新整理；海拔圖和區間資料仍可使用。',ecTileFail:'地圖底圖暫時無法載入。路線仍會顯示在空白底圖上，海拔圖可正常使用。',ecTop:'國道1號最高點 約874m（採樣 {e}m）',ecApprox:'路線為近似：線形按道路擬合，長度與官方距離相差超過3%',ecOverview:'全程概覽',ecOfficial:'官方網站',ecBack:'返回首頁',ecFull:'全程',ecStartE:'起點海拔',ecEndE:'終點海拔',ecClose:'關閉',ecStreetView:'街景',ecStreetViewOpen:'在 Google 地圖中開啟'}
};
