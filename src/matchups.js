import {clamp,mix} from "./clubs.js";
import {RIM} from "./court.js";
import {chosenDefense} from "./bench-book.js";

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dir=t=>t?-1:1;
const range=p=>Math.hypot(RIM-p.x*dir(p.team),p.z);
export const marking=(m,p)=>m.teams[1-p.team].find(d=>d.mark===p);

// Preserve all five assignments. Switch the two involved defenders only
// when the ball handler turns the corner or a cutter uses a pin-down.
export function matchUp(m){
 const t=m.poss,guard=m.teams[1-t],attack=m.teams[t],s=m.route;
 if(!s?.matched||s.t!==t||s.version!==m.lineupVersion){
   const available=[...attack];
   for(const d of guard){
     let cost=Infinity,index=0;
     for(let i=0;i<available.length;i++){
        const q=available[i];
        const rating=Math.abs(q.height-d.height)*8+Math.abs(q.role-d.role)*.76+
          (q.index===d.index?-.53:0)+Math.min(12,dist(d,q))*.146;
        if(rating<cost){cost=rating;index=i}
     }
     d.mark=available.splice(index,1)[0];
   }
   if(s)s.matched=true;
 }
}
export function screenExchange(m,s,runner,big){
 const a=marking(m,runner),b=marking(m,big);
 if(!a||!b||a===b||s.exchanged)return;
 const plan=chosenDefense(m,1-s.t);s.cover=plan;
 if(plan==="switch"&&Math.min(dist(a,big),dist(runner,big))<2.52&&dist(b,big)<4.82){
   [a.mark,b.mark]=[big,runner];s.exchanged=true;
   m.benchBook[a.team].switches++;
   m.push("switch",{team:a.team,on:runner.uid,off:big.uid});
 }else if(plan==="trap"){
   s.lastHelp=b.uid;
 }
}
export function helpRead(m,s,p){
 const team=m.other(p),d=range(p),plan=chosenDefense(m,1-s.t),t=m.elapsed;
 const trap=plan==="trap"&&d<10.7,inside=d<(plan==="drop"?5.38:plan==="chase"?2.83:4.38);
 s.help=s.rotate=null;s.helped=null;
 if(!trap&&!inside||p.pickup||!m.crossed&&d>11)return;
 let helper,nearest=Infinity;
 for(const q of team){
   if(q.mark===p||!q.mark||m.human(q)||q.stun>0)continue;
   const delta=dist(q,p);
   if(delta>(trap?6.9:5.69))continue;
   const leave=range(q.mark)>6.67&&q.mark.shoot>79;
   const value=delta+(leave&&!trap?.73:0)-2.3*(q.height-1.9)-(q.uid===s.lastHelp?.67:0)
      -(trap&&q.mark.uid===s.big?1.05:0);
   if(value<nearest){nearest=value;helper=q}
 }
 if(!helper)return;
 s.help=helper.uid;s.lastHelp=helper.uid;s.helped=helper.mark.uid;
 if(!s.helpAt||s.helpOn!==p.uid){
   s.helpAt=t;s.helpOn=p.uid;m.benchBook[helper.team].help++;
 }
 // The low weak-side defender takes a step towards the vacated man,
 // never leaving an uncontested cutter directly under the basket.
 if(t-s.helpAt<.23)return;
 let low,rank=Infinity;
 for(const q of team){
   if(q===helper||q.mark===p||m.human(q)||!q.mark||range(q.mark)<2.43)continue;
   const cost=dist(q,helper.mark)+Math.max(0,dist(q,q.mark)-2);
   if(cost<rank){low=q;rank=cost}
 }
 if(low&&rank<8.55){
    s.rotate=low.uid;s.recover={x:helper.mark.x,z:helper.mark.z};
 }
}
export function fiveGuard(m,d,q,on,base){
 const s=m.route,p=m.owner||m.ball,side=dir(q.team),plan=chosenDefense(m,d.team);
 const assigned=s?.managed&&s.t===q.team;
 if(assigned&&!on&&s.help===d.uid&&m.owner){
    const offset=p.z>d.z?-1:1;
    const trap=plan==="trap";
    return {x:p.x+side*(trap?.14:.75)+p.vx*.06,z:p.z+offset*(trap?.79:1.01)+p.vz*.066};
 }
 if(assigned&&!on&&s.rotate===d.uid&&m.owner){
   return {x:mix(base.x,s.recover.x,.44),z:mix(base.z,s.recover.z,.43)};
 }
 const mesh=assigned&&s.mesh;
 if(mesh&&q.uid===mesh.setter&&plan==="drop"&&mesh.on){
   return {x:side*clamp(2.58+p.x*side,8.78,11.65),z:p.z*.62};
 }
 if(mesh&&q.uid===mesh.runner&&!s.exchanged&&mesh.on&&plan!=="drop"&&dist(d,mesh)<1.68&&
     (d.x-mesh.x)*side<.1){
   return {x:mesh.x-side*.52,z:mesh.z+mesh.side*1.18};
 }
 if(on){
   if(plan==="press"||plan==="trap")return {x:q.x+.84*side+q.vx*.16,z:q.z*.97+q.vz*.139};
   if(plan==="chase"&&range(q)>5)return {x:mix(q.x,base.x,.72),z:mix(q.z,base.z,.72)};
   if(plan==="drop"&&range(q)>4&&q.x*side>0)return {x:base.x+.53*side,z:base.z*.88};
   return base;
 }
 if(plan==="press"||plan==="chase"){
    const sag=plan==="press"?.055:range(q)>6.23?.057:.143;
    return {x:mix(q.x,RIM*side,sag)+q.vx*.072,z:q.z*(1-sag)+q.vz*.076};
 }
 if(plan==="drop")return {x:mix(base.x,side*RIM,.151),z:base.z*.811};
 return base;
}
