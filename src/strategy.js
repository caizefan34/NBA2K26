import {readFive,runFive,runRoute} from "./sets.js";
import {fiveGuard} from "./matchups.js";
import {clamp,mix} from "./clubs.js";
import {RIM,outsideThree} from "./court.js";

export const attacks=[["flow","自由进攻"],["pick","高位挡拆"],["arc","外线跑位"],["rim","低位强攻"],["drive","突破分球"],["horns","双肘手递手"]];
export const coverages=[["switch","换防"],["drop","收缩护筐"],["chase","紧贴射手"],["press","全场紧逼"],["trap","夹击持球"]];
export const tempo=[["slow","耐心组织"],["normal","均衡"],["fast","快速推进"]];
export const attackName=id=>attacks.find(a=>a[0]===id)?.[1]||"自由进攻";
export const guardName=id=>coverages.find(a=>a[0]===id)?.[1]||"换防";
export const focusPlayer=(m,t)=>m.teams[t].find(p=>p.uid===m.plans[t].focus);
const sign=t=>t?-1:1;
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const range=p=>Math.hypot(RIM-p.x*sign(p.team),p.z);
const deep=p=>outsideThree(p.x-sign(p.team)*RIM,p.z);
const best=(list,rate)=>{
 let candidate,value=-Infinity;
 for(const item of list){const v=rate(item);if(v>value){value=v;candidate=item}}
 return candidate;
};
export function plans(){
 return [0,1].map(()=>({offense:"flow",defense:"switch",pace:"normal",focus:"",side:0}));
}
export function instruct(m,t,k,value){
 if(!m.plans?.[t]||k==="offense"&&value==="horns"&&m.cfg.n!==5)return false;
 if(k==="focus"){
   if(value&&!m.teams[t].some(p=>p.uid===value))return false;
 }else if(k==="side"){
   value=Number(value);if(![-1,0,1].includes(value))return false;
 }else if(!({offense:attacks,defense:coverages,pace:tempo})[k]?.some(([id])=>id===value))return false;
 if(k==="defense"&&m.benchBook){m.benchBook[t].pinned=true;m.benchBook[t].defense=value}
 if(m.plans[t][k]===value)return true;
 m.plans[t][k]=value;
 if(m.poss===t&&k!=="defense"){
   m.route=null;m.pickPlay=null;
   for(const p of m.teams[t]){p.pick=0;p.roll=0}
 }
 return true;
}
// An open floor, a set for the half court and a release valve under pressure.
// All choices remain in the fixed-step simulation, including a user's calls.
function callSet(m,p){
 const t=p.team,plan=m.plans[t],other=m.plans[1-t],dir=sign(t);
 const side=plan.side||(m.random()<.5?1:-1);
 const late=m.timed&&m.period>=m.cfg.periods&&m.time<=36;
 const chase=late&&m.score[t]<m.score[1-t];
 let kind=plan.offense;
 if(kind==="flow"){
   const r=m.random();
   kind=chase&&m.score[1-t]-m.score[t]>=3?"arc":
     other.defense==="drop"&&r<.48?"arc":
     other.defense==="chase"&&r<.49?"drive":
     r<.33?"pick":r<.54?"drive":r<.76?"rim":"arc";
 }
 const long=m.cfg.n===5&&m.timed?clamp((m.cfg.period-60)/420):0;
 let time=(2.67+3.42*m.random()+long*(9.71+4.37*m.random()))*(plan.pace==="fast"?.64:plan.pace==="slow"?1.38:1);
 if(late&&m.score[t]>m.score[1-t])time=Math.min(m.time,m.clock)-2.6;
 if(chase)time*=.48;
 const big=best(m.teams[t],q=>q.height*14+q.finish*.076-(p===q?14:0));
 const focus=focusPlayer(m,t);
 const star=focus|| (kind==="rim"?big:kind==="arc"?best(m.teams[t],q=>q.shoot+(q.index===0?-3:0)):null);
 return {t,kind,side,big:big?.uid,target:star?.uid,passes:0,screen:false,sent:false,help:null,
   release:Math.min(time,m.clock-1.85),run:dir*p.x<0,created:m.posTime,
   first:p.uid,nextPass:1.08+long*1.3,kick:false,decision:"组织进攻"};
}
export function readPlay(m){
 const p=m.owner;
 if(!p||p.team!==m.poss)return;
 if(m.cfg.n===5)return readFive(m,p);
 if(!m.route||m.route.t!==m.poss)m.route=callSet(m,p);
 const set=m.route,guard=m.plans[1-p.team].defense,d=range(p);
 set.help=null;
 if((d<4.25&&guard!=="chase")||(guard==="trap"&&d<10.7)||(guard==="drop"&&d<5.75)){
   // Only one help defender leaves his assignment. Weak-side shooters
   // stay spaced, making the kick-out an actual passing opportunity.
   const helper=best(m.other(p),q=>{
     if(q.mark===p||m.human(q)||q.stun>0||dist(p,q)>6.8)return -Infinity;
     const exposed=q.mark&&deep(q.mark)&&q.mark.shoot>78;
     return -dist(p,q)+(q.height-1.9)*2.15-(exposed?.86:0)+(q.uid===set.lastHelp?.37:0);
   });
   if(helper){set.help=helper.uid;set.lastHelp=helper.uid}
 }
}
// Half-court spacing. Cut behind a pass and exchange sides on the perimeter.
// This avoids parking all five men in the lane while a drive develops.
export function offBall(m,p){
 const set=m.route;if(!set||set.t!==p.team)return false;
 if(set.managed)return runRoute(m,p);
 const dir=sign(p.team),side=set.side,owner=m.owner||m.ball,lead=dir*owner.x,t=m.posTime;
 if(p.pick>0||p.roll>0)return false;
 let [x,z]=[[4.62,-.8],[8.16,-6.71],[11.67,6.97],[5.84,4.51],[11.56,-2.64]][p.index];
 if(m.cfg.n===3&&p.index===2){x=9.85;z=4.96}
 if(set.kind==="arc"){
   const a=t*.78+p.index;
   if(p.uid===set.target){x=6.42+Math.sin(a)*1.41;z=-5.94+.4*Math.cos(a)}
   else if(p.index===1){x=11.4;z=-6.97}
   else if(p.index===3){x=6.26;z=5.41}
   if(p.index===4){x=9.1;z=1.89}
 }else if(set.kind==="rim"){
   if(p.uid===set.target){x=11.46;z=-1.47-.45*Math.sin(1.4*t)}
   else if(p.index===4){x=8.34;z=4.15}
 }else if(set.kind==="pick"||set.kind==="drive"){
   if(p.index===1){x=11.5;z=-6.94}
   if(p.index===3){x=6.36;z=-4.96}
   if(p.index===4){x=set.kind==="drive"?9.75:7.38;z=set.kind==="drive"?-4.3:2.7}
 }
 if(p.cut>0&&set.kind!=="drive"&&lead>3){x=11.8;z=p.z*side>0?1.55:-1.55}
 else{
   x+=.36*Math.sin(.98*t+1.56*p.index);z+=.24*Math.cos(t*1.19+p.index);
   if(lead>3.5&&Math.abs(lead-x)<2.25&&Math.abs(owner.z-z*side)<1.98){
     x-=1.45;z+=z<0?1.85:-1.85;
   }
 }
 x=Math.min(x,lead+6.1+p.index*1.3);
 m.to(p,{x:x*dir,z:side*clamp(z,-7.11,7.11)},lead<0?.99:.80,true);
 return true;
}
export function guardTarget(m,p,q,onBall,base){
 if(m.cfg.n===5)return fiveGuard(m,p,q,onBall,base);
 const plan=m.plans[p.team].defense;
 const ball=m.owner||m.ball,dir=sign(1-p.team);
 if(!onBall&&m.route?.help===p.uid&&m.owner){
   const side=ball.z>p.z?-1:1;
   const retreat=plan==="trap"?.26:.89;
   return {x:ball.x+dir*retreat,z:ball.z+side*(plan==="trap"?.73:1.07)};
 }
 if(onBall){
   if(plan==="press"||plan==="trap")return {x:q.x+.83*dir+q.vx*.15,z:q.z*.97+q.vz*.11};
   if(plan==="chase"&&range(q)>5)return {x:mix(q.x,base.x,.68),z:mix(q.z,base.z,.68)};
   if(plan==="drop"&&range(q)>4&&q.x*dir>0)return {x:base.x+.69*dir,z:base.z*.85};
 }else{
   if(plan==="chase"||plan==="press"){
     const sag=plan==="press"?.052:deep(q)?.068:.17;
     return {x:mix(q.x,RIM*dir,sag),z:q.z*(1-sag)};
   }
   if(plan==="drop")return {x:mix(base.x,dir*RIM,.16),z:base.z*.79};
 }
 return base;
}
const lineRisk=(m,p,q)=>{
 const dx=q.x-p.x,dz=q.z-p.z;
 let risk=0;
 for(const d of m.other(p)){
   const a=((d.x-p.x)*dx+(d.z-p.z)*dz)/(dx*dx+dz*dz||1);
   if(a>.14&&a<.85)risk=Math.max(risk,clamp(1-Math.hypot(p.x+a*dx-d.x,p.z+a*dz-d.z)));
 }
 return risk;
};
function receiver(m,p,set){
 const dir=sign(p.team),d=range(p);
 return best(m.teams[p.team],q=>{
   if(q===p||dist(p,q)<1.7||q.x*dir<Math.min(.5,p.x*dir-3)||q.pick>0)return -Infinity;
   const inside=range(q)<3,three=deep(q);
   const feed=set.target===q.uid&&!set.sent?(m.plans[p.team].focus===q.uid?2.7:1.52):0;
   const space=1-m.coverage(q);
   return space*2.26-lineRisk(m,p,q)*1.82+feed+Number(q.roll>0)*.97+
     (inside?.69:three?.25:0)+(three&&d<5?.55:0)-dist(p,q)*.038+
     (inside?q.finish:q.shoot)*.009-(m.lastPass?.from===q?.34:0);
 });
}
export function runSet(m,p){
 const s=m.route;
 if(!s||s.t!==p.team||p.charging||p.gather)return false;
 if(s.managed)return runFive(m,p);
 const plan=m.plans[p.team],dir=sign(p.team),lead=p.x*dir,d=range(p),t=m.posTime;
 const urgency=Math.min(m.clock,m.timed?m.time:99);
 const late=urgency<1.17,open=m.coverage(p),ready=t>=s.release;
 const got=m.lastPass?.to===p&&m.elapsed-m.lastPass.when<1.8;
 const pace=plan.pace==="fast"?1:plan.pace==="slow"?.69:.86;
 if(p.pickup&&m.ball.t<p.pickup.duration*.68){m.move(p,0,0,false,1,true);return true}
 if(lead<3.35&&!late){
   s.decision=plan.pace==="fast"?"快速推进":"推进前场";
   m.to(p,{x:dir*5.08,z:2.11*s.side},lead<0?Math.max(.91,pace):pace,false);return true;
 }
 if((s.kind==="pick"||s.kind==="drive"&&plan.side)&&!s.screen&&d>4.7&&urgency>3&&t>s.release-5.8){
   s.screen=true;m.screen(p,s.side);
 }
 const pick=m.pickPlay;
 if(pick&&pick.leader===p&&!pick.set&&urgency>2.6&&m.posTime<s.release+1){
   s.decision="等待掩护";
   m.to(p,{x:dir*4.82,z:s.side*.56},.52,false);return true;
 }
 const outside=deep(p)&&d<8.49;
 const shoot=()=>{
   s.decision=d<2.4?"攻筐":outside?"三分出手":"跳投";
   const guard=m.nearest(p,1-p.team);
   const step=s.kind==="drive"&&d>1.74&&d<3.54&&open>.48&&guard;
   const runner=d>=2.55&&d<=4.07&&open>.29&&(s.kind==="pick"||m.plans[1-p.team].defense==="drop");
   m.beginShot(p,d<2.24||runner||!!step,step?(p.z>guard.z?1:-1):0);
   if(!p.gather)m.move(p,0,0,false,1,false);
   return true;
 };
 const post=s.kind==="rim",green=!!plan.focus&&plan.focus===p.uid;
 const lookOutside=s.kind==="arc"||s.kick||green&&p.shoot>=p.finish;
 // A kick-out is a short-lived shooting opportunity. Recognize the catch
 // before the ball handler resumes the drive and steps over the line.
 if(!late&&got&&s.kickTo===p.uid&&m.ball.t<.58&&d<8.58&&d>5.8){
   if(open<.63&&p.shoot>68){
     if(m.ball.t>.152)return shoot();
     s.decision="接球站稳";
     m.move(p,0,0,false,1,false);return true;
   }
 }
 if(late||d<2.19&&open<.9||d<1.52||got&&open<.25&&(outside&&lookOutside||d<2.37)&&t>s.release*.71)return shoot();
 if(green&&d<8.3&&t>=s.release-.45&&open<.64&&(!post||d<3))return shoot();
 if(m.aiDelay<=0||got&&open<.28||d<4.45&&!s.kick){
   const q=receiver(m,p,s);
   const safe=q&&lineRisk(m,p,q)<.77,free=q?m.coverage(q):1;
   const cutter=s.kind==="pick"&&q?.roll>0;
   const kick=safe&&!cutter&&s.kind!=="rim"&&d>1.86&&d<(s.kind==="drive"?4.83:3.79)&&
     open>.51&&deep(q)&&q.shoot>=(s.kind==="drive"?71:78)&&range(q)<8.63&&
     free<(s.kind==="drive"?.47:.36)&&!!s.help&&!s.kick;
   const aim=q?.uid===s.target&&!s.sent&&s.target!==p.uid;
   const dish=safe&&q.roll>0&&free<.62&&range(q)<4.65;
   const feed=safe&&!green&&t>=s.nextPass&&(aim||free<open-.28&&(!ready||lookOutside)||t+1<s.release&&s.passes<2);
   if(q&&urgency>2.1&&(kick||dish||feed)){
     s.passes++;s.nextPass=t+1.57+m.random()*2.22;s.sent||=aim;s.kick||=kick;
     if(kick)s.kickTo=q.uid;
     s.decision=kick?"突破分球":dish?"顺下接应":aim?"主攻接球":"转移球";
     m.push("create",{team:p.team,kind:kick?"kick":dish?"roll":aim?"focus":"swing",uid:q.uid});
     m.passTo(p,q);return true;
   }
   if(ready&&(outside&&lookOutside||d<2.19||open<.2&&d<6.4&&!post||t>s.release+(post?3.34:2.78)&&d<8.42))return shoot();
   const guard=m.nearest(p,1-p.team);
   if(guard&&dist(p,guard)<1.89&&p.cool<=0&&lead<10.3){
     m.crossover(p,dir,p.z>guard.z?1:-1,m.random()<.28);
   }
   m.aiDelay=.28+m.random()*.36;
 }
 let dest,burst=false;
 if((s.kind==="arc"||green&&p.shoot>=p.finish+5)&&!s.kick&&d>4.5){
   s.decision="外线找空位";
   const lane=clamp(p.z+s.side*Math.sin(t*2.3)*.86,-6.9,6.9);
   dest={x:dir*(RIM-Math.sqrt(Math.max(9,7.57**2-lane**2))),z:lane};
 }else if(!ready&&d>4.75&&t<s.release-1.7&&!pick?.set){
   s.decision="组织进攻";
   dest={x:dir*(4.96+Math.sin(t*1.7)*.62),z:2.48*Math.sin(t*1.1+s.side)};
 }else{
   s.decision=pick?.set?"借掩护突破":"持球突破";
   const guard=m.nearest(p,1-p.team);
   const side=pick?.set?s.side:guard&&p.z<guard.z?-1:1;
   const slip=guard&&dist(p,guard)<2.45&&d>2.75&&Math.abs(p.z)<4.13;
   dest=slip?{x:Math.abs(p.z)>2.9?dir*12.4:p.x+dir*3.28,z:clamp(p.z*.69+side*1.65,-5.75,5.75)}:{x:dir*12.53,z:0};
   burst=true;
 }
 m.to(p,dest,burst?1:pace,false);
 return true;
}
