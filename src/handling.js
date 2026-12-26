import {clamp,mix} from "./clubs.js";

export const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const shortest=r=>Math.atan2(Math.sin(r),Math.cos(r));
const receiveTime=.22;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function beginPass(m,from,to,lob){
 const ball=visiblePossession(m).ball;
 const {x,y,z}=ball,d=distance(from,to);
 const low=clamp((1.08-y)/.9);
 const wind=.084+.058*low+.012*clamp(d/10);
 const speed=(lob?13.5:19)*(1+((from.creation??76)-76)*.0042);
 const flight=clamp((d-.65)/speed,.16,.89);
 const short=clamp(d/2.2);
 return {
   x,y,z,from,to,type:"pass",t:0,wind,duration:wind+flight,origin:{x,y,z},
   height:lob?Math.max(1.18,1.22*flight**2):Math.min(.66,.126+1.03*flight**2),
   reach:.51*short
 };
}
export const throwFraction=b=>clamp((b.t-b.wind)/(b.duration-b.wind));
// Gather from the exact live dribble (or a just-received pass). The outgoing
// wrist and ball share this point until release. Once airborne, the passer
// can cut without pulling the ball sideways behind him.
export function advancePass(b){
 const {from,to,origin,wind,reach}=b;
 const a=throwFraction(b),load=ease(b.t/wind);
 const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz)||1;
 if(!b.launch){
   const k=from.height/1.95,pre=clamp(b.t/wind);
   const pocket=.17*Math.sin(Math.PI*pre);
   const x=from.x+dx/d*reach,z=from.z+dz/d*reach;
   const y=1.32*k;
   b.x=mix(origin.x,x,load)-dx/d*pocket*load;
   b.y=mix(origin.y,y,load)+.03*Math.sin(Math.PI*pre);
   b.z=mix(origin.z,z,load)-dz/d*pocket*load;
   if(b.t<wind)return 0;
   b.launch={x,y,z};
   b.lead={x:to.x+to.vx*.081,z:to.z+to.vz*.081};
 }
 const start=b.launch,follow=ease((a-.34)/.66);
 const x=mix(b.lead.x,to.x,follow),z=mix(b.lead.z,to.z,follow);
 const r=Math.hypot(x-start.x,z-start.z)||1;
 // Use the receiver's near-side hand as the end of the actual pass lane,
 // so a deflection happens where both players see the ball.
 b.x=mix(start.x,x+(start.x-x)/r*reach,a);
 b.z=mix(start.z,z+(start.z-z)/r*reach,a);
 b.y=mix(start.y,1.32*to.height/1.95,a)+4*b.height*a*(1-a);
 return a;
}
// Preserve the interpolated ball on the flight. After the catch, follow the
// receiving hands through the turn before blending into the next dribble.
export function visiblePossession(m){
 const b=m.ball,flight=b.type==="pass";
 const toId=b.toId??b.to?.id,fromId=b.fromId??b.from?.id;
 if(!flight&&(b.type!=="held"||b.t>=receiveTime||toId===undefined||
    (m.ownerId??m.owner?.id)!==toId))return m;
 const from=m.all[fromId],to=m.all[toId];
 if(!from||!to)return m;
 const origin=b.launch||from;
 const angle=Math.atan2(origin.x-to.x,origin.z-to.z);
 const reach=b.reach??Math.min(.51,distance(from,to)*.339);
 const a=flight?throwFraction(b):1;
 const tail=flight?1:1-ease(b.t/receiveTime);
 const catchStep=flight?ease((a-.35)/.57):tail;
 const handsY=1.32*to.height/1.95;
 const stage=Object.create(m);
 if(!flight){
   const tuck=.093*Math.sin(Math.PI*clamp(b.t/receiveTime));
   const heading=angle+shortest(to.angle-angle)*(1-tail);
   const x=mix(b.x,to.x+Math.sin(heading)*(reach-tuck),tail);
   const z=mix(b.z,to.z+Math.cos(heading)*(reach-tuck),tail);
   const y=mix(b.y,handsY-tuck*.6,tail);
   stage.ball={...b,x,y,z};
 }
 stage.passPose={toId,fromId,angle,reach,catchStep,handsY,flight,
    push:flight?ease(b.t/b.wind):1,release:flight?1-ease((b.t-b.wind)/.096):0};
 return stage;
}
export function facePass(p,action){
 if(!action||action.toId!==p.id)return p;
 const angle=p.angle+clamp(shortest(action.angle-p.angle)*.87,-1.08,1.08)*action.catchStep;
 return {...p,angle,facing:angle};
}
