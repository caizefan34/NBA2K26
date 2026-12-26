import {clamp,mix} from "./clubs.js";
import {capturePose,samplePose} from "./motion.js";
import {DT} from "./simulation.js";

// Keep only render data. No pose, physics, or random state is advanced by a replay.
export const REPLAY_FRAMES=Math.round(6/DT)+1;
export function snap(m){
  const all=m.all.map(p=>({...p,pose:capturePose(p.pose),gather:p.gather?{...p.gather}:null,target:null,mark:null,stats:null}));
  const {x,y,z,spin,type,points,t,duration,from,to}=m.ball;
  return {all,lineupVersion:m.lineupVersion,ownerId:m.owner?.id,units:m.units.map(p=>all[p?.id]),cfg:m.cfg,elapsed:m.elapsed,
    ball:{x,y,z,spin,type,points,t,duration,fromId:from?.id,toId:to?.id},net:[...m.net],led:m.led,time:m.time,clock:m.clock,score:[...m.score],
    poss:m.poss,timed:m.timed,label:m.label,phase:m.phase,scoredBy:m.lastScore?.team,scoredPoints:m.lastScore?.points,scoredDunk:m.lastScore?.dunk};
}
const motion=["x","z","vx","vz","stride","energy"];
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function sample(frames,index){
  const at=clamp(index,0,frames.length-1),i=Math.floor(at),t=at-i;
  const first=frames[i],next=frames[i+1];
  if(!next||t<1e-6)return first;
  // A check ball or a new period can move the entire formation in one tick.
  if(first.all.some((p,k)=>p.uid!==next.all[k].uid||Math.hypot(p.x-next.all[k].x,p.z-next.all[k].z)>.62))return first;
  const all=first.all.map((p,j)=>{
    const q=next.all[j],out={...p};
    for(const k of motion)out[k]=mix(p[k],q[k],t);
    // A shot resets the charge counter. Mixing that reset into the last
    // pre-release frame creates a one-frame dip on fast displays.
    if(p.charging&&q.charging)out.charge=mix(p.charge,q.charge,t);
    if(Math.abs(p.bounce-q.bounce)<.6)out.bounce=mix(p.bounce,q.bounce,t);
    out.pose=samplePose(p.pose,q.pose,t);
    for(const k of ["jump","follow","steal","skill","fake","celebrate","pass","land"])if(p[k]>0&&q[k]<=p[k])out[k]=mix(p[k],q[k],t);
    out.angle=angle(p.angle,q.angle,t);out.facing=angle(p.facing,q.facing,t);
    if(p.gather&&q.gather)out.gather={...p.gather,timer:mix(p.gather.timer,q.gather.timer,t)};
    return out;
  });
  const ball={...first.ball};
  for(const k of ["x","y","z"])ball[k]=mix(ball[k],next.ball[k],t);
  if(Math.abs(first.ball.spin-next.ball.spin)<.5)ball.spin=mix(first.ball.spin,next.ball.spin,t);
  if(first.ball.type===next.ball.type)ball.t=mix(first.ball.t,next.ball.t,t);
  return {...first,all,ball,units:first.units.map(p=>all[p?.id]),elapsed:mix(first.elapsed,next.elapsed,t),
    net:first.net.map((n,j)=>mix(n,next.net[j],t))};
}
export class Replay {
  constructor(frames,wasPaused,fromStats){
    this.frames=frames;this.end=frames.length-1;this.at=0;this.speed=.6;this.playing=true;this.camera=0;
    this.wasPaused=wasPaused;this.fromStats=fromStats;this.dirty=true;
    this.clean=false;
    this.orbit={yaw:-.31,elevation:.18,radius:4.7};
  }
  inspect(turn=0,tilt=0,zoom=0){
    this.camera=3;this.playing=false;this.dirty=true;
    this.orbit.yaw+=turn;
    this.orbit.elevation=clamp(this.orbit.elevation+tilt,-.12,1.06);
    this.orbit.radius=clamp(this.orbit.radius*Math.exp(zoom),2.18,12);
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