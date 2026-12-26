import {clamp,mix} from "./clubs.js";

// Dolly perpendicular to the image plane. Perspective maps (x,y,z) to
// x/(z*tanHFov), y/(z*tanVFov). Moving back by d replaces z with z+d,
// so we can solve the four frame edges exactly, without iterating on zoom.
export function fitSubjects(eye,aim,fov,aspect,p,b){
 const tan=Math.tan(fov*Math.PI/360);
 const ox=eye.x-aim.x,oy=eye.y-aim.y,oz=eye.z-aim.z;
 const flat=Math.hypot(ox,oz),radius=Math.hypot(flat,oy);
 if(flat<.0001)return 0;
 const sx=oz/flat,sz=-ox/flat,dy=oy/radius,dz=flat/radius;
 let pull=0;
 function fits(x,y,z,width,top,bottom){
   const dx=x-eye.x,v=y-eye.y,w=z-eye.z;
   const side=sx*dx+sz*w,front=sz*dx-sx*w;
   const height=dz*v+dy*front,depth=dz*front-dy*v;
   const near=Math.max(Math.abs(side)/(tan*aspect*width),height/(tan*top),-height/(tan*bottom));
   pull=Math.max(pull,near-depth);
 }
 fits(p.x,0,p.z+.68,.79,.77,.737);
 fits(p.x,p.height+1.03,p.z,.80,.72,.9);
 fits(b.x,b.y,b.z,.875,.754,.88);
 const scale=pull/radius;
 eye.set(eye.x+ox*scale,eye.y+oy*scale,eye.z+oz*scale);
 return pull;
}
export function proCamera(eye,aim,aspect,dir,p,b){
 const diff=Math.hypot(b.x-p.x,b.z-p.z);
 const lead=dir*clamp((12.5-dir*b.x)*.26,-.32,1.92)*clamp(1.6-diff*.108);
 const pace=clamp((1.42/aspect-1)*.68,0,1.37);
 const zoom=1+pace;
 const x=mix(p.x,b.x,.43)+lead+clamp(p.vx*.1,-.51,.51);
 const z=mix(p.z,b.z,.39);
 aim.set(clamp(x,-11.72,11.72),1.05+clamp((b.y-2.52)*.21,0,.76),z*.58+.36);
 eye.set(aim.x*.69,(7.38+Math.min(diff*.205,2.45))*zoom,(14.78+Math.min(diff*.18,2.54))*zoom+z*.46);
 fitSubjects(eye,aim,35,aspect,p,b);
}