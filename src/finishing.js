import {RIM} from "./court.js";
import {clamp,mix} from "./clubs.js";

const ease=u=>{u=clamp(u);return u*u*(3-2*u)};
const distance=(x,z)=>Math.hypot(x,z);

// Direction is in world court space, after converting the player's camera.
// Record intent at gather, so neither the AI nor an input change in mid-air
// can retarget the body or change hands on the way to the rim.
export function takeSteps(p,pressure,side,live,cpu=false){
  const dir=p.team?-1:1,dx=dir*RIM-p.x,d=distance(dx,p.z);
  if(p.energy<=.12||d>4.12)return null;
  const euro=side&&d>=1.66&&d<=3.63;
  const floater=!euro&&d>=2.55;
  const moving=Math.max(0,(p.vx*dx-p.vz*p.z)/Math.max(d,.01));
  const aboveRim=p.finish+Math.max(-5,(p.height-1.95)*40)+clamp(moving/5)*5.7;
  const power=!live||aboveRim>=(cpu?89.5:86)&&p.energy>.24&&pressure<(cpu?.571:.74);
  const dunk=!euro&&d<2.22&&p.finish>71&&pressure<.83&&power;
  const move=euro?"euro":floater?"floater":dunk?"dunk":"layup";
  const length=moving>3.5?1.02:.74;
  const finishZ=euro?.61*side:floater?p.z*(1-length/d):p.z*(dunk?.08:.24);
  const finishX=floater?p.x+dx*length/d:dir*(RIM-(dunk?.46:euro?.91:.69));
  const duration=euro?.716:floater?.507:dunk?.48:.431;
  const takeoff=euro?.565:floater?.417:dunk?.346:.326;
  const hand=euro?-side*dir:Math.abs(p.z)>.37?-Math.sign(p.z)*dir:p.hand;
  return {timer:0,duration,takeoff,move,hand,side:euro?side:0,dunk,
      x:p.x,z:p.z,vx:p.vx,vz:p.vz,finishX,finishZ};
}

export function gatherPoint(g,u){
  u=clamp(u);
  const a=ease(u),carry=g.duration*u*(1-u)**2;
  // First show the ball on the inside, push off and step past the defender.
  // Each weight transfer starts and ends with zero lateral velocity.
  const lateral=g.side*(-.41*Math.sin(Math.PI*clamp(u/.53))**2
       +.321*Math.sin(Math.PI*clamp((u-.36)/.64))**2);
  return {x:mix(g.x,g.finishX,a)+g.vx*carry,
          z:mix(g.z,g.finishZ,a)+g.vz*carry+lateral};
}
export function gatherStep(p,dt){
 const g=p.gather;
 const before=gatherPoint(g,g.timer/g.duration);
 g.timer=Math.min(g.timer+dt,g.duration);
 const at=g.timer/g.duration,now=gatherPoint(g,at);
 p.vx=(now.x-before.x)/dt;p.vz=(now.z-before.z)/dt;
 p.x=now.x;p.z=now.z;
 p.facing=Math.atan2((p.team?-1:1)*RIM-p.x,-p.z);
 return g.timer>=g.duration;
}
export const protection=(g,t)=>g?.move==="euro"?
  Math.sin(Math.PI*clamp(t/.62))-.43*Math.sin(Math.PI*clamp((t-.42)/.58)):0;
export const liftPhase=(g,t)=>clamp((t-(g?.takeoff??.31))/(1-(g?.takeoff??.31)));
