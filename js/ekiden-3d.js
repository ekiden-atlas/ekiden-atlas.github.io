// Lazy-loaded WebGL 3D terrain trajectory simulator for EKIDEN ATLAS.
// Uses MapLibre GL JS + real 3D Terrarium DEM + GSI Japan aerial/topo imagery
// with Minetti grade-adjusted pace (GAP) physics. Loaded only on user demand.
import {EKIDEN_LANDMARKS} from '../data/ekiden-landmarks.js';
import {parseTime} from './data.js';
import {language} from './i18n.js';
import {
  buildCourse,buildCommentary,directorTarget,advanceShot,profileAt,slopeBands,slopeBand
} from './ekiden-director.js';

import {versionedUrl} from './asset-version.js';

// Static, version-pinned distribution. Keep WebGL off the main startup path.
function engineUrl(ext){
  const path=`js/vendor/maplibre-4.7.1/maplibre-gl.${ext}`;
  return versionedUrl(new URL('../'+path,import.meta.url),path,import.meta.url).href;
}
const ALLOWED_HOSTS=new Set(['ekiden-atlas.org','www.ekiden-atlas.org','ekiden-atlas.github.io','localhost','127.0.0.1','']);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function isAuthorizedHost(){
  if(typeof location==='undefined')return true;
  const h=(location.hostname||'').toLowerCase();
  return ALLOWED_HOSTS.has(h)||h.endsWith('.ekiden-atlas.org')||h.endsWith('.pages.dev');
}

// Minetti et al. (2002) energy cost of running on slope g (rise/run), normalized to flat C(0)=3.6.
export function gradePaceFactor(gradePct){
  const g=Math.max(-0.18,Math.min(0.18,(Number(gradePct)||0)/100));
  const c=155.4*g**5-30.4*g**4-43.3*g**3+46.3*g**2+19.5*g+3.6;
  const raw=Math.max(0.72,Math.min(2.4,c/3.6));
  // Blend slightly toward 1.0 to keep steep downhill speeds realistic for road ekiden.
  return 0.7*raw+0.3;
}

function bearingDeg(lat1,lon1,lat2,lon2){
  const toRad=Math.PI/180;
  const p1=lat1*toRad,p2=lat2*toRad,dl=(lon2-lon1)*toRad;
  const y=Math.sin(dl)*Math.cos(p2);
  const x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);
  return ((Math.atan2(y,x)*180/Math.PI)+360)%360;
}

function lerpAngle(a,b,t){
  let diff=((b-a+540)%360)-180;
  return (a+diff*t+360)%360;
}

// Limit yaw in real seconds even when playback is accelerated.
export function followBearing(from,target,dt){
  const delta=Math.abs((target-from+540)%360-180);
  return lerpAngle(from,target,Math.min(1-Math.exp(-dt/1.2),12*Math.min(dt,0.2)/Math.max(delta,0.001)));
}

// On a stalled GPU or a slow tile load, slow the simulation for that frame
// instead of skipping a whole bend when the next frame finally arrives.
export function playbackDelta(previous,now){
  return previous?Math.min(0.1,Math.max(0,(now-previous)/1000)):0;
}

export function advanceTime(elapsed,dt,speed,total){
  return Math.min(total,elapsed+Math.max(0,dt)*speed);
}

export function formatClock(sec){
  const s=Math.max(0,Math.round(sec||0));
  const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;
  return h>0?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${m}:${String(r).padStart(2,'0')}`;
}

export function formatPaceSec(secPerKm){
  if(!Number.isFinite(secPerKm)||secPerKm<=0)return '—';
  const s=Math.round(secPerKm);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}/km`;
}

// Build a grade-adjusted time-distance trajectory whose finish time matches totalSec exactly.
export function buildGapTimeline(profile,totalKm,totalSec){
  if(!Array.isArray(profile)||profile.length<2)return null;
  const targetSec=Number.isFinite(totalSec)&&totalSec>0?totalSec:Math.round((totalKm||10)*180);
  const pts=profile.map(([d,e,lat,lon])=>({d,e,lat,lon}));
  const rawTimes=[0];
  let rawTotal=0;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i];
    const dd=Math.max(1e-4,b.d-a.d);
    const gradePct=((b.e-a.e)/(dd*1000))*100;
    const dt=dd*gradePaceFactor(gradePct);
    rawTotal+=dt;
    rawTimes.push(rawTotal);
  }
  const scale=rawTotal>0?targetSec/rawTotal:1;
  // Smooth bearings with ~200m lookahead so camera turns smoothly through hairpins.
  const bearings=pts.map((p,i)=>{
    let j=i;
    while(j<pts.length-1&&pts[j].d-p.d<0.22)j++;
    if(j===i&&i>0)return bearingDeg(pts[i-1].lat,pts[i-1].lon,p.lat,p.lon);
    return bearingDeg(p.lat,p.lon,pts[j].lat,pts[j].lon);
  });
  const nodes=pts.map((p,i)=>{
    const t=rawTimes[i]*scale;
    // Smooth displayed slope & pace over a ~500m rolling window (±250m) so HUD numbers glide steadily.
    let lo=i,hi=i;
    while(lo>0&&p.d-pts[lo].d<0.25)lo--;
    while(hi<pts.length-1&&pts[hi].d-p.d<0.25)hi++;
    const winD=Math.max(1e-4,pts[hi].d-pts[lo].d);
    const localGrade=((pts[hi].e-pts[lo].e)/(winD*1000))*100;
    const winDt=(rawTimes[hi]-rawTimes[lo])*scale;
    return {
      t,
      d:p.d,
      e:p.e,
      lat:p.lat,
      lon:p.lon,
      grade:Math.round(localGrade*10)/10,
      pace:winDt/winD,
      bearing:bearings[i]
    };
  });
  return {nodes,totalSec:targetSec,totalKm:pts[pts.length-1].d||totalKm};
}

export function sampleTimeline(timeline,elapsedSec){
  const {nodes,totalSec}=timeline;
  const t=Math.max(0,Math.min(totalSec,elapsedSec));
  if(t<=0)return {...nodes[0],t:0,progress:0};
  const last=nodes[nodes.length-1];
  if(t>=totalSec)return {...last,t:totalSec,progress:1};
  let lo=0,hi=nodes.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;nodes[mid].t<t?lo=mid:hi=mid;}
  const a=nodes[lo],b=nodes[hi];
  const f=b.t>a.t?(t-a.t)/(b.t-a.t):0;
  return {
    t,
    d:a.d+(b.d-a.d)*f,
    e:a.e+(b.e-a.e)*f,
    lat:a.lat+(b.lat-a.lat)*f,
    lon:a.lon+(b.lon-a.lon)*f,
    grade:a.grade+(b.grade-a.grade)*f,
    pace:a.pace+(b.pace-a.pace)*f,
    bearing:lerpAngle(a.bearing,b.bearing,f),
    progress:totalSec>0?t/totalSec:0
  };
}

function preconnect(origin){
  if(typeof document==='undefined'||document.querySelector(`link[rel="preconnect"][href="${origin}"]`))return;
  const l=document.createElement('link');l.rel='preconnect';l.href=origin;l.crossOrigin='';document.head.append(l);
}

let maplibrePromise=null;
function loadEngineAsset(ext,attempt=0){
  const script=ext==='js';
  const el=document.createElement(script?'script':'link');
  const url=engineUrl(ext);
  const ready=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('MapLibre timeout')),12000);
    el.onload=()=>{
      clearTimeout(timer);
      if(script&&!window.maplibregl)reject(new Error('MapLibre unavailable'));
      else resolve();
    };
    el.onerror=()=>{clearTimeout(timer);reject(new Error('MapLibre '+ext));};
    if(script)el.src=url;
    else{el.rel='stylesheet';el.href=url;}
    document.head.append(el);
  });
  return ready.catch(error=>{
    el.remove();
    if(attempt){error.name='EngineAssetError';throw error;}
    return loadEngineAsset(ext,1);
  });
}

let cssReady;
function loadMapLibre(){
  if(maplibrePromise)return maplibrePromise;
  preconnect('https://cyberjapandata.gsi.go.jp');
  preconnect('https://s3.amazonaws.com');
  cssReady??=loadEngineAsset('css').catch(error=>{cssReady=null;throw error;});
  maplibrePromise=Promise.all([cssReady,window.maplibregl||loadEngineAsset('js')])
    .then(()=>window.maplibregl)
    .catch(error=>{maplibrePromise=null;throw error;});
  return maplibrePromise;
}

export function prefetchEkiden3D(){
  if(typeof window==='undefined'||!isAuthorizedHost())return;
  loadMapLibre().catch(()=>{});
}

function tx(val,lang){
  if(typeof val==='string'||val==null)return val??'';
  return val[lang]||val.zh||'';
}

function buildStyle(basemap){
  const isPhoto=basemap==='photo';
  return {
    version:8,
    sources:{
      basemapPhoto:{
        type:'raster',
        tiles:['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'],
        tileSize:256,
        minzoom:5,
        maxzoom:16,
        attribution:'国土地理院 (GSI Japan)'
      },
      basemapTopo:{
        type:'raster',
        tiles:['https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png'],
        tileSize:256,
        minzoom:5,
        maxzoom:16,
        attribution:'国土地理院 (GSI Japan)'
      },
      terrainDem:{
        type:'raster-dem',
        tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding:'terrarium',
        tileSize:256,
        maxzoom:13
      }
    },
    layers:[
      {id:'basemap-photo',type:'raster',source:'basemapPhoto',layout:{visibility:isPhoto?'visible':'none'},paint:{'raster-saturation':-0.08,'raster-contrast':0.05}},
      {id:'basemap-topo',type:'raster',source:'basemapTopo',layout:{visibility:isPhoto?'none':'visible'}}
    ],
    terrain:{source:'terrainDem',exaggeration:1.25},
    sky:{
      'sky-color':'#88b5d8',
      'sky-horizon-blend':0.45,
      'horizon-color':'#ece2d4',
      'horizon-fog-blend':0.5,
      'fog-color':'#e8dfd2',
      'fog-ground-blend':0.35
    }
  };
}

let active=null;
export function destroyEkiden3D(){
  if(!active)return;
  const st=active;
  active=null;
  cancelAnimationFrame(st.raf);
  st.abort.abort();
  try{st.map?.remove();}catch{}
  st.host.hidden=true;
  st.host.replaceChildren();
}

export async function mountEkiden3D(host,{raceId,raceName,leg,color='#c95b68',tr,lang,options={},onClose,onFailure}={}){
  destroyEkiden3D();
  const textLang=lang||language();
  if(!isAuthorizedHost()){
    host.hidden=false;
    host.innerHTML=`<div class="ec3d-error">© EKIDEN ATLAS — ekiden-atlas.org</div>`;
    return;
  }
  const abort=new AbortController();
  const sig={signal:abort.signal};
  const recSec=leg.record?parseTime(leg.record[3]):NaN;
  const timeline=buildGapTimeline(leg.profile,leg.km,recSec);
  if(!timeline)throw new Error('Missing leg profile');
  const landmarks=(EKIDEN_LANDMARKS[raceId]?.[leg.leg]||[]).map(lm=>({...lm,label:tx(lm.label,textLang),note:tx(lm.note,textLang)}));
  const course=buildCourse(leg.path,timeline,landmarks);
  const isFinish=leg.leg==={hak:10,zen:8,izu:6}[raceId]||(raceId==='hak'&&leg.leg===5);
  const chapters=buildCommentary(course,landmarks,leg,isFinish,tr);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cameras={stable:'ec3dStable',director:'ec3dDirector',chase:'ec3dCamChase',overview:'ec3dCamOverview'};
  const speeds=[15,40,90,180];
  const overallBearing=bearingDeg(timeline.nodes[0].lat,timeline.nodes[0].lon,timeline.nodes.at(-1).lat,timeline.nodes.at(-1).lon);
  const st={
    host,abort,map:null,raf:0,
    playing:!reduced,speed:15,camera:options.director?'director':'stable',basemap:'photo',
    colors:options.colors??true,comment:options.comment??true,
    elapsed:0,lastTs:0,smoothBearing:overallBearing,
    freeCam:false,pins:[]
  };
  active=st;

  // Build compact live elevation sparkline for instant spatial context in the HUD.
  const elevs=timeline.nodes.map(n=>n.e);
  const minE=Math.min(...elevs),maxE=Math.max(...elevs),spanE=Math.max(maxE-minE,1);
  const spW=240,spH=28;
  const spX=d=>(d/Math.max(timeline.totalKm,0.1))*spW;
  const spY=e=>spH-3-((e-minE)/spanE)*(spH-6);
  const spPath=timeline.nodes.map((n,i)=>`${i?'L':'M'}${spX(n.d).toFixed(1)},${spY(n.e).toFixed(1)}`).join('');
  const spArea=`${spPath}L${spW},${spH}L0,${spH}Z`;

  const bandStops=course.colors.features.map(({properties:{start,end,color}})=>
    `<stop offset="${start/timeline.totalKm}" stop-color="${color}"/><stop offset="${end/timeline.totalKm}" stop-color="${color}"/>`
  ).join('');
  const legLabel=tr('ecLeg',{leg:leg.leg});
  const refLabel=leg.record
    ?tr('ec3dRefRecord',{time:leg.record[3]})
    :tr('ec3dRefEstimate');

  host.hidden=false;
  host.innerHTML=`<div class="ec3d">
    <div class="ec3d-top">
      <div class="ec3d-title-wrap">
        <span class="ec3d-badge">3D</span>
        <strong>${E(raceName)} ${E(legLabel)}</strong>
        <span class="ec3d-route">${E(leg.from)} → ${E(leg.to)} · ${leg.km.toFixed(1)}km</span>
        <span class="ec3d-ref">${E(refLabel)}</span>
      </div>
      <div class="ec3d-top-actions">
        <div class="ec3d-seg" role="group" aria-label="${E(tr('ec3dCamera'))}">
          ${Object.entries(cameras).map(([id,key])=>`
            <button type="button" data-cam="${id}" aria-pressed="${id===st.camera}">${E(tr(key))}</button>`).join('')}
        </div>
        <button type="button" class="ec3d-layer" data-layer="photo" aria-pressed="true">${E(tr('ec3dLayerPhoto'))}</button>
        <button type="button" class="ec3d-close" aria-label="${E(tr('ecClose'))}">${E(tr('ecClose'))}</button>
      </div>
    </div>
    <div class="ec3d-viewport">
      <div class="ec3d-canvas"></div>
      <div class="ec3d-loading">${E(tr('ec3dLoading'))}</div>
      <div class="ec3d-hud" aria-live="off">
        <div class="ec3d-hud-row">
          <div><small>${E(tr('ec3dHudTime'))}</small><strong data-hud="time">0:00</strong></div>
          <div><small>${E(tr('ec3dHudDist'))}</small><strong data-hud="dist">0.0 / ${leg.km.toFixed(1)} km</strong></div>
          <div><small>${E(tr('ec3dHudElev'))}</small><strong data-hud="elev">${Math.round(timeline.nodes[0].e)} m</strong></div>
          <div><small>${E(tr('ec3dHudGrade'))}</small><strong data-hud="grade">0.0%</strong></div>
          <div><small>${E(tr('ec3dHudPace'))}</small><strong data-hud="pace">—</strong></div>
        </div>
        <svg class="ec3d-spark" viewBox="0 0 ${spW} ${spH}" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="ec3d-grades" gradientUnits="userSpaceOnUse" x1="0" x2="${spW}">${bandStops}</linearGradient></defs>
          <path d="${spArea}" fill="${E(color)}" fill-opacity="0.28"/>
          <path class="ec3d-profile-line" d="${spPath}" fill="none" stroke="#ffe0a4" stroke-width="2"/>
          <circle class="ec3d-spark-dot" cx="0" cy="${spY(timeline.nodes[0].e).toFixed(1)}" r="4.6" fill="#ffd166" stroke="#181417" stroke-width="1.2"/>
        </svg>
      </div>
      <div class="ec3d-landmark" hidden></div>
      <div class="ec3d-comment" aria-live="off" ${st.comment?'':'hidden'}>
        <div><span class="ec3d-range"></span><strong></strong></div>
        <p></p>
      </div>
      <div class="ec3d-wm" aria-hidden="true">EKIDEN ATLAS · 3D</div>
    </div>
    <div class="ec3d-tools">
      <button type="button" data-option="colors" aria-pressed="${st.colors}">${E(tr('ec3dColors'))}</button>
      <div class="ec3d-legend" ${st.colors?'':'hidden'}>
        ${slopeBands.map(b=>`<span style="--band:${b.color}">${E(tr(b.key))} <small>${E(b.range)}</small></span>`).join('')}
      </div>
      <button type="button" data-option="comment" aria-pressed="${st.comment}">${E(tr('ec3dComment'))}</button>
    </div>
    <div class="ec3d-controls">
      <button type="button" class="ec3d-play" aria-label="${E(tr(st.playing?'ec3dPause':'ec3dPlay'))}">${st.playing?'⏸':'▶'}</button>
      <input type="range" class="ec3d-scrub" min="0" max="1000" value="0" aria-label="${E(tr('ec3dProgress'))}">
      <div class="ec3d-speeds" role="group" aria-label="${E(tr('ec3dSpeed'))}">
        ${speeds.map(sp=>`<button type="button" data-speed="${sp}" aria-pressed="${sp===st.speed}">${sp}×</button>`).join('')}
      </div>
    </div>
    ${landmarks.length?`<div class="ec3d-stops"><span>${E(tr('ec3dStops'))}</span>
      ${landmarks.map((lm,i)=>`<button type="button" data-stop="${i}"><b>${lm.km.toFixed(1)} km</b> ${E(lm.label)}</button>`).join('')}</div>`:''}
    <p class="ec3d-note">${E(tr('ec3dTerrainNote'))} ${E(tr('ec3dNote'))}</p>
  </div>`;

  const $=sel=>host.querySelector(sel);
  const hudTime=$('[data-hud="time"]'),hudDist=$('[data-hud="dist"]'),hudElev=$('[data-hud="elev"]'),hudGrade=$('[data-hud="grade"]'),hudPace=$('[data-hud="pace"]');
  const sparkDot=$('.ec3d-spark-dot');
  const scrub=$('.ec3d-scrub'),playBtn=$('.ec3d-play'),lmBox=$('.ec3d-landmark'),loadingEl=$('.ec3d-loading');

  // Keep floating site controls clear of the timeline on narrow screens.
  if('IntersectionObserver' in window){
    const player=$('.ec3d');
    const visibility=new IntersectionObserver(([entry])=>{
      player.classList.toggle('in-view',entry.isIntersecting);
    });
    visibility.observe(player);
    abort.signal.addEventListener('abort',()=>visibility.disconnect(),{once:true});
  }
  const stops=[...host.querySelectorAll('[data-stop]')];
  const comment=$('.ec3d-comment');
  const range=$('.ec3d-range');
  const legend=$('.ec3d-legend');
  const profileLine=$('.ec3d-profile-line');
  let currentChapter,currentBand;
  function updateHud(sample){
    const chapter=chapters.findLast(c=>sample.d>=c.start);
    if(chapter!==currentChapter){
      currentChapter=chapter;
      range.textContent=chapter.start===chapter.end?`${chapter.end.toFixed(1)} km`:
        `${chapter.start.toFixed(1)}–${chapter.end.toFixed(1)} km`;
      comment.querySelector('strong').textContent=chapter.title;
      comment.querySelector('p').textContent=chapter.body;
    }
    stops.forEach((btn,i)=>{
      const active=Math.abs(landmarks[i].km-sample.d)<=0.4;
      if(active&&!btn.hasAttribute('aria-current'))btn.setAttribute('aria-current','location');
      if(!active&&btn.hasAttribute('aria-current'))btn.removeAttribute('aria-current');
    });
    hudTime.textContent=formatClock(sample.t);
    hudDist.textContent=`${sample.d.toFixed(1)} / ${leg.km.toFixed(1)} km`;
    hudElev.textContent=`${Math.round(sample.e)} m`;
    const g=Math.abs(sample.grade)<0.05?0:sample.grade;
    hudGrade.textContent=`${g>0?'+':''}${g.toFixed(1)}%`;
    const band=st.colors?slopeBand(sample.grade):null;
    if(band!==currentBand){
      currentBand=band;
      hudGrade.style.color=band?.color||'';
      legend.querySelector('[aria-current]')?.removeAttribute('aria-current');
      if(band)legend.children[slopeBands.indexOf(band)].setAttribute('aria-current','true');
    }
    hudPace.textContent=formatPaceSec(sample.pace);
    if(sparkDot){
      sparkDot.setAttribute('cx',spX(sample.d).toFixed(1));
      sparkDot.setAttribute('cy',spY(sample.e).toFixed(1));
    }
    scrub.value=String(Math.round(sample.progress*1000));
    const near=landmarks.find(lm=>Math.abs(lm.km-sample.d)<=0.4);
    if(near&&!st.comment){
      lmBox.textContent=`${near.label} · ${near.km.toFixed(1)}km`;
      lmBox.hidden=false;
    }else{
      lmBox.hidden=true;
    }
  }

  const maplibregl=await loadMapLibre();
  if(active!==st)return;

  const fullCoords=course.coordinates;
  const bounds=fullCoords.reduce((b,c)=>b.extend(c),new maplibregl.LngLatBounds(fullCoords[0],fullCoords[0]));

  let map;
  map=new maplibregl.Map({
      container:$('.ec3d-canvas'),
      style:buildStyle(st.basemap),
      center:[timeline.nodes[0].lon,timeline.nodes[0].lat],
      zoom:13.6,
      pitch:48,
      bearing:overallBearing,
      maxPitch:62,
      // MapLibre 4.x reports ground height relative to the current target.
      // Update it with the center so zooming or leaving overview can't lock
      // the camera to the elevation of an earlier part of the course.
      transformCameraUpdate:({center})=>{
        if(!map||st.freeCam||st.camera==='overview')return {};
        const delta=map.queryTerrainElevation(center);
        return Number.isFinite(delta)?{elevation:map.getCameraTargetElevation()+delta}:{};
      },
      fadeDuration:0,
      maxTileCacheSize:64,
      antialias:true
    });

  st.map=map;
  map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');

  // Let MapLibre finish button, wheel and pinch gestures before recentering.
  let followZoom=map.getZoom();
  let shot={bearing:overallBearing,pitch:48,offset:0};
  let manualZoom=false;
  map.on('zoomend',event=>{
    if(st.camera==='overview'||event.tracking)return;
    followZoom=map.getZoom();
    manualZoom=true;
  });
  map.on('dragstart',e=>{
    if(!(e.originalEvent?.touches?.length>1))st.freeCam=true;
  });

  function addMapPins(){
    if(st.pins.length)return;
    const items=[
      {lat:timeline.nodes[0].lat,lon:timeline.nodes[0].lon,text:leg.from,end:true},
      ...landmarks.filter(lm=>lm.km>0&&lm.km<leg.km).map(lm=>{
        const [lon,lat]=course.position(lm.km).coord;
        return {lat,lon,text:lm.label,end:false};
      }),
      {lat:timeline.nodes.at(-1).lat,lon:timeline.nodes.at(-1).lon,text:leg.to,end:true}
    ];
    for(const it of items){
      const el=document.createElement('div');
      el.className=it.end?'ec3d-pin is-end':'ec3d-pin';
      el.textContent=it.text;
      st.pins.push(new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-14],subpixelPositioning:true}).setLngLat([it.lon,it.lat]).addTo(map));
    }
  }

  // Project on the frame that actually reached the canvas. A DOM marker
  // moved on every jumpTo otherwise gets ahead of the rendered terrain.
  const dot=document.createElement('div');
  dot.className='ec3d-runner';
  dot.hidden=true;
  dot.style.setProperty('--c',color);
  map.getCanvasContainer().append(dot);
  let runnerCoord=fullCoords[0],lastTrailKm;
  map.on('render',()=>{
    const {x,y}=map.project(runnerCoord);
    if(dot.hidden)dot.hidden=false;
    dot.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
  });

  function addCourseLayers(){
    if(!map.getSource('ec-route')){
      map.addSource('ec-route',{
        type:'geojson',
        data:{type:'Feature',geometry:{type:'LineString',coordinates:fullCoords}},tolerance:0
      });
      map.addLayer({
        id:'ec-route-casing',type:'line',source:'ec-route',
        paint:{'line-color':'#ffffff','line-width':8,'line-opacity':0.85}
      });
      map.addLayer({
        id:'ec-route-line',type:'line',source:'ec-route',
        paint:{'line-color':color,'line-width':4.5,'line-opacity':0.95}
      });
    }
    if(!map.getSource('ec-grades')){
      map.addSource('ec-grades',{type:'geojson',data:course.colors,tolerance:0});
      map.addLayer({
        id:'ec-grade-line',type:'line',source:'ec-grades',
        layout:{'line-join':'round'},
        paint:{'line-color':['get','color'],'line-width':5.5}
      });
    }
    if(!map.getSource('ec-progress')){
      lastTrailKm=undefined;
      map.addSource('ec-progress',{
        type:'geojson',
        data:{type:'Feature',geometry:{type:'LineString',coordinates:[fullCoords[0],fullCoords[0]]}},tolerance:0
      });
      map.addLayer({
        id:'ec-progress-line',type:'line',source:'ec-progress',
        paint:{'line-color':'#ffd166','line-width':5.5,'line-opacity':1}
      });
    }
  }

  function renderColors(){
    legend.hidden=!st.colors;
    profileLine.setAttribute('stroke',st.colors?'url(#ec3d-grades)':'#ffe0a4');
    if(!map.getLayer('ec-grade-line'))return;
    map.setLayoutProperty('ec-grade-line','visibility',st.colors?'visible':'none');
    map.setPaintProperty('ec-route-casing','line-color',st.colors?'#201c23':'#ffffff');
    map.setPaintProperty('ec-progress-line','line-color',st.colors?'#20212a':'#ffd166');
    map.setPaintProperty('ec-progress-line','line-width',st.colors?2:5.5);
    map.setPaintProperty('ec-progress-line','line-dasharray',st.colors?[2,3]:null);
  }

  function applySample(sample,moveCamera=true,dt=0){
    updateHud(sample);
    const {coord,index}=course.position(sample.d);
    runnerCoord=coord;
    const progSrc=map.getSource('ec-progress');
    // Avoid rebuilding every GeoJSON tile for sub-pixel changes. Always
    // flush on a seek, pause, finish or style reset.
    const trailStep=0.008*2**(13.6-map.getZoom());
    if(progSrc&&(!dt||!st.playing||lastTrailKm==null||Math.abs(sample.d-lastTrailKm)>=trailStep)){
      lastTrailKm=sample.d;
      const coordinates=fullCoords.slice(0,index+1);
      coordinates.push(coord);
      progSrc.setData({type:'Feature',geometry:{type:'LineString',coordinates}});
    }
    if(!moveCamera||map.isMoving()||map.isZooming()||st.freeCam||st.camera==='overview'){
      map.triggerRepaint();
      return;
    }
    const directed=st.camera==='director';
    if(directed){
      shot=advanceShot(shot,directorTarget(course,sample,overallBearing),dt);
    }
    if(dt>0&&st.camera==='chase')st.smoothBearing=followBearing(st.smoothBearing,sample.bearing,dt);
    const zoom=followZoom+(directed&&!manualZoom?shot.offset:0);
    map.jumpTo({
      center:course.center(sample.d,zoom,directed),
      bearing:directed?shot.bearing:st.smoothBearing,
      pitch:directed?shot.pitch:48,
      zoom
    },{tracking:true});
  }

  function setCamera(mode){
    st.camera=mode;
    options.director=mode==='director';
    manualZoom=false;
    shot={bearing:overallBearing,pitch:48,offset:0};
    st.freeCam=false;
    host.querySelectorAll('[data-cam]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cam===mode)));
    const sample=sampleTimeline(timeline,st.elapsed);
    if(mode==='overview'){
      map.fitBounds(bounds,{padding:{top:95,bottom:48,left:40,right:40},pitch:46,bearing:overallBearing,duration:0});
    }else{
      st.smoothBearing=mode==='chase'?sample.bearing:overallBearing;
      map.jumpTo({
        center:course.center(sample.d,followZoom,mode==='director'),
        bearing:st.smoothBearing,
        pitch:48,
        zoom:followZoom
      },{tracking:true});
    }
  }

  document.addEventListener('visibilitychange',()=>{st.lastTs=0;},sig);

  stops.forEach((btn,i)=>btn.addEventListener('click',()=>{
    if(st.playing)playBtn.click();
    st.elapsed=profileAt(timeline.nodes,landmarks[i].km).t;
    st.lastTs=0;
    const sample=sampleTimeline(timeline,st.elapsed);
    if(st.camera==='director'){
      // A landmark click is a deliberate cut. Frame it even when paused.
      st.freeCam=false;
      shot=directorTarget(course,sample,overallBearing);
    }else{
      setCamera('stable');
    }
    applySample(sample);
  },sig));

  function tick(ts){
    if(active!==st)return;
    if(st.playing&&!document.hidden){
      const dt=playbackDelta(st.lastTs,ts);
      if(dt>0){
        st.elapsed=advanceTime(st.elapsed,dt,st.speed,timeline.totalSec);
        if(st.elapsed>=timeline.totalSec){
          st.elapsed=timeline.totalSec;
          st.playing=false;
          playBtn.textContent='▶';
          playBtn.setAttribute('aria-label',tr('ec3dPlay'));
        }
      }
      st.lastTs=ts;
      applySample(sampleTimeline(timeline,st.elapsed),true,dt);
    }else{
      st.lastTs=0;
    }
    st.raf=requestAnimationFrame(tick);
  }

  let started=false;
  function startScene(){
    if(active!==st)return;
    try{
      addCourseLayers();
      renderColors();
      addMapPins();
      applySample(sampleTimeline(timeline,st.elapsed),!started);
    }catch(error){
      // A slow style may still be initialising when the startup timer fires.
      if(!started&&!map.isStyleLoaded())return;
      if(onFailure)onFailure(error);
      else loadingEl.textContent=tr('ec3dLoadFail');
      return;
    }
    loadingEl.hidden=true;
    loadingEl.style.display='none';
    if(!started){
      started=true;
      st.raf=requestAnimationFrame(tick);
    }
  }

  const startupTimer=setTimeout(()=>{
    if(active===st&&!started)onFailure?.(new Error('Scene timeout'));
  },15000);
  abort.signal.addEventListener('abort',()=>clearTimeout(startupTimer),{once:true});
  map.on('style.load',startScene);
  map.on('load',startScene);
  if(map.isStyleLoaded())startScene();
  setTimeout(()=>{if(active===st&&!started)startScene();},1200);

  playBtn.addEventListener('click',()=>{
    if(st.elapsed>=timeline.totalSec)st.elapsed=0;
    st.playing=!st.playing;
    if(!st.playing)applySample(sampleTimeline(timeline,st.elapsed),false);
    st.lastTs=0;
    playBtn.textContent=st.playing?'⏸':'▶';
    playBtn.setAttribute('aria-label',tr(st.playing?'ec3dPause':'ec3dPlay'));
  },sig);

  scrub.addEventListener('input',()=>{
    st.elapsed=(Number(scrub.value)/1000)*timeline.totalSec;
    st.lastTs=0;
    const sample=sampleTimeline(timeline,st.elapsed);
    st.smoothBearing=st.camera==='chase'?sample.bearing:overallBearing;
    applySample(sample,true);
  },sig);

  host.querySelectorAll('[data-speed]').forEach(btn=>btn.addEventListener('click',()=>{
    st.speed=+btn.dataset.speed;
    host.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.speed===st.speed)));
  },sig));

  host.querySelectorAll('[data-cam]').forEach(btn=>btn.addEventListener('click',()=>setCamera(btn.dataset.cam),sig));

  host.querySelectorAll('[data-option]').forEach(btn=>btn.addEventListener('click',()=>{
    const key=btn.dataset.option;
    st[key]=!st[key];
    options[key]=st[key];
    btn.setAttribute('aria-pressed',String(st[key]));
    comment.hidden=!st.comment;
    if(key==='colors')renderColors();
    updateHud(sampleTimeline(timeline,st.elapsed));
  },sig));

  const layerBtn=$('.ec3d-layer');
  layerBtn.addEventListener('click',()=>{
    st.basemap=st.basemap==='photo'?'topo':'photo';
    const isPhoto=st.basemap==='photo';
    layerBtn.dataset.layer=st.basemap;
    layerBtn.setAttribute('aria-pressed',String(isPhoto));
    layerBtn.textContent=tr(isPhoto?'ec3dLayerPhoto':'ec3dLayerTopo');
    if(map.getLayer('basemap-photo'))map.setLayoutProperty('basemap-photo','visibility',isPhoto?'visible':'none');
    if(map.getLayer('basemap-topo'))map.setLayoutProperty('basemap-topo','visibility',isPhoto?'none':'visible');
  },sig);

  $('.ec3d-close').addEventListener('click',()=>{
    destroyEkiden3D();
    onClose?.();
  },sig);
}
