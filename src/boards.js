import {clamp} from "./clubs.js";
import {RIM} from "./court.js";

const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const dirOf=m=>m.poss?-1:1;
// Select the glass, outlet and safety assignments on release, not every
// animation frame. A shooter holds the follow-through before recovering.
function assignments(m){
 const goal={x:dirOf(m)*RIM,z:0},b=m.ball;
 const roles=[];
 for(const team of m.teams){
   const members=team.map(p=>{
     const finishes=b.from===p&&dist(p,goal)<2.64;
     const cost=dist(p,goal)-2.78*(p.height-1.94)+(p===b.from&&!finishes?3:0)+(p.jump>0?1.5:0);
     return {id:p.id,z:p.z,cost};
   }).sort((a,b)=>a.cost-b.cost);
   const side=members[0]?.z>members[1]?.z?1:-1;
   members.forEach((q,index)=>roles[q.id]={rank:index,side:(index%2?-1:1)*side});
 }
 return roles;
}
export const elevation=p=>p.jump>0?Math.max(0,1-((.6-p.jump-.305)/.25)**2):0;
export function reboundValue(m,p,ball){
 const d=dist(p,ball),lift=elevation(p);
 // A hand reaching out to the side cannot also reach straight up.
 // Reward a well-timed vertical jump and avoid grabbing through a body.
 const skill=p.glass??(p.team===m.poss?p.finish:p.def);
 const reach=p.height+.26+lift*(.542+(skill-78)*.0028)-.24*d*d+(p.seal>0?.046:0);
 if((p.fumble>0||p.follow>.29||d>.9||ball.y>reach)&&ball.t<2.65)return -Infinity;
 const leverage=p.seal>0?.043:0;
 return .52*lift+p.height*.65+leverage-d+((p.glass??76)-76)*.005;
}
function landingPoint(ball){
 // Aim for where the descending ball enters hand range. Wait for the
 // actual bounce before reading the outgoing velocity.
 const roots=ball.vy*ball.vy+19.62*(ball.y-2.48);
 const time=ball.y<2.48&&ball.vy<0?0:clamp((ball.vy+Math.sqrt(Math.max(0,roots)))/9.81,0,.64);
 return {x:clamp(ball.x+ball.vx*time,-13.56,13.56),z:clamp(ball.z+ball.vz*time,-7.08,7.08),time};
}
export function pursueBoard(m,p){
 const b=m.ball,dir=dirOf(m),def=p.team!==m.poss;
 const loose=b.type==="loose";
 if(!b.assignments)b.assignments=assignments(m);
 const {rank,side}=b.assignments[p.id];
 const inside=rank<(m.cfg.n===3?1:2);
 const longSide=def&&m.cfg.n===5&&rank===2;
 if(loose){
   const spot=landingPoint(b);
   const close=dist(spot,p)<1.57;
   const nearest=m.nearest(spot,p.team);
   if(close||nearest===p||b.t>.91&&dist(spot,p)<4.15||(inside||longSide)&&b.t<.57){
     const extra=rank===1&&nearest!==p?(def?.38:.48):0;
     m.to(p,{x:spot.x-dir*extra*.34,z:spot.z+side*extra},.99,true);
     // The apex, rather than take-off, should coincide with the catch.
     if(spot.time<.326&&spot.time>.11&&p.jump<=0&&b.y>2.16&&close&&p.follow<=.25)m.block(p);
     return;
   }
 }
 if(inside){
   // The defender gets between his check and the rim. The attacker
   // counters by attacking from the opposite shoulder.
   const q=p.mark,near=def&&q&&dist(q,p)<2.28;
   let x=RIM-(def?.91:1.37)-.44*rank,z=side*(def?.93:.81);
   if(def&&q&&dist(q,{x:dir*RIM,z:0})<4.2){
     x=clamp(dir*q.x+.75,RIM-2.06,RIM+.29);
     z=clamp(q.z*.76,-1.35,1.35);
   }
   if(near&&Math.abs(p.x-dir*RIM)<2.4&&p.jump<=0)p.seal=.58;
   m.to(p,{x:dir*x,z},def?.84:.87,true);
   return;
 }
 // The weak-side wing seals the long rebound at the elbow. Two
 // defenders are still available to turn a stop into an outlet pass.
 if(longSide){
   const z=-Math.sign(b.source?.z||side);
   m.to(p,{x:dir*(RIM-2.84),z:z*1.79},.83,true);
   return;
 }
 // Two outlets, and the high guard already moving into transition.
 const safety=rank===m.cfg.n-1;
 const x=safety?(def?4.1:3.47):(def?7.2:7.72);
 const z=safety?side*1.75:side*4.43;
 m.to(p,{x:dir*x,z},safety?.78:.59,true);
}
