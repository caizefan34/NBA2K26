import {clamp,mix} from "./clubs.js";
import {LENGTH} from "./court.js";
import {startInbound} from "./inbound.js";
import {resetPose} from "./motion.js";

// Toss and jump are on the 60 Hz simulation clock. The official accelerates
// the ball for 0.23 s, releases it, and the centres may only tap on the descent.
const ease=q=>{q=clamp(q);return q*q*(3-2*q)};
export const release=.6,apex=release+34/60,tap=apex+12/60,catchAt=tap+35/60;
export const launch=tap-.4;
const g=9.81,top=3.331,releaseY=top-.5*g*(apex-release)**2,tapY=top-.5*g*(tap-apex)**2;
const direction=t=>t?-1:1;
export const tipEnabled=m=>!!m.cfg.jumpBall&&m.cfg.n===5&&m.timed&&!m.cfg.practice&&!m.cfg.rosterSheets;
export const mayJump=(m,t)=>t<m.cfg.players&&(!m.lock||m.lock.uid===m.teams[t][4].uid);
export function jumpSetup(m){
 m.phase="jump";m.owner=null;m.poss=0;m.crossed=false;m.clock=m.shotLimit;
 const tips=m.tip={start:m.elapsed,winner:-1,pressed:[null,null],
   auto:[m.random(),m.random()].map(n=>launch+(n-.5)*.226),jitter:[m.random(),m.random()]};
 for(const p of m.all){
   const d=direction(p.team);
   if(p.index===4){
     p.x=-.423*d;p.z=0;p.angle=p.facing=d*Math.PI/2;m.units[p.team]=p;
   }else{
     const theta=(7+4*p.index)*Math.PI/8,r=p.index===0?3.77:2.76;
     p.x=Math.cos(theta)*r*d;p.z=Math.sin(theta)*r;
     p.angle=p.facing=Math.atan2(-p.x,-p.z);
   }
   p.vx=p.vz=0;p.defending=false;p.mark=null;p.skill=p.charge=p.protect=0;
   resetPose(p);
 }
 Object.assign(m.ball,{type:"toss",x:0,y:1.22,z:-.142,t:0,spin:0});
 if(m.lock)m.units[0]=m.teams[0][m.lock.slot];
 return tips;
}
export function timing(tip,side){
  const signal=tip.pressed[side];
  return signal===null?tip.auto[side]:signal;
}
function winTap(m){
 const j=m.tip;
 const grades=m.teams.map((team,t)=>{
   const p=team[4],dt=Math.abs(timing(j,t)-launch);
   const skill=(p.height-2.1)*1.65+(p.finish+p.def-154)*.0014;
   const hit=clamp(1-dt/.165);
   return skill+.50*hit+.17*j.jitter[t];
 });
 const winner=+(grades[1]>grades[0]);
 j.winner=winner;
 if(m.period===1)m.firstPossession=winner;
 const target=m.teams[winner][0];
 m.poss=winner;
 for(let side=0;side<2;side++)m.units[side]=m.teams[side][0];
 for(const p of m.all)p.defending=p.team!==winner;
 m.push("tip",{team:winner,player:m.teams[winner][4].name,receiver:target.name,manual:j.pressed[winner]!==null});
}
export function jumpTick(m,inputs,dt){
 const j=m.tip,t=m.elapsed-j.start,b=m.ball;
 b.t=t;
 for(const side of [0,1]){
   if(mayJump(m,side)&&j.pressed[side]===null&&inputs[side]?.shoot&&!m.lastInput[side]?.shoot&&
      t>=release-.145&&t<tap-.05)j.pressed[side]=t;
 }
 if(t<release){
    const up=clamp((t-(release-.23))/.23);
    b.y=1.22-.137*Math.sin(Math.PI*clamp((t-.1)/.38))+(releaseY-1.22)*up**2.36;
    b.z=mix(-.142,0,ease(up));
 }else if(t<tap-1e-6){
    b.z=0;b.y=top-.5*g*(t-apex)**2;b.spin+=(t-release)*dt*2.7;
 }else{
    if(j.winner<0)winTap(m);
    const to=m.teams[j.winner][0],duration=catchAt-tap;
    const u=clamp((t-tap)/duration);
    // The receiver is already looking at centre court. Aim for the hands.
    const x=to.x+.405*Math.sin(to.angle),z=to.z+.405*Math.cos(to.angle);
    b.x=x*u;b.z=z*u;
    b.y=mix(tapY,1.37*to.height/1.95,u)+.5*g*duration**2*u*(1-u);b.spin+=dt*10;
    for(const p of m.all){
       if(p.index===4||p===to)continue;
       const off=p.team===j.winner;
       const dir=direction(j.winner);
       const target=off?{x:dir*(p.index===3?5.75:6.45),z:p.z>0?5.3:-4.8}:
          p.index===0?{x:to.x+dir*1.86,z:to.z*.76}:{x:dir*(5.12+p.index*.86),z:p.z*1.04};
       m.to(p,target,.71,true);m.integrate(p);
    }
    if(t>=catchAt-1e-6){
       m.phase="live";m.route=null;m.clock=m.shotLimit;m.posTime=0;m.crossed=false;
       b.type="loose";m.control(to);m.aiDelay=.78+m.random()*.43;
    }
 }
}
// After the first possession, Q2 and Q3 belong to the other side and Q4
// to the first side. Start the inbounder out of bounds with a dead ball.
export function periodThrow(m,team){
 const dir=direction(team),offense=m.teams[team];
 const from=offense[4].uid===m.lock?.uid?offense[3]:offense[4],to=offense[0];
 const spot={x:-dir*(LENGTH+.38),z:-2.37};
 from.x=spot.x;from.z=spot.z;from.angle=from.facing=dir*Math.PI/2;
 to.x=-dir*9.12;to.z=-3.15;to.angle=to.facing=-dir*Math.PI/2;
 for(const p of m.all)resetPose(p);
 Object.assign(m.ball,{x:from.x+dir*.39,y:from.height*.66,z:from.z,type:"dead"});
 m.owner=null;
 m.recovery={spot,team,from:from.id,to:to.id,dir};
 startInbound(m);
 m.inbound.origin={x:m.ball.x,y:m.ball.y,z:m.ball.z};
 m.owner=from;m.ball.type="held";m.ball.t=0;
 if(m.lock)m.units[0]=m.teams[0][m.lock.slot];
}
// Drive both the live and recorded bodies from the same timestamps.
export function jumpPose(m,p){
 const j=m.tip;
 if(!j||p.official)return null;
 const t=m.elapsed-j.start;
 if(t<0||t>catchAt+.3)return null;
 if(p.index===0&&p.team===j.winner){
   const receive=ease((t-tap-.11)/.33)*(1-ease((t-catchAt)/.174));
   return {receive,up:0,reach:0,sink:0,swipe:0};
 }
 if(p.index!==4)return null;
 // An input after loading the knees must not teleport the jumper.
 // Once he leaves the floor a late press can only affect the tap grade.
 const signal=j.pressed[p.team];
 const control=signal===null?0:ease((t-signal)/.17)*(1-ease((signal-launch+.209)/.189));
 const base=clamp(j.auto[p.team]-launch,-.109,.129);
 const offset=mix(base,clamp(timing(j,p.team)-launch,-.109,.129),control);
 const peak=tap+offset,airtime=.771;
 const aim=signal===null?0:clamp(1-Math.abs(signal-launch)/.156)*ease((t-signal)/.245);
 const height=.702+(p.height-2.115)*.19+.035*aim;
 const q=clamp(.5+(t-peak)/airtime);
 const up=4*height*q*(1-q);
 const load=ease((t-(peak-.652))/.145)*(1-ease((t-(peak-.503))/.117));
 const land=Math.sin(Math.PI*clamp((t-(peak+.35))/.23));
 const reach=ease((t-(peak-.396))/.29)*(1-ease((t-(peak+.08))/.357));
 const swipe=p.team===j.winner?ease((t-tap)/.17):0;
 return {up,sink:load*.159+land*.116,reach,swipe,receive:0};
}