import {lineup,clamp} from "./clubs.js";

// Box entries are keyed by UID. The compact
// live arrays and replay frame indices only refer to currently occupied slots.
export function rotations(m,make){
 const c=m.cfg,enabled=!c.practice&&(c.n===3||c.n===5);
 m.rotations=enabled;
 m.squads=m.teams.map((five,t)=>{
   const info=enabled?(c.rosterSheets?c.rosterSheets[t].slice(c.n):lineup(c.clubs[t],c.n,true)):[];
   const reserve=info.map(data=>make(data,t,-1,-1));
   return [...five,...reserve];
 });
 m.pending=[[],[]];m.transactions=[];
 m.timeouts=enabled?[c.n===5?3:1,c.n===5?3:1]:[0,0];
 m.autoSub=[c.players===0,c.players!==2];m.subAt=[-100,-100];
 m.lineupVersion=0;
}
export const onBench=(m,side)=>m.squads[side].filter(p=>p.id<0&&!p.disqualified);
export const boxPlayers=(m,side)=>m.squads[side].filter(p=>p.starter||p.played||p.id>=0);
export const remaining=p=>Math.max(0,1-p.fatigue);
export const canChange=m=>m.rotations&&m.phase!=="final"&&!m.trip&&(
 m.phase==="period"||m.phase==="live"&&m.owner&&!m.owner.charging&&!m.owner.gather&&!m.owner.pickup&&
 m.ball.type==="held"&&!(m.ball.to&&m.ball.t<.22)
);
export function courtTime(m,dt,running=false){
 const playing=running||m.phase==="live"&&!m.trip&&(!m.timed||m.time>0);
 if(!playing)return;
 if(m.timed)dt=Math.min(m.time,dt);
 // A short game compresses the effects of accumulated workload, distinct
 // from the sprint meter which can recharge during a tactical breather.
 const factor=m.timed?clamp(60/m.cfg.period,.22,1):.92;
 for(const team of m.squads)for(const p of team){
   if(p.id<0){
     p.fatigue=Math.max(0,p.fatigue-dt*.012*factor);
     p.energy=Math.min(remaining(p),p.energy+dt*.064);
     continue;
   }
   p.seconds+=dt;
   if(!m.rotations)continue;
   const pace=Math.min(1,Math.hypot(p.vx,p.vz)/6);
   const strain=.0036+.0042*pace+(p.run?.0042:0)+((p.jump>0||p.gather) ? .006 : 0);
   p.fatigue=clamp(p.fatigue+strain*dt*factor,0,.58);
 }
}
export function restTeam(m,relief,burst){
 for(const group of m.squads)for(const p of group){
   p.fatigue=Math.max(0,p.fatigue-relief);
   p.energy=Math.min(remaining(p),p.energy+burst);
 }
}
export function callTime(m,side){
 if(!canChange(m)||m.phase!=="live"||m.poss!==side||!m.timeouts[side])return false;
 m.timeouts[side]--;
 restTeam(m,.082,.225);
 m.transactions.push({team:side,period:m.label,clock:m.time,at:m.elapsed,score:[...m.score],pause:true});
 m.push("break",{team:side,left:m.timeouts[side]});
 return true;
}
function replace(m,t,slot,reserve,why){
 const p=m.teams[t][slot],r=m.squads[t].find(q=>q.uid===reserve);
 if(!p||!r||r.id>=0||r===p||r.disqualified||p.uid===m.lock?.uid&&why!=="foul-out")return false;
 // Preserve the spot, ball, defensive matchup and selected controller.
 const id=p.id;
 for(const k of ["x","z","angle","facing","hand","defending","bounce","mark"])r[k]=p[k];
 r.id=id;r.index=slot;r.played=true;
 r.vx=r.vz=0;r.run=false;r.charging=false;r.gather=null;r.charge=0;
 r.dunk=r.layup=false;const protect=Math.min(.18,p.protect);
 m.clearActions(r);r.protect=protect;
 m.teams[t][slot]=r;m.all[id]=r;
 if(m.plans[t].focus===p.uid)m.plans[t].focus="";
 if(m.route?.target===p.uid)m.route.target=null;
 if(m.route?.managed&&m.phase==="live"&&!m.trip){m.route=null;m.pickPlay=null}
 if(m.units[t]===p)m.units[t]=r;
 if(m.owner===p)m.owner=r;
 for(const d of m.teams[1-t])if(d.mark===p)d.mark=r;
 if(m.lastPass?.to===p||m.lastPass?.from===p)m.lastPass=null;
 if(m.pickPlay?.player===p||m.pickPlay?.leader===p)m.pickPlay=null;
 if(m.ball.type==="held"&&(m.ball.to===p||m.ball.from===p)){delete m.ball.to;delete m.ball.from}
 p.id=p.index=-1;p.mark=null;
 m.lineupVersion++;m.subAt[t]=m.elapsed;
 const change={team:t,slot,out:p.name,in:r.name,from:p.number,to:r.number,outId:p.uid,inId:r.uid,why,period:m.label,clock:m.time,at:m.elapsed,score:[...m.score]};
 m.transactions.push(change);
 m.push("sub",change);
 return true;
}
function swap(m,t,slot,uid,why){
 if(!replace(m,t,slot,uid,why))return false;
 const r=m.teams[t][slot];
 if(m.owner===r)m.ballPosition();
 return true;
}
export function exchange(m,t,slot,uid){
 if(m.lock&&m.teams[t]?.[slot]?.uid===m.lock.uid)return "invalid";
 if(!m.rotations||m.phase==="final"||!m.teams[t]?.[slot]||!onBench(m,t).some(q=>q.uid===uid))return "invalid";
 m.pending[t]=m.pending[t].filter(req=>req.slot!==slot&&req.uid!==uid);
 if(canChange(m))return swap(m,t,slot,uid,"manual")?"done":"invalid";
 m.pending[t].push({slot,uid});return "pending";
}
export function bestSub(m,t,slot){
 const out=m.teams[t][slot];
 const merit=p=>p.energy*46+(p.shoot+p.finish+p.speed+p.def)*.095-8*Math.abs(p.role-out.role);
 return onBench(m,t).filter(p=>!m.pending[t].some(j=>j.slot!==slot&&j.uid===p.uid))
    .sort((a,b)=>merit(b)-merit(a))[0];
}
export function restSlot(m,t){
 const available=m.lock?m.teams[t].filter(p=>p.uid!==m.lock.uid):m.teams[t];
 return available.reduce((best,p)=>p.energy<best.energy?p:best).index;
}
export function foulOuts(m){
 if(!m.rotations||!m.timed||!m.cfg.liveBench||m.cfg.n!==5)return;
 for(let t=0;t<2;t++)for(const p of m.teams[t]){
    if(p.stats.pf<6)continue;
    // Never leave fewer than five players. Keep the last eligible line-up
    // if an exhibition has exhausted its whole bench.
    const sub=bestSub(m,t,p.index)||onBench(m,t)[0];
    if(!sub)continue;
    m.pending[t]=m.pending[t].filter(q=>q.slot!==p.index&&q.uid!==sub.uid);
    if(swap(m,t,p.index,sub.uid,"foul-out"))p.disqualified=true;
 }
}
export function stoppage(m){
 if(!m.rotations)return;
 foulOuts(m);
 for(let t=0;t<2;t++){
   const queued=m.pending[t].splice(0);
   for(const {slot,uid} of queued)swap(m,t,slot,uid,"stoppage");
   if(queued.length||!m.autoSub[t]||m.elapsed-m.subAt[t]<(m.timed?Math.max(10,m.cfg.period*.095):10))continue;
   const focused=m.plans[t].focus;
   const strain=p=>p.uid===m.lock?.uid?Infinity:p.energy+(p.uid===focused&&p.energy>.42?.28:0);
   const slot=m.teams[t].reduce((best,p)=>strain(p)<strain(best)?p:best).index;
   const out=m.teams[t][slot],sub=bestSub(m,t,slot);
   if(sub&&out.energy<.73&&sub.energy>out.energy+.19)swap(m,t,slot,sub.uid,"cpu");
 }
}
