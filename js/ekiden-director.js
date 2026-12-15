// Distances in km along the official leg. Elevation and slope come from the
// sampled profile; keep the original road vertices for all drawing and motion.
export const slopeBands = [
  {key:'ec3dDown', color:'#4da6ff', range:'≤ −1%'},
  {key:'ec3dFlat', color:'#45d59c', range:'−1~1%', min:-1},
  {key:'ec3dGentle', color:'#ffda49', range:'1–3%', min:1},
  {key:'ec3dClimb', color:'#ff9036', range:'3–6%', min:3},
  {key:'ec3dSteep', color:'#ff465d', range:'≥ 6%', min:6}
];

export function slopeBand(grade){
  return grade<=-1 ? slopeBands[0] : slopeBands.findLast(band=>grade>=band.min);
}

const radians=Math.PI/180;
const clamp=value=>Math.min(1,Math.max(0,value));
const mix=(a,b,f)=>a+(b-a)*f;

function segment(points,d){
  let lo=0,hi=points.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(points[mid].d<=d)lo=mid;
    else hi=mid;
  }
  const a=points[lo],b=points[hi];
  return {a,b,lo,f:clamp((d-a.d)/(b.d-a.d))};
}

function roadPosition(road,d){
  const {a,b,f,lo}=segment(road,d);
  return {coord:[mix(a.coord[0],b.coord[0],f),mix(a.coord[1],b.coord[1],f)],index:lo};
}

// Average the road over distance, not vertex count or rendered frames. Short
// GPS kinks and uneven vertex spacing must not jerk the camera. The runner
// and the trail still use the exact, unsmoothed road position.
function cameraCenter(road,d,zoom,directed){
  const km=road.at(-1).d;
  const radius=Math.min(d,km-d,0.16,(directed?0.12:0.05)*2**(13.6-zoom));
  if(radius<1e-7)return roadPosition(road,d).coord;
  // Slight forward bias for the director, with less lead as we zoom in.
  const start=d-radius*(directed?0.65:1),end=Math.min(km,d+radius);
  const {coord,index}=roadPosition(road,start);
  let prev=coord,from=start,x=0,y=0;
  for(let i=index+1;from<end;i++){
    const next=road[i];
    const until=Math.min(next.d,end);
    const point=until===next.d?next.coord:roadPosition(road,end).coord;
    const weight=(until-from)/(end-start);
    x+=(prev[0]+point[0])*0.5*weight;
    y+=(prev[1]+point[1])*0.5*weight;
    prev=point;
    from=until;
  }
  return [x,y];
}

export function profileAt(nodes,d){
  const {a,b,f}=segment(nodes,d);
  return {t:mix(a.t,b.t,f),e:mix(a.e,b.e,f),grade:mix(a.grade,b.grade,f)};
}

function roadVertices(path,km){
  let distance=0;
  const road=[];
  for(const [lat,lon] of path){
    if(road.length){
      const [x,y]=road.at(-1).coord;
      const length=Math.hypot((lon-x)*Math.cos((lat+y)/2*radians),lat-y);
      if(!length)continue;
      distance+=length;
    }
    road.push({d:distance,coord:[lon,lat]});
  }
  for(const point of road)point.d=point.d/distance*km;
  return road;
}

// Cut the route only at grade boundaries. The map and profile share the
// same runs, including the exact bend geometry between elevation samples.
function coloredRuns(road,nodes){
  const cuts=[0];
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i];
    if(a.grade===b.grade)continue;
    for(const {min} of slopeBands.slice(1)){
      const f=(min-a.grade)/(b.grade-a.grade);
      if(f>=0&&f<=1)cuts.push(mix(a.d,b.d,f));
    }
  }
  cuts.push(nodes.at(-1).d);
  cuts.sort((a,b)=>a-b);
  const runs=[];
  for(let i=1;i<cuts.length;i++){
    const start=cuts[i-1],end=cuts[i];
    if(end-start<1e-8)continue;
    const band=slopeBand(profileAt(nodes,(start+end)/2).grade);
    if(runs.at(-1)?.band===band)runs.at(-1).end=end;
    else runs.push({start,end,band});
  }
  return runs.map(({start,end,band})=>{
    const points=road.filter(p=>p.d>start&&p.d<end).map(p=>p.coord);
    const coordinates=[roadPosition(road,start).coord,...points,roadPosition(road,end).coord];
    return {type:'Feature',properties:{color:band.color,start,end},geometry:{type:'LineString',coordinates}};
  });
}

function heading(a,b){
  return Math.atan2((b[0]-a[0])*Math.cos(a[1]*radians),b[1]-a[1])/radians;
}

export function buildCourse(path,timeline,landmarks){
  const {totalKm,nodes}=timeline;
  const road=roadVertices(path,totalKm);
  const position=d=>roadPosition(road,d);
  const bends=[];
  // Compare approach and exit over 100 m on either side; discard small kinks.
  for(let i=1;i<road.length-1;i++){
    const {d,coord}=road[i];
    const incoming=heading(position(d-0.1).coord,coord);
    const outgoing=heading(coord,position(d+0.1).coord);
    const angle=Math.abs((outgoing-incoming+540)%360-180);
    if(angle>=45)bends.push({d,angle});
  }
  return {
    totalKm,nodes,position,bends,coordinates:road.map(p=>p.coord),
    center:(d,zoom,directed)=>cameraCenter(road,d,zoom,directed),
    bridges:landmarks.filter(lm=>lm.bridge),
    colors:{type:'FeatureCollection',features:coloredRuns(road,nodes)}
  };
}

// Blend nearby shots in distance space. Keep a stable horizon even when
// adjacent switchbacks point in opposite directions.
export function directorTarget(course,sample,overallBearing){
  const {d,grade}=sample;
  const remaining=course.totalKm-d;
  const bend=course.bends.reduce((weight,turn)=>
    Math.max(weight,clamp(1-Math.abs(turn.d-d-0.12)/0.44)*clamp(turn.angle/80)),0);
  const bridge=course.bridges.reduce((weight,lm)=>
    Math.max(weight,clamp(1-(Math.abs(lm.km-d)-0.18)/0.52)),0);
  const wide=Math.max(bend,bridge);
  const finish=clamp(1-remaining/0.5);
  const hill=clamp(Math.abs(grade)/6);
  const forward=heading(course.position(d-0.15).coord,course.position(d+0.55).coord);
  const yaw=18*Math.sin((forward-overallBearing)*radians)*(1-wide);
  const roadPitch=mix(51,grade>0?57:42,hill);
  return {
    bearing:overallBearing+yaw,
    pitch:mix(mix(roadPitch,35,wide),54,finish),
    offset:mix(mix(0.32-0.32*hill,-0.85,wide),0.8,finish)
  };
}

export function advanceShot(shot,target,dt){
  const seconds=Math.min(0.25,Math.max(dt,0));
  const ease=(a,b,rate)=>{
    const step=rate*seconds;
    return a+Math.max(-step,Math.min(step,(b-a)*(1-Math.exp(-seconds/1.1))));
  };
  return {
    bearing:ease(shot.bearing,target.bearing,4),
    pitch:ease(shot.pitch,target.pitch,5),
    offset:ease(shot.offset,target.offset,0.28)
  };
}

// Use distance-based chapters so seeking, pausing and changing speed always
// give the same commentary. All numbers describe the labelled span.
export function buildCommentary(course,landmarks,leg,isFinish,tr){
  const {nodes,totalKm,bends}=course;
  const chapters=[];
  function add(start,end,landmark){
    if(landmark){
      chapters.push({start,end,title:landmark.label,body:landmark.note});
      return;
    }
    const first=profileAt(nodes,start),last=profileAt(nodes,end);
    const heights=[first.e,...nodes.filter(n=>n.d>start&&n.d<end).map(n=>n.e),last.e];
    const delta=last.e-first.e;
    const gain=Math.max(...heights)-first.e,drop=first.e-Math.min(...heights);
    const turn=bends.some(b=>b.d>=start&&b.d<end);
    const stats={
      change:Math.round(Math.abs(delta)),grade:(Math.abs(delta)/(10*(end-start))).toFixed(1),
      span:(gain+drop).toFixed(1),to:leg.to,km:totalKm.toFixed(1),
      half:Number((totalKm/2).toFixed(2)),metres:Math.round((end-start)*1000)
    };
    let title,body;
    if(start===0){
      title=leg.from;
      body=tr('ec3dOpening',stats);
    }else if(end===totalKm){
      title=tr('ec3dLast500');
      body=tr(isFinish?'ec3dFinish':'ec3dExchange',stats);
    }else if(start<=totalKm/2&&end>totalKm/2){
      title=tr('ec3dHalf');
      body=tr('ec3dHalfNote',stats);
    }else{
      const average=delta/(10*(end-start));
      title=tr(turn&&Math.abs(average)<3?'ec3dTurns':slopeBand(average).key);
      if(gain>=8&&gain-delta>=8){
        body=tr('ec3dCrest',{up:Math.round(gain),down:Math.round(gain-delta)});
      }else if(drop>=8&&drop+delta>=8){
        body=tr('ec3dDip',{down:Math.round(drop),up:Math.round(drop+delta)});
      }else if(Math.abs(average)>=6){
        body=tr(average>0?'ec3dRamp':'ec3dDescent',stats);
      }else if(Math.abs(delta)>=5){
        body=tr(delta>0?'ec3dRise':'ec3dFall',stats);
      }else if(turn){
        body=tr('ec3dBendNote',stats);
      }else{
        const next=landmarks.find(lm=>lm.km>=end);
        if(next&&next.km-end<=0.5){
          body=tr('ec3dApproach',{name:next.label,km:next.km.toFixed(1)});
        }else{
          body=tr(gain+drop<1?'ec3dEven':'ec3dLevelNote',stats);
        }
      }
    }
    chapters.push({start,end,title,body});
  }
  // Fit roughly kilometre-long sections between landmark windows without
  // leaving short fragments that would flash past during accelerated playback.
  let cursor=0;
  function fill(until){
    const count=Math.max(1,Math.round((until-cursor)/1.2));
    const from=cursor;
    for(let i=1;i<=count;i++){
      const end=i===count?until:Math.round(mix(from,until,i/count)*10)/10;
      if(end>cursor)add(cursor,end);
      cursor=end;
    }
  }
  const last500=totalKm-0.5;
  for(const lm of landmarks){
    const start=Math.max(cursor,lm.km-0.4);
    const end=lm.km+0.8>last500 ? last500 : lm.km+0.4;
    if(end<=start)continue;
    fill(start);
    add(start,end,lm);
    cursor=end;
  }
  fill(last500);
  add(last500,totalKm);
  chapters.push({start:totalKm,end:totalKm,title:leg.to,body:tr(isFinish?'ec3dFinished':'ec3dExchanged')});
  return chapters;
}
