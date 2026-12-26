import {DT,RIM,ATTACK} from "./simulation.js";
import {clamp,mix} from "./clubs.js";

// Reference the same immutable snapshots as instant replay. No second simulation,
// stored pixels or per-frame deep copies. Discard the gallery on leaving the game.
export const MAX_PLAYS=6;
const LEAD=Math.round(1.95/DT),TAIL=Math.round(.69/DT);
const ease=t=>{const u=clamp(t);return u*u*(3-2*u)};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function kickoff(frames,id){
  let start=frames.length-1;
  while(start>0&&frames[start-1].ball.type==="shot"&&frames[start-1].ball.fromId===id)start--;
  return start;
}
export class Highlights{
 constructor(){this.list=[];this.pending=null;this.seen=0}
 byId(id){return this.list.find(q=>q.id===id)}
 update(m,frames){
   const f=frames.at(-1);
   if(this.pending){
     const q=this.pending;
     if(f.phase==="scored"&&f.lineupVersion===q.frames[0].lineupVersion&&q.frames.length<=q.swish+TAIL)q.frames.push(f);
     else this.pending=null;
   }
   if(this.seen===m.history.length)return;
   this.seen=m.history.length;
   const event=m.history.at(-1);
   if(!event||event.free||f.phase!=="scored")return;
   const slot=f.all.findIndex(p=>p.uid===event.uid);
   if(slot<0)return;
   const jump=kickoff(frames,slot);
   // Discard any old possession that ends in a teleport or a personnel change.
   let first=jump;
   while(first>0&&jump-first<LEAD){
     const prev=frames[first-1];
     if(prev.phase!=="live"||prev.lineupVersion!==f.lineupVersion||prev.poss!==f.poss||
       prev.all[slot].uid!==event.uid||dist(prev.all[slot],frames[first].all[slot])>.62)break;
     first--;
   }
   const clip={frames:frames.slice(first),slot,id:this.seen-1,event,jump:jump-first,
     swish:frames.length-first-1,period:f.label,board:!!f.cfg.rosterSheets};
   if(clip.frames.length<4)return;
   this.pending=clip;
   this.list.push(clip);
   if(this.list.length>MAX_PLAYS){
     // A new score is always available. Prefer close late finishes, dunks,
     // assisted plays, and at least one play from each scoring team.
     const values=this.list.slice(0,-1).map((item,i)=>{
       const s=item.event;
       const only=this.list.filter(q=>q.event.team===s.team).length===1;
       const clutch=m.timed&&s.period>=m.cfg.periods&&s.time<8&&Math.abs(s.score[0]-s.score[1])<=3;
       return i*.45+Number(only)*5+Number(clutch)*6+Number(s.dunk)*3+
         Number(s.points===3)+Number(s.great)*.85+Number(!!s.assist)*.65+(s.pressure||0);
     });
     this.list.splice(values.indexOf(Math.min(...values)),1);
   }
 }
}
// Estimate the amount of the shooter's torso, release hand and ball hidden by
// other players from one fixed sideline/baseline camera during the whole play.
function blocked(camera,aim,player){
 const x=aim.x-camera.x,z=aim.z-camera.z,dx=player.x-camera.x,dz=player.z-camera.z;
 const k=(x*dx+z*dz)/(x*x+z*z+.00001);
 if(k<=0||k>.985)return 0;
 const h=camera.y+(aim.y-camera.y)*k;
 const rad=(h>player.height-.18?.168:.339)+.08*(1-k);
 return clamp((player.height+.09+(player.jump>0?.29:0)-h)*6)*clamp((rad-Math.hypot(k*x-dx,k*z-dz))/.16);
}
function chooseCamera(q){
 const side=ATTACK(q.event.team),release=q.frames[q.jump].all[q.slot];
 const candidates=[];
 const around=mix(release.x,RIM*side,.32);
 for(const sign of [1,-1]){
   for(const x of [around-3.1*side,around+.73*side,around+3.53*side]){
     for(const y of [1.34,2.73])candidates.push({x:clamp(x,-13.8,13.8),y,z:sign*8.16});
   }
   for(const y of [1.36,2.65])for(const z of [3.42,6.86])candidates.push({x:side*14.94,y,z:sign*z});
 }
 let best=Infinity,tripod;
 const hoop={x:RIM*side,z:0};
 for(const camera of candidates){
   const d=dist(camera,release),r=dist(camera,hoop);
   let cost=Math.abs(d-7.1)*.46+Math.max(0,4.5-r)*2.2+(camera.y-1.35)*1.1;
   // Prefer side views to back views and avoid shooting through a stanchion.
   cost+=Math.max(0,(release.x-camera.x)*side)*.57;
   for(let i=0;i<q.frames.length&&cost<best;i+=7){
     const frame=q.frames[i],p=frame.all[q.slot];
     const aim=i>q.jump?frame.ball:{x:p.x,y:p.height*.78,z:p.z};
     const weight=i>q.jump-21&&i<=q.swish?1:.29;
     cost+=Math.max(0,3.3-dist(camera,aim))*2;
     for(const other of frame.all){
       if(other===p)continue;
       cost+=blocked(camera,aim,other)*weight*1.18;
     }
     if(i<q.jump)cost+=blocked(camera,aim,{...hoop,height:3.84})*1.6;
   }
   if(cost<best){best=cost;tripod=camera}
 }
 return tripod;
}
function subject(q,i){
 const f=q.frames[i],p=f.all[q.slot],b=f.ball;
 const time=(i-q.jump)*DT;
 const rise=ease((time+.51)/.49);
 const flight=ease((i-q.jump+3)/Math.min(29,q.swish-q.jump+3));
 const settle=ease((i-q.swish+8)/28);
 const shift=flight*(1-settle);
 const jump=p.jump>0?.32*Math.sin(Math.PI*clamp(p.jump/.60)):0;
 const height=.60*p.height+.16*rise+jump;
 const lift=Math.max(height,Math.min(height+.45,b.y*.60));
 const carried=f.ownerId===q.slot||i>=q.jump;
 const k=carried?.135+.865*flight:0;
 const x=mix(mix(p.x,b.x,k),RIM*ATTACK(q.event.team),settle);
 const z=mix(mix(p.z,b.z,k),0,settle);
 const y=mix(mix(carried?lift:height,Math.max(2.62,b.y-.29),flight),2.54,settle);
 const size=3.26+.52*rise+.62*shift+.29*settle;
 return {x,y,z,size};
}
// A smoothed camera track is computed from immutable game ticks. Seeking to
// the same frame must yield the same framing, independent of playback speed.
function plan(q){
 const camera=chooseCamera(q);
 const track=q.frames.map((_,i)=>subject(q,i));
 const keys=track.map((_,i)=>{
   let x=0,y=0,z=0,size=0,total=0;
   for(let j=-8;j<=8;j++){
     const a=track[clamp(i+j,0,track.length-1)],weight=9-Math.abs(j);
     x+=a.x*weight;y+=a.y*weight;z+=a.z*weight;size+=a.size*weight;total+=weight;
   }
   return {x:x/total,y:y/total,z:z/total,size:size/total};
 });
 return {camera,keys};
}
export function highlightView(q,at,aspect){
 if(q.plan?.keys.length!==q.frames.length)q.plan=plan(q);
 const {camera,keys}=q.plan;
 const t=clamp(at,0,keys.length-1),k=Math.floor(t);
 const lerp=axis=>mix(keys[k][axis],(keys[k+1]||keys[k])[axis],t-k);
 const aim={x:lerp("x"),y:lerp("y"),z:lerp("z")};
 const zoom=clamp(1.18/aspect,1,2.2),view=lerp("size")*zoom;
 const range=Math.hypot(dist(camera,aim),camera.y-aim.y);
 const fov=clamp(Math.atan2(view*.5,range)*360/Math.PI,11,86);
 return {camera,aim,fov};
}
