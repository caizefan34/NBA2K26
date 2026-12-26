import {clamp,mix} from "./clubs.js";

export const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const shortest=r=>Math.atan2(Math.sin(r),Math.cos(r));
const receiveTime=.22;

// A pass is judged along the centre-to-centre lane. For the mesh, carry it
// from the passer's chest to the receiver's hands. The short adjustment
// vanishes in the horizontal plane at mid-flight and leaves possession, deflections and clocks alone.
// Derive the same geometry from a live object or from a compact replay frame.
export function visiblePossession(m){
  const b=m.ball,flight=b.type==="pass";
  const toId=b.toId??b.to?.id,fromId=b.fromId??b.from?.id;
  if(!flight&&(b.type!=="held"||b.t>=receiveTime||toId===undefined||
     (m.ownerId??m.owner?.id)!==toId))return m;
  const from=m.all[fromId],to=m.all[toId];
  if(!from||!to)return m;
  const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz);
  if(d<.001)return m;
  const angle=Math.atan2(-dx,-dz);
  const reach=Math.min(.51,d*.339);
  const a=flight?clamp(b.t/b.duration):1;
  const tail=flight?1:1-ease(b.t/receiveTime);
  const catchStep=flight?ease((a-.45)/.49):tail;
  const h=to.height/1.95;
  const launch=from.height/1.95;
  const handsY=1.32*h;
  let x,y,z;
  if(flight){
    const offset=reach*(1-2*a);
    x=b.x+dx/d*offset;z=b.z+dz/d*offset;
    y=b.y+mix(1.32*launch,handsY,a)-1.3;
  }else{
    // Pull the ball into the chest, then turn out into the next dribble.
    const tuck=.093*Math.sin(Math.PI*clamp(b.t/receiveTime));
    const heading=angle+shortest(to.angle-angle)*(1-tail);
    x=mix(b.x,to.x+Math.sin(heading)*(reach-tuck),tail);
    z=mix(b.z,to.z+Math.cos(heading)*(reach-tuck),tail);
    y=mix(b.y,handsY-tuck*.6,tail);
  }
  const stage=Object.create(m);
  stage.ball={...b,x,y,z};
  stage.passPose={toId,fromId,angle,reach,catchStep,handsY,flight};
  return stage;
}

// Let the receiver turn into the catch and return to the simulation angle
// before the next dribble. The collision body stays in its original space.
export function facePass(p,action){
  if(!action||action.toId!==p.id)return p;
  const angle=p.angle+clamp(shortest(action.angle-p.angle)*.87,-1.08,1.08)*action.catchStep;
  return {...p,angle,facing:angle};
}
