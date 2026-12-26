import {clamp,randomStream} from "./clubs.js";

// A small set of anatomical adjustments expressed in metres on the rest head.
// All loops on or below the base of the neck remain in their original space.
export function headShape(p){
 const rng=randomStream(5119+p.sculpt*941+p.face*317);
 const signed=r=>r*(2*rng()-1);
 const space=signed(.00255),wing=signed(.107),bridge=signed(.0044),width=signed(.055);
 const arch=signed(.0033),chin=signed(.0057),temple=signed(.045),high=signed(.0049);
 const tone=signed(.13),beard=(.006+.012*rng())*(p.beard===2?1:p.beard===3?.45:0);
 return {space,wing,bridge,width,arch,chin,temple,high,tone,beard};
}
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const fall=(v,r)=>1-smooth(Math.abs(v)/r);
export function contour(p,f,x,y,z){
 if(y<=-.139)return [x,y,z];
 const w=Math.abs(x);
 const front=smooth((z-.048)/.037),face=smooth((y+.139)/.035);
 const jaw=clamp((-y-.025)/.071)*clamp((y+.139)/.03);
 const brow=clamp((y-.01)/.026)*clamp((.074-y)/.025);
 const eye=front*fall(y,.044)*fall(w-.033,.039);
 const socket=Math.sign(x)*eye*f.space;
 const nose=front*fall(w,.026)*fall(y+.039,.044);
 const check=front*fall(w-.049,.035)*fall(y+.037,.034);
 const upper=smooth((y-.012)/.083);
 const skull=1+upper*f.temple;
 const side=smooth((w-.044)/.022);
 return [x*(skull+face*side*f.width+jaw*(p.jaw-1)+nose*f.wing)+socket,
    y+upper*f.high,
    z*(1+brow*(p.brow-1)*.36)+nose*f.bridge+check*f.arch+front*jaw*f.chin];
}
