import * as T from "three";
import {canvas,displayFont,texture,PI,TAU} from "./graphics.js";
import {clamp,randomStream,mix} from "./clubs.js";

// Store only the CPU images between games. Every court owns its GPU copies.
// The channels follow great circles and paired curves on the actual sphere.
// Mapping grain density by latitude keeps the leather round near the poles.
let source;
function makePanels(){
  const w=1024,h=512;
  const diffuse=canvas(w,h,()=>{}),c=diffuse.getContext("2d");
  const img=c.createImageData(w,h),rgb=img.data;
  const field=new Float32Array(w*h),rand=randomStream(6227);
  const curves=[];
  for(let x=0;x<w;x++){
    const phi=TAU*(x+.5)/w;
    const s=Math.sin(phi),k=Math.cos(phi);
    curves.push({cut:Math.atan(.48+.65*s*s),axis:Math.min(Math.abs(k),Math.abs(s)),hue:Math.sin(2*phi)*.026});
  }
  const rows=114;
  for(let y=0;y<h;y++){
    const lat=PI*(y+.5)/h;
    const theta=Math.abs(lat-.5*PI),ring=Math.sin(lat);
    const row=(y+.5)*rows/h,iy=Math.floor(row);
    const count=Math.max(2,Math.round(Math.sin(PI*(iy+.5)/rows)*rows*1.924));
    for(let x=0;x<w;x++){
      const i=y*w+x,off=i*4;
      const {cut,axis,hue}=curves[x];
      const seam=Math.min(axis*ring,Math.abs(theta-cut)*.89);
      const u=(x+.5)*count/w+.5*(iy%2);
      const jitter=Math.sin((Math.floor(u)*29+iy*137)*.457);
      const dx=u-Math.floor(u)-.5+.045*jitter,dy=row-iy-.5-.035*jitter;
      const dome=clamp((.207-dx*dx-dy*dy)*5.8);
      const channel=1-clamp((seam-.017)/.007);
      const border=clamp((.045-seam)/.022);
      const shade=(.873+.189*dome+.063*rand()+hue)*(1-.32*border+.12*channel);
      rgb[off]=mix(210*shade,33,channel);
      rgb[off+1]=mix(83*shade,22,channel);
      rgb[off+2]=mix(29*shade,19,channel);
      rgb[off+3]=255;
      field[i]=dome*.465-.82*border-.38*channel+.043*rand();
    }
  }
  c.putImageData(img,0,0);
  for(let j=0;j<2;j++){
    c.save();c.translate(128+512*j,256);c.rotate(-.123);c.scale(.91,1);
    c.globalAlpha=.91;c.fillStyle="#271816";c.textAlign="center";c.font=displayFont(44,true);
    c.fillText("COURTLINE",0,0,190);c.font=displayFont(15);
    c.fillText(j?"S T A N D A R D   /   7":"I N D O O R   /   2 7",0,23,129);
    c.fillRect(-97,15,28,3);c.fillRect(68,15,28,3);
    c.restore();
    c.fillStyle="#281f1d";
    if(!j){c.beginPath();c.arc(131,203,4,0,TAU);c.fill()}
  }
  const bump=canvas(w,h,()=>{}),aux=bump.getContext("2d");
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w,off=4*i;
    const nx=field[y*w+(x+w-1)%w]-field[y*w+(x+1)%w];
    const ny=field[Math.min(y+1,h-1)*w+x]-field[Math.max(y-1,0)*w+x];
    const k=127/Math.sqrt(1+nx*nx+ny*ny);
    rgb[off]=128+nx*k;rgb[off+1]=128+ny*k;rgb[off+2]=128+k;
  }
  aux.putImageData(img,0,0);
  return {diffuse,bump};
}
export function leather(){
  source??=makePanels();
  const map=texture(source.diffuse);
  const normalMap=new T.CanvasTexture(source.bump);
  map.wrapS=normalMap.wrapS=T.RepeatWrapping;
  normalMap.anisotropy=2;
  return {map,normalMap,roughness:.61,normalScale:new T.Vector2(.71,.71)};
}
