import {clamp,mix} from "./clubs.js";
import {DT} from "./simulation.js";

// Keep only render data. No pose, physics, or random state is advanced by a replay.
export const REPLAY_FRAMES=Math.round(6/DT)+1;
export function snap(m){
  const all=m.all.map(p=>({...p,gather:p.gather?{...p.gather}:null,target:null,mark:null,stats:null}));
  const {x,y,z,spin,type}=m.ball;
  return {all,ownerId:m.owner?.id,units:m.units.map(p=>all[p?.id]),cfg:m.cfg,elapsed:m.elapsed,
    ball:{x,y,z,spin,type},net:[...m.net],led:m.led,time:m.time,clock:m.clock,score:[...m.score],
    poss:m.poss,timed:m.timed,label:m.label,phase:m.phase};
}
const motion=["x","z","vx","vz","stride","bounce","charge","follow","jump","energy"];
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function sample(frames,index){
  const at=clamp(index,0,frames.length-1),i=Math.floor(at),t=at-i;
  const first=frames[i],next=frames[i+1];
  if(!next||t<1e-6)return first;
  // A check ball or a new period can move the entire formation in one tick.
  if(first.all.some((p,k)=>Math.hypot(p.x-next.all[k].x,p.z-next.all[k].z)>.62))return first;
  const all=first.all.map((p,j)=>{
    const q=next.all[j],out={...p};
    for(const k of motion)out[k]=mix(p[k],q[k],t);
    out.angle=angle(p.angle,q.angle,t);out.facing=angle(p.facing,q.facing,t);
    if(p.gather&&q.gather)out.gather={...p.gather,timer:mix(p.gather.timer,q.gather.timer,t)};
    return out;
  });
  const ball={...first.ball};
  for(const k of ["x","y","z","spin"])ball[k]=mix(ball[k],next.ball[k],t);
  return {...first,all,ball,units:first.units.map(p=>all[p?.id]),elapsed:mix(first.elapsed,next.elapsed,t),
    net:first.net.map((n,j)=>mix(n,next.net[j],t))};
}
export class Replay {
  constructor(frames,wasPaused,fromStats){
    this.frames=frames;this.end=frames.length-1;this.at=0;this.speed=.6;this.playing=true;this.camera=0;
    this.wasPaused=wasPaused;this.fromStats=fromStats;this.dirty=true;
  }
  get seconds(){return this.at*DT}
  get progress(){return this.at/this.end}
  get frame(){return sample(this.frames,this.at)}
  seek(i){this.at=clamp(Math.round(i),0,this.end);this.playing=false;this.dirty=true}
  toggle(){this.playing=!this.playing;if(this.at===this.end)this.at=0;this.dirty=true}
  changeSpeed(dir=1){
    const speeds=[.25,.4,.6,1];
    this.speed=speeds[(speeds.indexOf(this.speed)+speeds.length+dir)%speeds.length];
  }
  step(dt){
    if(this.playing)this.at=clamp(this.at+dt*this.speed/DT,0,this.end);
    return this.playing&&this.at>=this.end;
  }
}